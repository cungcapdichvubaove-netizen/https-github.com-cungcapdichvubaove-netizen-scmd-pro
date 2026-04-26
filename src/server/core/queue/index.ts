import { Queue, Worker, Job, DefaultJobOptions } from 'bullmq';
import { redis, isRedisMock } from '../../infra/redis/client.js';
import { logger } from '../logger/index.js';
import crypto from 'crypto';

// ENTERPRISE GUARANTEES: Standardized Retry Policy
const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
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
export const generateIdempotencyKey = (payload: any, salt: string = ''): string => {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload) + salt)
    .digest('hex');
};

// 2. Dead Letter Queue (DLQ)
let _dlqQueue: Queue | null = null;
export const getDLQQueue = (): Queue | null => {
  if (isRedisMock) return null;

  if (!_dlqQueue) {
    _dlqQueue = new Queue('DLQ', { connection: redis as any });
  }

  return _dlqQueue;
};

// ─── Mock Layer ─────────────────────────────────────────────

class MockQueue {
  private jobs: Map<string, any> = new Map();
  constructor(public name: string) {}

  async add(name: string, data: any, opts?: any) {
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

  async getJob(id: string) {
    return this.jobs.get(id);
  }
}

class MockWorker {
  constructor(public name: string, public processor: any) {}
  on() {
    return this;
  }
  async run() {
    logger.info({ name: this.name }, 'MockWorker started');
  }
  async close() {}
}

// ─── Queue Singleton ────────────────────────────────────────

let _heavyQueue: Queue | null = null;
let _lightQueue: Queue | null = null;

export const getHeavyQueue = (): Queue => {
  if (!_heavyQueue) {
    _heavyQueue = isRedisMock
      ? (new MockQueue('heavy-jobs') as unknown as Queue)
      : new Queue('heavy-jobs', { connection: redis as any, defaultJobOptions: DEFAULT_JOB_OPTIONS });
  }
  return _heavyQueue;
};

export const getLightQueue = (): Queue => {
  if (!_lightQueue) {
    _lightQueue = isRedisMock
      ? (new MockQueue('light-jobs') as unknown as Queue)
      : new Queue('light-jobs', { connection: redis as any, defaultJobOptions: DEFAULT_JOB_OPTIONS });
  }
  return _lightQueue;
};

// ─── Worker Factory (FIX CHÍNH Ở ĐÂY) ───────────────────────

export const createWorker = (name: string, processor: (job: Job) => Promise<any>, customConcurrency?: number) => {
  if (isRedisMock) {
    return new MockWorker(name, processor) as unknown as Worker;
  }

  // PERF-05 Fix: Allow custom concurrency dynamically
  const worker = new Worker(name, processor, {
    connection: redis as any,
    autorun: false,
    concurrency: customConcurrency || 20,
  });

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id, name: job.name }, 'Worker Job Completed');
  });

  worker.on('failed', async (job, err) => {
    logger.error(
      {
        jobId: job?.id,
        name: job?.name,
        attemptsMade: job?.attemptsMade,
        err: err.message,
      },
      'Worker Job Failed',
    );

    if (job && job.attemptsMade >= (job.opts.attempts || 1)) {
      logger.warn({ jobId: job.id }, 'Job exhausted all retries. Moving to DLQ.');

      const dlq = getDLQQueue();
      if (dlq) {
        await dlq.add(
          `DLQ_${job.name}`,
          {
            originalJobId: job.id,
            data: job.data,
            error: err.message,
            failedAt: new Date().toISOString(),
          },
          { jobId: `DLQ_${job.id}` },
        );
      }
    }
  });

  return worker;
};

// ─── Queue Service ──────────────────────────────────────────

export class QueueService {
  static async addJob(name: string, payload: any, salt: string = '', options: { delay?: number } = {}) {
    const jobId = generateIdempotencyKey(payload, salt);

    const isHeavy = payload.type === 'GENERATE_PDF' || payload.type === 'SCREENSHOT';
    const queue = isHeavy ? getHeavyQueue() : getLightQueue();

    const job = await queue.add(name, payload, { jobId, delay: options.delay });

    logger.info(
      { jobId: job.id, name, isHeavy, isDuplicate: job.id !== jobId },
      'Job dispatched (Enterprise Logic)',
    );

    return job;
  }

  static async getJobStatus(id: string) {
    let job = await getLightQueue().getJob(id) || await getHeavyQueue().getJob(id);

    if (!job) {
      const dlq = getDLQQueue();
      if (dlq) job = await dlq.getJob(`DLQ_${id}`);
    }

    return job;
  }

  static async getDLQJobs(limit: number = 10) {
    const dlq = getDLQQueue();
    if (!dlq || isRedisMock) return [];

    return await dlq.getJobs(['waiting', 'active', 'completed'], 0, limit - 1, true);
  }
}
