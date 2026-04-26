import { createWorker } from './index.js';
import { PuppeteerService } from '../../infra/puppeteer/service.js';
import { OutboxProcessor } from '../events/outbox-processor.js';
import { logger } from '../logger/index.js';
import { PatrolSyncService } from '../../modules/patrol/patrol.sync.service.js';
// FIX: lazy init để tránh Redis chưa init
let _automationWorker = null;
/**
 * Trả về singleton worker.
 * Worker chỉ được tạo khi hàm này được gọi (sau khi initRedis).
 */
export const getAutomationWorker = () => {
    if (!_automationWorker) {
        _automationWorker = createWorker('automation', async (job) => {
            const { type, url, options, ...data } = job.data;
            logger.info({ jobId: job.id, type }, 'Worker executing job');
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
                default:
                    throw new Error(`Unknown job type: ${type}`);
            }
        });
    }
    return _automationWorker;
};
