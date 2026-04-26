/**
 * redis.ts — Production-safe Redis client pool
 */
import { Redis } from 'ioredis';
import { logger } from './logger/index.js';
// ─── Detect môi trường ───────────────────────────────────────
const rawUrl = process.env.REDIS_URL;
export const isLocal = !rawUrl ||
    rawUrl === 'undefined' ||
    rawUrl === 'null' ||
    rawUrl.includes('localhost') ||
    rawUrl.includes('127.0.0.1');
// ─── Parse URL ───────────────────────────────────────────────
function parseRedisUrl(url) {
    try {
        const parsed = new URL(url);
        return {
            host: parsed.hostname,
            port: parsed.port ? parseInt(parsed.port, 10) : 6379,
            password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
            username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
            db: parsed.pathname ? parseInt(parsed.pathname.replace('/', ''), 10) || 0 : 0,
        };
    }
    catch (e) {
        logger.error({ url, e }, 'Failed to parse REDIS_URL — falling back to localhost');
        return { host: 'localhost', port: 6379 };
    }
}
const redisBaseOptions = isLocal ? {} : parseRedisUrl(rawUrl);
// ─── Retry strategy ──────────────────────────────────────────
function buildClientOptions(index) {
    return {
        ...redisBaseOptions,
        maxRetriesPerRequest: null,
        retryStrategy: (times) => {
            const delay = Math.min(Math.pow(2, times) * 50, 10_000);
            const jitter = Math.random() * 200;
            const total = delay + jitter;
            if (times > 3) {
                logger.error({ host: redisBaseOptions.host, port: redisBaseOptions.port, attempt: times }, `Redis Client ${index}: connection failing`);
            }
            return total;
        },
        reconnectOnError: (err) => err.message.includes('READONLY'),
    };
}
// ─── Factory ─────────────────────────────────────────────────
const mockSharedData = {};
async function createClient(index) {
    if (isLocal) {
        const { default: RedisMock } = await import('ioredis-mock');
        logger.info(`Redis Client ${index}: using ioredis-mock (DEV)`);
        return new RedisMock({ data: mockSharedData });
    }
    const client = new Redis(buildClientOptions(index));
    client.on('error', (err) => {
        logger.error({ err }, `Redis Client ${index}: error`);
    });
    client.on('connect', () => {
        logger.info(`Redis Client ${index}: connected`);
    });
    return client;
}
// ─── Pool ────────────────────────────────────────────────────
class RedisConnectionPool {
    pool = [];
    poolSize;
    currentIndex = 0;
    initialized = false;
    constructor(size) {
        this.poolSize = size;
    }
    async init() {
        if (this.initialized)
            return;
        this.pool = await Promise.all(Array.from({ length: this.poolSize }, (_, i) => createClient(i)));
        this.initialized = true;
        logger.info({ poolSize: this.poolSize, isLocal }, 'Redis pool initialized');
    }
    getClient() {
        if (!this.initialized) {
            throw new Error('Redis not initialized');
        }
        const client = this.pool[this.currentIndex];
        if (!client)
            throw new Error('Redis client missing');
        this.currentIndex = (this.currentIndex + 1) % this.poolSize;
        return client;
    }
}
// ─── Singleton pool ──────────────────────────────────────────
const POOL_SIZE = Number(process.env.REDIS_POOL_SIZE) || 5;
export const redisPool = new RedisConnectionPool(POOL_SIZE);
export async function initRedis() {
    await redisPool.init();
}
// ─── ❌ REMOVE PROXY ─────────────────────────────────────────
// ✅ API dùng pool - Proxy để hỗ trợ mọi method của ioredis
export const redisClient = new Proxy({}, {
    get: (_, prop) => {
        const client = redisPool.getClient();
        const val = client[prop];
        if (typeof val === 'function') {
            return val.bind(client);
        }
        return val;
    }
});
// ─── ✅ BULLMQ CONNECTION RIÊNG (FIX CHÍNH) ──────────────────
let bullRedis = null;
export async function initBullRedis() {
    if (!bullRedis) {
        bullRedis = await createClient(999);
        logger.info('BullMQ Redis initialized');
    }
}
export function getBullRedis() {
    if (!bullRedis) {
        throw new Error('BullRedis not initialized');
    }
    return bullRedis;
}
// ─── Standalone ──────────────────────────────────────────────
export async function createStandaloneRedisClient() {
    return createClient(-1);
}
