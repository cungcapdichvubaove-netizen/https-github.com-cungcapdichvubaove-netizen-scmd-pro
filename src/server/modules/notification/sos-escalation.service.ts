import { db } from '../../core/db/prisma.js';
import { NotificationService } from './notification.service.js';
import { logger } from '../../core/logger/index.js';

export class SOSEscalationService {
  static async checkEscalation(data: { incidentId: string; tenantId: string; staffId: string }) {
    const incident = await db.system().incident.findUnique({
      where: { id: data.incidentId }
    });

    if (!incident) return;

    // If still open/reported after 5 minutes, escalate
    if (incident.status === 'reported' || incident.status === 'open') {
      // Escalation logic: find on-duty supervisors (or all active supervisors)
      const supervisors = await db.system().staff.findMany({
        where: {
          tenantId: data.tenantId,
          role: 'supervisor',
          status: 'active' // assuming 'status' column represents active state
        }
      });

      for (const supervisor of supervisors) {
        await NotificationService.create({
          tenantId: data.tenantId,
          userId: supervisor.id,
          title: '🚨 CHIẾN TỊCH SOS BỊ BỎ QUA - LEO THANG CẤP CHỈ HUY',
          message: `Tín hiệu SOS từ staff ${data.staffId} chưa được xử lý sau 5 phút. Yêu cầu phản hồi ngay!`,
          type: 'CRITICAL'
        });

        // Zalo Escalation Notification
        const supervisorData = supervisor as any;
        if (supervisorData.phone) {
          try {
            const { ZaloService } = await import('../../infra/zalo/service.js');
            await ZaloService.notifyDirect(data.tenantId, `[LEO THANG SOS] Tín hiệu SOS từ staff ${data.staffId} chưa được xử lý sau 5 phút. Yêu cầu kiểm tra ngay!`, [supervisorData.phone]);
          } catch (err) {
            logger.warn({ err, supervisorId: supervisor.id }, 'Failed to send Zalo escalation notification');
          }
        }
      }

      // Automatically update incident severity or status to escalate
      await db.system().incident.update({
        where: { id: data.incidentId },
        data: { status: 'escalated' }
      });
    }
  }
}
