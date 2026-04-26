/**
 * infra/redis/client.ts
 */

import {
  redisClient,
  redisPool,
  isLocal,
  initRedis,
  createStandaloneRedisClient,
} from '../../core/redis.js';

let bullRedis: any = null;

/**
 * ⚠️ BullMQ MUST dùng real Redis instance (KHÔNG dùng Proxy)
 */
export async function initBullRedis() {
  if (!bullRedis) {
    bullRedis = await createStandaloneRedisClient();
  }
}

export function getBullRedis() {
  if (!bullRedis) {
    throw new Error('Bull Redis chưa init');
  }
  return bullRedis;
}

export {
  redisClient as redis,     // dùng cho app
  redisPool,
  isLocal as isRedisMock,
  initRedis,
  createStandaloneRedisClient,
};
