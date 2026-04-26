import { db } from '../../core/db/prisma.js';
import { logger } from '../../core/logger/index.js';
export class NotificationRepository {
    static async create(data, tx) {
        const client = tx || db.system();
        try {
            return await client.notification.create({
                data: {
                    tenantId: data.tenantId,
                    userId: data.userId || null,
                    title: data.title,
                    message: data.message,
                    type: data.type,
                    metadata: data.metadata || {},
                    status: 'UNREAD'
                }
            });
        }
        catch (err) {
            logger.error({ err, tenantId: data.tenantId }, 'Failed to create notification');
            throw err;
        }
    }
    static async findByTenant(tenantId, limit = 50) {
        return await db.system().notification.findMany({
            where: { tenantId },
            orderBy: { createdAt: 'desc' },
            take: limit
        });
    }
    static async markAsRead(id, tenantId) {
        return await db.system().notification.updateMany({
            where: { id, tenantId },
            data: {
                status: 'READ',
                readAt: new Date()
            }
        });
    }
    static async markAllAsRead(tenantId, userId) {
        return await db.system().notification.updateMany({
            where: {
                tenantId,
                userId: userId || null,
                status: 'UNREAD'
            },
            data: {
                status: 'READ',
                readAt: new Date()
            }
        });
    }
}
