import { Queue, Worker } from 'bullmq';
import { redis, isRedisMock } from '../../infra/redis/client.js';
import { logger } from '../logger/index.js';
import crypto from 'crypto';
// ENTERPRISE GUARANTEES: Standardized Retry Policy
const DEFAULT_JOB_OPTIONS = {
    attempts: 5,
    backoff: {
        type: 'exponential',
        delay: 5000,
    },
    removeOnComplete: {
        age: 3600 * 24,
        count: 1000,
    },
    removeOnFail: {
        age: 3600 * 24 * 7,
    },
};
// 1. Idempotency Key Generator
export const generateIdempotencyKey = (payload, salt = '') => {
    return crypto
        .createHash('sha256')
        .update(JSON.stringify(payload) + salt)
        .digest('hex');
};
// 2. Dead Letter Queue (DLQ)
let _dlqQueue = null;
export const getDLQQueue = () => {
    if (isRedisMock)
        return null;
    if (!_dlqQueue) {
        _dlqQueue = new Queue('DLQ', { connection: redis });
    }
    return _dlqQueue;
};
// ─── Mock Layer ─────────────────────────────────────────────
class MockQueue {
    name;
    jobs = new Map();
    constructor(name) {
        this.name = name;
    }
    async add(name, data, opts) {
        const id = opts?.jobId || Math.random().toString(36).substr(2, 9);
        const job = {
            id,
            name,
            data,
            getState: async () => 'completed',
            returnvalue: {},
        };
        this.jobs.set(id, job);
        logger.info({ name: this.name, jobName: name, jobId: id }, 'MockQueue: Job added');
        return job;
    }
    async getJob(id) {
        return this.jobs.get(id);
    }
}
class MockWorker {
    name;
    processor;
    constructor(name, processor) {
        this.name = name;
        this.processor = processor;
    }
    on() {
        return this;
    }
    async run() {
        logger.info({ name: this.name }, 'MockWorker started');
    }
    async close() { }
}
// ─── Queue Singleton ────────────────────────────────────────
let _automationQueue = null;
export const getAutomationQueue = () => {
    if (!_automationQueue) {
        _automationQueue = isRedisMock
            ? new MockQueue('automation')
            : new Queue('automation', {
                connection: redis,
                defaultJobOptions: DEFAULT_JOB_OPTIONS,
            });
    }
    return _automationQueue;
};
// ─── Worker Factory (FIX CHÍNH Ở ĐÂY) ───────────────────────
export const createWorker = (name, processor) => {
    if (isRedisMock) {
        return new MockWorker(name, processor);
    }
    // Chú ý: Hàm này chỉ được gọi bên trong các Worker file 
    // đã được dynamic import sau initRedis() tại bootstrap.
    const worker = new Worker(name, processor, {
        connection: redis,
        autorun: false,
        concurrency: 5,
    });
    worker.on('completed', (job) => {
        logger.info({ jobId: job.id, name: job.name }, 'Worker Job Completed');
    });
    worker.on('failed', async (job, err) => {
        logger.error({
            jobId: job?.id,
            name: job?.name,
            attemptsMade: job?.attemptsMade,
            err: err.message,
        }, 'Worker Job Failed');
        if (job && job.attemptsMade >= (job.opts.attempts || 1)) {
            logger.warn({ jobId: job.id }, 'Job exhausted all retries. Moving to DLQ.');
            const dlq = getDLQQueue();
            if (dlq) {
                await dlq.add(`DLQ_${job.name}`, {
                    originalJobId: job.id,
                    data: job.data,
                    error: err.message,
                    failedAt: new Date().toISOString(),
                }, { jobId: `DLQ_${job.id}` });
            }
        }
    });
    return worker;
};
// ─── Queue Service ──────────────────────────────────────────
export class QueueService {
    static async addJob(name, payload, salt = '') {
        const jobId = generateIdempotencyKey(payload, salt);
        const job = await getAutomationQueue().add(name, payload, { jobId });
        logger.info({ jobId: job.id, name, isDuplicate: job.id !== jobId }, 'Job dispatched (Enterprise Logic)');
        return job;
    }
    static async getJobStatus(id) {
        let job = await getAutomationQueue().getJob(id);
        if (!job) {
            const dlq = getDLQQueue();
            if (dlq)
                job = await dlq.getJob(`DLQ_${id}`);
        }
        return job;
    }
    static async getDLQJobs(limit = 10) {
        const dlq = getDLQQueue();
        if (!dlq || isRedisMock)
            return [];
        return await dlq.getJobs(['waiting', 'active', 'completed'], 0, limit - 1, true);
    }
}
