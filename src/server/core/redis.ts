/**
 * redis.ts — Production-safe Redis client pool
 */

import { Redis, type RedisOptions } from 'ioredis';
import { logger } from './logger/index.js';

// ─── Detect môi trường ───────────────────────────────────────

const rawUrl = process.env.REDIS_URL;

export const isLocal =
  !rawUrl ||
  rawUrl === 'undefined' ||
  rawUrl === 'null' ||
  rawUrl.includes('localhost') ||
  rawUrl.includes('127.0.0.1');

// ─── Parse URL ───────────────────────────────────────────────

function parseRedisUrl(url: string): RedisOptions {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : 6379,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      db: parsed.pathname ? parseInt(parsed.pathname.replace('/', ''), 10) || 0 : 0,
    };
  } catch (e) {
    logger.error({ url, e }, 'Failed to parse REDIS_URL — falling back to localhost');
    return { host: 'localhost', port: 6379 };
  }
}

const redisBaseOptions: RedisOptions = isLocal ? {} : parseRedisUrl(rawUrl!);

// ─── Retry strategy ──────────────────────────────────────────

function buildClientOptions(index: number): RedisOptions {
  return {
    ...redisBaseOptions,
    maxRetriesPerRequest: null,
    retryStrategy: (times: number) => {
      const delay = Math.min(Math.pow(2, times) * 50, 10_000);
      const jitter = Math.random() * 200;
      const total = delay + jitter;

      if (times > 3) {
        logger.error(
          { host: redisBaseOptions.host, port: redisBaseOptions.port, attempt: times },
          `Redis Client ${index}: connection failing`,
        );
      }

      return total;
    },
    reconnectOnError: (err: Error) => err.message.includes('READONLY'),
  };
}

// ─── Factory ─────────────────────────────────────────────────

const mockSharedData = {};

async function createClient(index: number): Promise<Redis> {
  if (isLocal) {
    const { default: RedisMock } = await import('ioredis-mock');
    logger.info(`Redis Client ${index}: using ioredis-mock (DEV)`);
    return new (RedisMock as any)({ data: mockSharedData }) as unknown as Redis;
  }

  const client = new Redis(buildClientOptions(index));

  client.on('error', (err: any) => {
    logger.error({ err }, `Redis Client ${index}: error`);
  });

  client.on('connect', () => {
    logger.info(`Redis Client ${index}: connected`);
  });

  return client;
}

// ─── Pool ────────────────────────────────────────────────────

class RedisConnectionPool {
  private pool: Redis[] = [];
  private readonly poolSize: number;
  private currentIndex = 0;
  private initialized = false;

  constructor(size: number) {
    this.poolSize = size;
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    this.pool = await Promise.all(
      Array.from({ length: this.poolSize }, (_, i) => createClient(i)),
    );

    this.initialized = true;

    logger.info({ poolSize: this.poolSize, isLocal }, 'Redis pool initialized');
  }

  getClient(): Redis {
    // If not initialized yet, try to return a client from the pool if any exists
    // ioredis will naturally queue commands until connected.
    // If pool is empty, only then throw.
    if (!this.initialized && this.pool.length === 0) {
      throw new Error('Redis pool not yet created');
    }

    const client = this.pool[this.currentIndex];
    if (!client) {
      if (this.initialized) throw new Error('Redis client missing from pool');
      // If still initializing, wait briefly or just throw if we really have nothing
      throw new Error('Redis pool is empty during initialization');
    }

    this.currentIndex = (this.currentIndex + 1) % this.poolSize;
    return client;
  }
}

// ─── Singleton pool ──────────────────────────────────────────

const POOL_SIZE = Number(process.env.REDIS_POOL_SIZE) || 5;
export const redisPool = new RedisConnectionPool(POOL_SIZE);

export async function initRedis(): Promise<void> {
  await redisPool.init();
  await redisPubSub.init();
}

// ─── ❌ REMOVE PROXY ─────────────────────────────────────────

// ✅ API dùng pool - Proxy để hỗ trợ mọi method của ioredis
export const redisClient = new Proxy({} as Redis, {
  get: (_, prop: string | symbol) => {
    const client = redisPool.getClient();
    const val = (client as any)[prop];
    
    if (typeof val === 'function') {
      return val.bind(client);
    }

    // Fallback for .call() which is common in ioredis but might be missing in mocks
    if (prop === 'call') {
      return (command: string, ...args: any[]) => {
        const cmd = command.toLowerCase();
        if (typeof (client as any)[cmd] === 'function') {
          return (client as any)[cmd](...args);
        }
        logger.warn({ command: cmd }, 'Redis command not found in mock/client');
        throw new Error(`Redis command ${cmd} not supported`);
      };
    }

    return val;
  }
});

// ─── Pub/Sub Pool (Dedicated for Socket & BullMQ) ──────────────

class RedisPubSubPool {
  private pub: Redis | null = null;
  private sub: Redis | null = null;

  async init(): Promise<void> {
    if (!this.pub) {
      this.pub = await createClient(1001); // pub
      logger.info('RedisPubSubPool: Pub client initialized');
    }
    if (!this.sub) {
      this.sub = await createClient(1002); // sub
      logger.info('RedisPubSubPool: Sub client initialized');
    }
  }

  getPub(): Redis {
    if (!this.pub) throw new Error('RedisPubSubPool Pub not initialized');
    return this.pub;
  }

  getSub(): Redis {
    if (!this.sub) throw new Error('RedisPubSubPool Sub not initialized');
    return this.sub;
  }
}

export const redisPubSub = new RedisPubSubPool();

let bullRedis: Redis | null = null;

export async function initBullRedis(): Promise<void> {
  if (!bullRedis) {
    bullRedis = await createClient(999);
    logger.info('BullMQ Redis initialized');
  }
}

export function getBullRedis(): Redis {
  if (!bullRedis) {
    throw new Error('BullRedis not initialized');
  }
  return bullRedis;
}

// ─── Standalone ──────────────────────────────────────────────

export async function createStandaloneRedisClient(): Promise<Redis> {
  return createClient(-1);
}
