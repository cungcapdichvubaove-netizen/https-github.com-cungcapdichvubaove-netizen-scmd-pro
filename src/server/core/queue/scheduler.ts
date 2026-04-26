import { getLightQueue } from './index.js';
import { logger } from '../logger/index.js';

export class Scheduler {
  private static outboxInterval: NodeJS.Timeout;

  static async init() {
    logger.info('Initializing automated job scheduler');

    try {
      // 1. Event Outbox Polling (every 5 seconds)
      // We use a repeatable job instead of setInterval for better distributed guarantees
      await getLightQueue().add(
        'OUTBOX_POLLING',
        { type: 'OUTBOX_POLLING' },
        {
          repeat: {
            every: 5000, // 5 seconds
          },
          jobId: 'outbox_polling_singleton', // Ensure only one exists cluster-wide
          removeOnComplete: true,
          removeOnFail: true,
        }
      );
      logger.info('Event Outbox Polling scheduled (every 5s)');

      await getLightQueue().add(
        'STAFF_METRICS_UPDATE',
        { type: 'STAFF_METRICS_UPDATE' },
        {
          repeat: {
            pattern: '0 2 * * *', // Every day at 2 AM
          },
          jobId: 'staff_metrics_update_singleton',
          removeOnComplete: true,
          removeOnFail: true,
        }
      );
      logger.info('Staff Performance Metrics calculation scheduled (daily at 2AM)');

    } catch (err) {
      logger.error({ err }, 'Failed to schedule automated jobs');
    }
  }

  static stop() {
    if (this.outboxInterval) {
      clearInterval(this.outboxInterval);
    }
  }
}
