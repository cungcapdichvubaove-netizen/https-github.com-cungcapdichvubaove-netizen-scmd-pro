import { redis } from '../../infra/redis/client.js';
import { QueueService } from './index.js';
import { logger } from '../logger/index.js';

export interface AlertData {
  tenantId: string;
  staffId: string;
  type: string;
  title: string;
  message: string;
  metadata?: any;
}

export class AlertAggregatorService {
  private static WINDOW_SECONDS = 60;

  /**
   * Adds an alert to the aggregation window.
   * If it's the first one, it schedules a dispatch job in 60s.
   * Otherwise, it just increments the counter.
   */
  static async addAlert(alert: AlertData) {
    const tId = alert.tenantId;
    const sId = alert.staffId;
    const aType = alert.type;
    
    const groupKey = `alerts:pending:${tId}:${sId}:${aType}`;
    
    try {
      const exists = await redis.exists(groupKey);
      
      if (!exists) {
        // First alert in the window: Create hash and schedule dispatch
        await redis.hset(groupKey, {
          tenantId: tId,
          staffId: sId,
          type: aType,
          title: alert.title,
          message: alert.message,
          metadata: JSON.stringify(alert.metadata || {}),
          count: '1',
          firstSeen: new Date().toISOString(),
          lastSeen: new Date().toISOString()
        });
        
        // Window TTL
        await redis.expire(groupKey, this.WINDOW_SECONDS + 10); // buffer
        
        // Schedule dispatch job via BullMQ
        await QueueService.addJob('dispatch-grouped-alert', { groupKey }, `agg:${groupKey}`);
        
        logger.debug({ groupKey }, 'Smart Alert: Grouping window started');
      } else {
        // Subsequent alerts: Increment count and update last seen
        await redis.hincrby(groupKey, 'count', 1);
        await redis.hset(groupKey, 'lastSeen', new Date().toISOString());
        
        logger.debug({ groupKey }, 'Smart Alert: Incremented aggregation count');
      }
    } catch (err) {
      logger.error({ err, groupKey }, 'Failed to aggregate alert');
      // Fallback: emit immediately if aggregation fails? 
      // For now, just log.
    }
  }

  /**
   * Dispatches the grouped alert after the window closes.
   */
  static async dispatchGroupedAlert(groupKey: string) {
    try {
      const data = await redis.hgetall(groupKey);
      if (!data || Object.keys(data).length === 0) return;

      const count = parseInt(data.count || '1', 10);
      
      // Cleanup Redis
      await redis.del(groupKey);

      return {
        tenantId: data.tenantId as string,
        staffId: data.staffId as string,
        type: data.type as string,
        title: data.title as string,
        message: data.message as string,
        metadata: JSON.parse(data.metadata || '{}'),
        count,
        firstSeen: data.firstSeen as string,
        lastSeen: data.lastSeen as string,
        isGrouped: true
      };
    } catch (err) {
      logger.error({ err, groupKey }, 'Failed to dispatch grouped alert');
      return null;
    }
  }
}
