import { NotificationRepository } from './notification.repository.js';
import { SocketService } from '../../infra/socket/service.js';
import { logger } from '../../core/logger/index.js';
export class NotificationService {
    /**
     * Creates a notification record in DB.
     * If tx is provided, it runs within that transaction.
     */
    static async create(input, tx) {
        return await NotificationRepository.create(input, tx);
    }
    /**
     * Emits a notification via Socket.io.
     */
    static emit(input) {
        try {
            const io = SocketService.getIO();
            const room = input.userId
                ? `user:${input.userId}`
                : `tenant:${input.tenantId}`;
            io.to(room).emit('notification', {
                ...input.payload,
                timestamp: input.payload.createdAt || new Date().toISOString()
            });
            logger.debug({ tenantId: input.tenantId, type: input.payload.type }, 'Notification emitted via socket');
        }
        catch (err) {
            logger.warn({ err }, 'Failed to emit notification via socket');
        }
    }
    /**
     * Sends a notification immediately (DB + Socket).
     */
    static async send(input, tx) {
        const notification = await this.create(input, tx);
        // If we are in a transaction, we should technically wait for commit.
        // For simplicity, we use setImmediate if no tx, or let the caller handle it if tx exists.
        if (!tx) {
            setImmediate(() => this.emit({
                tenantId: input.tenantId,
                userId: input.userId,
                payload: notification
            }));
        }
        return notification;
    }
    /**
     * Specifically for critical security alerts (SOS, AI Anomaly)
     */
    static async sendSecurityAlert(tenantId, title, message, type, metadata) {
        return this.send({
            tenantId,
            title: `🚨 ${title}`,
            message,
            type,
            metadata: {
                ...metadata,
                isSecurityAlert: true
            }
        });
    }
}
