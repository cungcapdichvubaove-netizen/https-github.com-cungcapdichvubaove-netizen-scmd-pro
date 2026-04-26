import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redisClient, isLocal } from '../redis.js';
import { logger } from '../logger/index.js';

const createStore = (prefix: string) => {
  if (isLocal) {
    return undefined; // Use default memory store
  }
  return new RedisStore({
    // @ts-expect-error - ioredis type mismatch in some versions
    sendCommand: (...args: string[]) => redisClient.call(...args),
    prefix: `rl:${prefix}:`,
  });
};

/**
 * Common Rate Limiting configuration based on Redis for multi-instance scalability.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 1000, 
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('gen'),
  handler: (req, res) => {
    logger.warn({ ip: req.ip, path: req.path }, 'Rate limit exceeded (General)');
    res.status(429).json({
      error: 'TOO_MANY_REQUESTS',
      message: 'Hệ thống đang bận, vui lòng thử lại sau vài phút.',
    });
  },
});

/**
 * Stricter Rate Limiter for Authentication routes (Login, Register)
 */
export const authRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 10, // Limit each IP to 10 failed login attempts per hour
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('auth'),
  skipSuccessfulRequests: true, 
  handler: (req, res) => {
    logger.error({ ip: req.ip, path: req.path }, 'Auth rate limit exceeded - Potential Brute Force');
    res.status(429).json({
      error: 'AUTH_BLOCKED',
      message: 'Bạn đã thử quá nhiều lần. Vui lòng quay lại sau 1 giờ.',
    });
  },
});

/**
 * Rate Limiter for SOS and critical signals to prevent spamming the emergency queue.
 */
export const sosRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  limit: 2, // Only 2 SOS signals per minute per device
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('sos'),
  handler: (req, res) => {
    logger.warn({ ip: req.ip, userId: (req as any).user?.id }, 'SOS Spam detected');
    res.status(429).json({
      error: 'SIGNAL_SPAM',
      message: 'Vui lòng không gửi tín hiệu khẩn cấp liên tục.',
    });
  },
});
