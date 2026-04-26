import { NotificationRepository } from './notification.repository.js';
import { logger } from '../../core/logger/index.js';
export class NotificationController {
    /**
     * GET /api/notifications
     */
    static async list(req, res) {
        try {
            const tenantId = req.user.tenantId;
            const notifications = await NotificationRepository.findByTenant(tenantId);
            return res.json(notifications);
        }
        catch (err) {
            logger.error({ err }, 'Failed to list notifications');
            return res.status(500).json({ error: 'Internal server error' });
        }
    }
    /**
     * PATCH /api/notifications/:id/read
     */
    static async markAsRead(req, res) {
        try {
            const { id } = req.params;
            const tenantId = req.user.tenantId;
            if (!id) {
                return res.status(400).json({ error: 'Missing notification ID' });
            }
            await NotificationRepository.markAsRead(id, tenantId);
            return res.json({ success: true });
        }
        catch (err) {
            logger.error({ err }, 'Failed to mark notification as read');
            return res.status(500).json({ error: 'Internal server error' });
        }
    }
    /**
     * POST /api/notifications/mark-all-read
     */
    static async markAllAsRead(req, res) {
        try {
            const tenantId = req.user.tenantId;
            const userId = req.user.id;
            await NotificationRepository.markAllAsRead(tenantId, userId);
            return res.json({ success: true });
        }
        catch (err) {
            logger.error({ err }, 'Failed to mark all notifications as read');
            return res.status(500).json({ error: 'Internal server error' });
        }
    }
}
