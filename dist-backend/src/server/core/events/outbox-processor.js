import { db } from '../../core/db/prisma.js';
import { logger, loggerContext } from '../../core/logger/index.js';
import { SocketService } from '../../infra/socket/service.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { IdempotencyService } from '../middleware/idempotency.middleware.js';
import { NotificationService } from '../../modules/notification/notification.service.js';
export class OutboxProcessor {
    static consecutiveErrors = 0;
    static maxConsecutiveErrors = 5;
    static lastCleanup = 0;
    /**
     * Polls the EventOutbox for pending events and processes them.
     */
    static async processPendingEvents() {
        // 0. Maintenance task: Cleanup expired idempotency records every 4 hours
        const now = Date.now();
        if (now - this.lastCleanup > 4 * 60 * 60 * 1000) {
            this.lastCleanup = now;
            IdempotencyService.cleanupExpired().catch(err => logger.error({ err }, 'Idempotency cleanup failed'));
        }
        if (this.consecutiveErrors >= this.maxConsecutiveErrors) {
            // Backoff if we continuously fail (e.g., Postgres is down)
            logger.debug('Skipping outbox polling due to consecutive DB errors.');
            return;
        }
        try {
            // FIX 4.2: Chống Race Condition trong môi trường Multi-pod (VÁ LẠI - ĐẢM BẢO TRANSACTION)
            // Sử dụng explicit transaction để giữ Row-level lock (FOR UPDATE) xuyên suốt quá trình xử lý.
            const allNotifications = [];
            await db.system().$transaction(async (tx) => {
                const pendingEvents = await tx.$queryRawUnsafe(`
          SELECT * FROM "event_outbox" 
          WHERE "status" = 'PENDING' 
          ORDER BY "created_at" ASC 
          LIMIT 50 
          FOR UPDATE SKIP LOCKED
        `);
                if (pendingEvents.length === 0)
                    return;
                for (const event of pendingEvents) {
                    // ENTERPRISE GUARANTEE: Trace propagation into workers/async context
                    await loggerContext.run({
                        traceId: event.traceId || undefined,
                        tenantId: event.tenantId
                    }, async () => {
                        try {
                            // Xử lý event - Trả về danh sách notification để emit SAU KHI Transaction COMMIT
                            const notifications = await this.handleEvent(event, tx);
                            allNotifications.push(...notifications);
                            // Đánh dấu đã xử lý TRONG CÙNG TRANSACTION ĐỂ GIỮ LOCK
                            await tx.eventOutbox.update({
                                where: { id: event.id },
                                data: { status: 'PROCESSED', processedAt: new Date() }
                            });
                            logger.info({ eventId: event.id, type: event.eventType }, 'Successfully processed outbox event');
                        }
                        catch (err) {
                            logger.error({ err, eventId: event.id }, 'Failed to process outbox event');
                            const attempts = (event.attempts || 0) + 1;
                            const maxRetries = 5;
                            const isDeadLetter = attempts >= maxRetries;
                            await tx.eventOutbox.update({
                                where: { id: event.id },
                                data: {
                                    attempts,
                                    status: isDeadLetter ? 'DEAD_LETTER' : 'PENDING',
                                    lastError: err.message
                                }
                            });
                        }
                    });
                }
            }, {
                timeout: 15000,
                isolationLevel: 'ReadCommitted' // Explicitly set isolation level as audited
            });
            // FIX BUG THỜI GIAN THEO AUDIT CHÍ MẠNG: Emit notification CHỈ SAU KHI await transaction đã xong (commit an toàn)
            if (allNotifications.length > 0) {
                setImmediate(() => {
                    const io = SocketService.getIO();
                    allNotifications.forEach(n => {
                        io.to(n.room).emit(n.event, n.data);
                    });
                });
            }
            this.consecutiveErrors = 0;
        }
        catch (err) {
            const isConnectionError = err.code === 'P1001' ||
                err.name === 'PrismaClientInitializationError' ||
                err.name === 'PrismaClientKnownRequestError' ||
                (err.message && err.message.includes('connect to the database'));
            if (isConnectionError) {
                this.consecutiveErrors++;
                // Use debug or trace so it doesn't pollute standard ERROR logs constantly
                logger.debug('DB Connection error during outbox polling (will backoff)');
                return;
            }
            logger.error({ err }, 'Error during outbox polling');
        }
    }
    /**
     * Replay strategy for Dead Letter events.
     * This can be triggered manually by an admin via a special API.
     */
    static async replayEvent(eventId) {
        logger.warn({ eventId }, 'Replaying dead-letter event');
        await db.system().eventOutbox.update({
            where: { id: eventId },
            data: { status: 'PENDING', attempts: 0, lastError: null }
        });
    }
    static async handleEvent(event, tx) {
        const payload = event.payload;
        const actorId = payload._actorId;
        const deferredNotifications = [];
        // Strict Event Versioning Guard
        const SUPPORTED_VERSIONS = ['1.0', '1.1'];
        if (!SUPPORTED_VERSIONS.includes(event.version)) {
            throw new Error(`INCOMPATIBLE_EVENT_VERSION: Received v${event.version}, expected [${SUPPORTED_VERSIONS.join(',')}]`);
        }
        switch (event.eventType) {
            case 'STAFF_CREATED':
                await AuditService.log({
                    userId: actorId,
                    tenantId: event.tenantId,
                    action: 'CREATE_STAFF',
                    resource: `staff/${payload.staffId}`,
                    status: 'SUCCESS',
                    payload: { staffId: payload.staffId, fullName: payload.fullName }
                }, tx);
                const n1 = await NotificationService.create({
                    tenantId: event.tenantId,
                    title: 'Nhân viên mới',
                    message: `Nhân viên mới đã được tạo: ${payload.fullName || 'Thành công'}`,
                    type: 'INFO',
                    metadata: { staffId: payload.staffId }
                }, tx);
                deferredNotifications.push({ room: `tenant:${event.tenantId}`, event: 'notification', data: n1 });
                break;
            case 'STAFF_UPDATED':
                await AuditService.logSensitiveChange(actorId, event.tenantId, 'UPDATE_STAFF', `staff/${payload.staffId}`, payload.before, payload.after, undefined, tx);
                const n2 = await NotificationService.create({
                    tenantId: event.tenantId,
                    title: 'Cập nhật nhân viên',
                    message: `Thông tin nhân viên ${payload.fullName || payload.staffId} đã được cập nhật.`,
                    type: 'INFO',
                    metadata: { staffId: payload.staffId }
                }, tx);
                deferredNotifications.push({ room: `tenant:${event.tenantId}`, event: 'notification', data: n2 });
                break;
            case 'STAFF_DELETED':
                await AuditService.logSensitiveChange(actorId, event.tenantId, 'DELETE_STAFF', `staff/${payload.staffId}`, payload.before, null, undefined, tx);
                const n3 = await NotificationService.create({
                    tenantId: event.tenantId,
                    title: 'Xóa nhân viên',
                    message: `Một nhân viên vừa bị xóa khỏi hệ thống.`,
                    type: 'WARNING',
                    metadata: { staffId: payload.staffId }
                }, tx);
                deferredNotifications.push({ room: `tenant:${event.tenantId}`, event: 'notification', data: n3 });
                break;
            case 'SOS_SIGNAL':
                await AuditService.log({
                    userId: actorId,
                    tenantId: event.tenantId,
                    action: 'SOS_SIGNAL',
                    resource: `staff/${actorId}`,
                    status: 'SUCCESS',
                    payload
                }, tx);
                const nSOS = await NotificationService.create({
                    tenantId: event.tenantId,
                    title: '🚨 Tín hiệu SOS SOS SOS',
                    message: `Nhân viên vừa kích hoạt tín hiệu khẩn cấp! Vui lòng kiểm tra ngay.`,
                    type: 'SOS',
                    metadata: { ...payload, actorId, isSecurityAlert: true }
                }, tx);
                deferredNotifications.push({ room: `tenant:${event.tenantId}`, event: 'notification', data: nSOS });
                break;
            case 'AI_ANOMALY_DETECTED':
                await AuditService.log({
                    userId: 'SYSTEM_AI',
                    tenantId: event.tenantId,
                    action: 'AI_ANOMALY',
                    resource: payload.resource || 'unknown',
                    status: 'SUCCESS',
                    payload
                }, tx);
                const nAI = await NotificationService.create({
                    tenantId: event.tenantId,
                    title: '🚨 Phát hiện bất thường AI',
                    message: payload.reason || 'AI đã phát hiện hành vi đáng ngờ trong phiên tuần tra.',
                    type: 'AI_ANOMALY',
                    metadata: { ...payload, isSecurityAlert: true }
                }, tx);
                deferredNotifications.push({ room: `tenant:${event.tenantId}`, event: 'notification', data: nAI });
                break;
            default:
                logger.debug({ type: event.eventType }, 'No specific handler for event type');
        }
        return deferredNotifications;
    }
}
