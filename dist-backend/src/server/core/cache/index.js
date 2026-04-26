import { redis, isRedisMock } from '../../infra/redis/client.js';
import { logger } from '../logger/index.js';
const memoryCache = new Map();
export const cache = {
    get: async (key) => {
        try {
            // 1. Try Redis first
            const data = await redis.get(key);
            if (data) {
                return JSON.parse(data);
            }
            // 2. Fallback to memory if Redis is mock or returned nothing
            const entry = memoryCache.get(key);
            if (entry) {
                if (entry.expires > Date.now()) {
                    return JSON.parse(entry.value);
                }
                memoryCache.delete(key);
            }
            return null;
        }
        catch (e) {
            logger.error({ key, e }, 'Cache get error');
            return null;
        }
    },
    set: async (key, value, ttl = 3600) => {
        try {
            const stringValue = JSON.stringify(value);
            // 1. Always set in Redis
            await redis.set(key, stringValue, 'EX', ttl);
            // 2. Set in memory ONLY if Redis is a mock (waste avoidance)
            if (isRedisMock) {
                memoryCache.set(key, {
                    value: stringValue,
                    expires: Date.now() + (ttl * 1000)
                });
            }
        }
        catch (e) {
            logger.error({ key, e }, 'Cache set error');
        }
    },
    del: async (key) => {
        try {
            await redis.del(key);
            if (isRedisMock) {
                memoryCache.delete(key);
            }
        }
        catch (e) {
            logger.error({ key, e }, 'Cache del error');
        }
    }
};
