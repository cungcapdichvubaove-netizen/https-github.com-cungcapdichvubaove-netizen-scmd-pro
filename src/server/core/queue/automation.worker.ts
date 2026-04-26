import { createWorker } from './index.js';
import { PuppeteerService } from '../../infra/puppeteer/service.js';
import { OutboxProcessor } from '../events/outbox-processor.js';
import { logger } from '../logger/index.js';
import { PatrolSyncService } from '../../modules/patrol/patrol.sync.service.js';
import { UpdatePerformanceMetricsUseCase } from '../../modules/staff/application/update-performance-metrics.usecase.js';

// FIX: lazy init để tránh Redis chưa init
let _heavyWorker: any = null;
let _lightWorker: any = null;

const processor = async (job: any) => {
  const { type, url, options, ...data } = job.data;

  logger.info(
    { jobId: job.id, type },
    'Worker executing job'
  );

  switch (type) {
    case 'GENERATE_PDF':
      return await PuppeteerService.generatePDF(url, options);

    case 'SCREENSHOT':
      return await PuppeteerService.screenshot(url);

    case 'OUTBOX_POLLING':
      return await OutboxProcessor.processPendingEvents();

    case 'OFFLINE_SYNC_SCAN':
      return await PatrolSyncService.processOfflineScan(data);

    case 'OFFLINE_SYNC_COMPLETE':
      return await PatrolSyncService.processOfflineComplete(data);

    case 'STAFF_METRICS_UPDATE':
      return await (new UpdatePerformanceMetricsUseCase()).execute();

    case 'sos-escalation-check':
      const { SOSEscalationService } = await import('../../modules/notification/sos-escalation.service.js');
      return await SOSEscalationService.checkEscalation(data);

    case 'dispatch-grouped-alert':
      const { AlertAggregatorService } = await import('./aggregator.service.js');
      const { NotificationService } = await import('../../modules/notification/notification.service.js');
      
      const groupedAlert = await AlertAggregatorService.dispatchGroupedAlert(job.data.groupKey);
      if (groupedAlert) {
        NotificationService.emit({
          tenantId: groupedAlert.tenantId,
          payload: {
            ...groupedAlert,
            isSecurityAlert: true
          }
        });

        // Zalo Grouped Notification
        try {
          const { ZaloService } = await import('../../infra/zalo/service.js');
          const { db } = await import('../../core/db/prisma.js');
          
          const msg = `[AI GOM NHÓM - ${groupedAlert.count} sự kiện] ${groupedAlert.title}: ${groupedAlert.message}`;
          
        await ZaloService.notifyAdmins(groupedAlert.tenantId, msg, async (tId) => {
          const admins = await db.system().staff.findMany({
            where: { tenantId: tId, role: { in: ['admin', 'supervisor'] }, status: 'active' },
            select: { phone: true }
          });
          return admins;
        });
        } catch (err) {
          logger.warn({ err }, 'Failed to send Zalo notification for grouped AI anomalies');
        }
      }
      return { success: true };

    default:
      throw new Error(`Unknown job type: ${type}`);
  }
};

/**
 * Khởi tạo heavy và light workers
 */
export const initWorkers = async () => {
  if (!_heavyWorker) {
    _heavyWorker = createWorker('heavy-jobs', processor, 3); // Max 3 heavy concurrent jobs (PDF generation)
  }
  
  if (!_lightWorker) {
    _lightWorker = createWorker('light-jobs', processor, 30); // Max 30 lightweight concurrent jobs (Notifications, Sync)
  }

  await Promise.all([_heavyWorker.run(), _lightWorker.run()]);
};
