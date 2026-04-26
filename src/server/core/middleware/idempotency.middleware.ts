import { Request, Response, NextFunction } from 'express';
import { redisClient as redis } from '../redis.js';
import { logger } from '../logger/index.js';
import { db } from '../db/prisma.js';

/**
 * Idempotency Service: Saves the result of an operation for a given key.
 * Now FAANG-Level: 
 * 1. Distributed Lock (Redis) to prevent race conditions.
 * 2. DB-backed Hard Persistence (PostgreSQL).
 */
export class IdempotencyService {
  private static TTL_REDIS = 24 * 60 * 60; // 24 hours
  private static TTL_DB_DAYS = 7; // Delete old records after 7 days
  private static LOCK_TTL = 30; // 30 seconds max execution time

  static async getResult(key: string): Promise<any | null> {
    const cached = await redis.get(`idemp:${key}`);
    if (cached) return JSON.parse(cached);

    const record = await db.system().idempotency.findUnique({ where: { key } });
    if (record) {
      await redis.setex(`idemp:${key}`, this.TTL_REDIS, JSON.stringify(record.result));
      return record.result;
    }
    return null;
  }

  /**
   * Acquire a lock to prevent concurrent execution of the same key.
   */
  static async acquireLock(key: string): Promise<boolean> {
    const lockKey = `idemp_lock:${key}`;
    const acquired = await redis.set(lockKey, 'LOCKED', 'EX', this.LOCK_TTL, 'NX');
    return acquired === 'OK';
  }

  static async releaseLock(key: string) {
    await redis.del(`idemp_lock:${key}`);
  }

  static async saveResult(key: string, result: any) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.TTL_DB_DAYS);

    await db.system().idempotency.upsert({
      where: { key },
      create: { key, result, expiresAt },
      update: { result, expiresAt }
    });

    await redis.setex(`idemp:${key}`, this.TTL_REDIS, JSON.stringify(result));
    await this.releaseLock(key);
    logger.info({ key }, 'Saved hard idempotency result and released lock');
  }

  /**
   * Maintenance: Cleanup expired idempotency records to prevent storage growth.
   */
  static async cleanupExpired() {
    const deleted = await db.system().idempotency.deleteMany({
      where: { expiresAt: { lt: new Date() } }
    });
    if (deleted.count > 0) {
      logger.info({ count: deleted.count }, 'Cleaned up expired idempotency records');
    }
  }
}

/**
 * Idempotency Middleware:
 * Uses 'x-idempotency-key' header to deduplicate requests.
 */
export const idempotency = async (req: Request, res: Response, next: NextFunction) => {
  const key = req.headers['x-idempotency-key'] as string;
  
  if (!key) return next();

  try {
    // 1. Check if result already exists
    const cached = await IdempotencyService.getResult(key);
    if (cached) {
      logger.info({ key, url: req.originalUrl }, 'Idempotency hit: returning cached result');
      return res.status(200).json(cached);
    }

    // 2. Acquire Distributed Lock to prevent race condition
    const locked = await IdempotencyService.acquireLock(key);
    if (!locked) {
      // If unable to lock, it means another request for the same key is in progress
      return res.status(409).json({ error: 'Conflict: Request for this key is already in progress. Please retry.' });
    }

    // Add cleanup on connection close for crash safety
    req.on('close', () => {
      if (!res.writableEnded) {
        IdempotencyService.releaseLock(key).catch(() => {});
      }
    });

    // Wrap res.json to capture result
    const originalJson = res.json;
    res.json = function(body) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        IdempotencyService.saveResult(key, body).catch(err => {
          logger.error({ err, key }, 'Failed to save idempotency result');
        });
      } else {
        // If error response, we MUST release the lock so client can retry
        IdempotencyService.releaseLock(key).catch(() => {});
      }
      return originalJson.call(this, body);
    };

    next();
  } catch (err) {
    logger.error({ err }, 'Idempotency middleware error');
    IdempotencyService.releaseLock(key).catch(() => {});
    next();
  }
};
