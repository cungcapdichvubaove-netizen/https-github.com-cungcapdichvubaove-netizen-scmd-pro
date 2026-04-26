import { SecurityContext } from '../../../core/architecture/types.js';
import { db } from '../../../core/db/prisma.js';
import { NotificationService } from '../../notification/notification.service.js';
import { logger } from '../../../core/logger/index.js';

export interface CreateIncidentInput {
  type?: string;
  severity?: string;
  description?: string;
  imageUri?: string;
  location?: any;
}

export class CreateIncidentUseCase {
  async execute(ctx: SecurityContext, input: CreateIncidentInput) {
    const { type, severity, description, imageUri, location } = input;

    // Domain Logic: Criticality Detection
    const isCritical = this.detectCriticality(severity);

    const incident = await db.forTenant(ctx.tenantId).incident.create({
      data: {
        tenantId: ctx.tenantId,
        staffId: ctx.userId,
        type: type || 'Khác',
        severity: severity || 'Thấp',
        description: description || '',
        imageUri: imageUri || null,
        location: location ? (typeof location === 'string' ? JSON.parse(location) : location) : null,
        status: 'reported',
        reportedAt: new Date()
      }
    });

    // Send Real-time Notification
    await NotificationService.send({
      tenantId: ctx.tenantId,
      title: `⚠️ SỰ CỐ MỚI: ${type}`,
      message: `${(description || '').substring(0, 50)}...`,
      type: isCritical ? 'SOS' : 'INFO',
      metadata: { incidentId: incident.id }
    });

    if (isCritical) {
      this.handleCriticalIncident(ctx, incident).catch(err => 
        logger.error({ err, incidentId: incident.id }, 'Critical incident background tasks failed')
      );
    }

    return incident;
  }

  private detectCriticality(severity?: string): boolean {
    if (!severity) return false;
    const criticalTerms = ['High', 'Cao', 'Critical', 'KHẨN CẤP', 'SOS'];
    return criticalTerms.some(term => severity.toLowerCase().includes(term.toLowerCase()));
  }

  private async handleCriticalIncident(ctx: SecurityContext, incident: any) {
    logger.info({ incidentId: incident.id, tenantId: ctx.tenantId }, 'Mức độ khẩn cấp, đang kích hoạt thông báo cho quản lý.');
    
    const managers = await db.forTenant(ctx.tenantId).staff.findMany({
      where: {
        role: { in: ['admin', 'supervisor', 'tenant-admin'] },
        status: 'active'
      },
      select: { username: true }
    });

    const notifyPhones = new Set<string>();
    managers.forEach((m: any) => {
      // Regex check logic moved from controller to use case
      if (/^(\+84|0)[0-9]{9,10}$/.test(m.username)) {
        notifyPhones.add(m.username);
      }
    });

    // RESIL-02 Fix: Use fire-and-forget with logging for now, 
    // but in a production app this should be a queued job.
    if (notifyPhones.size > 0) {
      const { ZaloService } = await import('../../../infra/zalo/service.js');
      await ZaloService.notifyDirect(ctx.tenantId, `[SOS] Sự cố ${incident.type} tại đơn vị ${ctx.tenantId}. Mô tả: ${incident.description}`, Array.from(notifyPhones));
    }
  }
}
