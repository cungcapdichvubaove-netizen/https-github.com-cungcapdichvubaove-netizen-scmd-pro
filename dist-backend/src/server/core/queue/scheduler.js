import { getAutomationQueue } from './index.js';
import { logger } from '../logger/index.js';
export class Scheduler {
    static outboxInterval;
    static async init() {
        logger.info('Initializing automated job scheduler');
        try {
            // 1. Event Outbox Polling (every 5 seconds)
            // We use a repeatable job instead of setInterval for better distributed guarantees
            await getAutomationQueue().add('OUTBOX_POLLING', { type: 'OUTBOX_POLLING' }, {
                repeat: {
                    every: 5000, // 5 seconds
                },
                jobId: 'outbox_polling_singleton', // Ensure only one exists cluster-wide
                removeOnComplete: true,
                removeOnFail: true,
            });
            logger.info('Event Outbox Polling scheduled with BullMQ (every 5s)');
        }
        catch (err) {
            logger.error({ err }, 'Failed to schedule automated jobs');
        }
    }
    static stop() {
        if (this.outboxInterval) {
            clearInterval(this.outboxInterval);
        }
    }
}
