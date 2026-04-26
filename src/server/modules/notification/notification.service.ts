import { NotificationRepository, CreateNotificationInput } from './notification.repository.js';
import { SocketService } from '../../infra/socket/service.js';
import { logger } from '../../core/logger/index.js';

export class NotificationService {
  /**
   * Creates a notification record in DB.
   * If tx is provided, it runs within that transaction.
   */
  static async create(input: CreateNotificationInput, tx?: any) {
    return await NotificationRepository.create(input, tx);
  }

  /**
   * Emits a notification via Socket.io.
   */
  static emit(input: { tenantId: string; userId?: string; payload: any }) {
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
    } catch (err) {
      logger.warn({ err }, 'Failed to emit notification via socket');
    }
  }

  /**
   * Sends a notification immediately (DB + Socket).
   */
  static async send(input: CreateNotificationInput, tx?: any) {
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
  static async sendSecurityAlert(tenantId: string, title: string, message: string, type: 'SOS' | 'AI_ANOMALY', metadata?: any) {
    if (type === 'AI_ANOMALY') {
      const { AlertAggregatorService } = await import('../../core/queue/aggregator.service.js');
      await AlertAggregatorService.addAlert({
        tenantId,
        staffId: metadata?.staffId || 'system',
        type,
        title,
        message,
        metadata
      });
      // We don't send individual AI anomalies to socket immediately, 
      // the aggregator will trigger a grouped dispatch.
      // But we still save to DB for history.
      const n = await this.create({
        tenantId,
        title: `🚨 ${title}`,
        message,
        type,
        metadata: { ...metadata, isSecurityAlert: true }
      });

      // Zalo Notification for AI Anomaly
      try {
        const { ZaloService } = await import('../../infra/zalo/service.js');
        const { db } = await import('../../core/db/prisma.js');
        await ZaloService.notifyAdmins(tenantId, `[AI CẢNH BÁO] ${title}: ${message}`, async (tId) => {
          const admins = await db.system().staff.findMany({
            where: { tenantId: tId, role: { in: ['admin', 'supervisor'] }, status: 'active' },
            select: { phone: true }
          });
          return admins;
        });
      } catch (err) {
        logger.warn({ err }, 'Failed to send Zalo notification for AI Anomaly');
      }

      return n;
    }

    const n = await this.send({
      tenantId,
      title: `🚨 ${title}`,
      message,
      type,
      metadata: {
        ...metadata,
        isSecurityAlert: true
      }
    });

    // Zalo Notification for SOS
    try {
      const { ZaloService } = await import('../../infra/zalo/service.js');
      const { db } = await import('../../core/db/prisma.js');
      await ZaloService.notifyAdmins(tenantId, `[SOS KHẨN CẤP] ${title}: ${message}`, async (tId) => {
        const admins = await db.system().staff.findMany({
          where: { tenantId: tId, role: { in: ['admin', 'supervisor'] }, status: 'active' },
          select: { phone: true }
        });
        return admins;
      });
    } catch (err) {
      logger.warn({ err }, 'Failed to send Zalo notification for SOS');
    }

    return n;
  }
}
