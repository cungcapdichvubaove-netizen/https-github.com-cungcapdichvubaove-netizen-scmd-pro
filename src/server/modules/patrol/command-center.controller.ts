import { Response } from 'express';
import { logger } from '../../core/logger/index.js';
import { CommandCenterRepository } from './command-center.repository.js';

export class CommandCenterController {
  static async getFeed(req: any, res: Response) {
    try {
      const tenantId = req.user?.tenantId;
      const feed = await CommandCenterRepository.getFeedByTenant(tenantId);
      return res.json(feed);
    } catch (err: any) {
      logger.error({ err }, 'Get feed error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async getMapData(req: any, res: Response) {
    try {
      const tenantId = req.user?.tenantId;
      const mapData = await CommandCenterRepository.getMapDataByTenant(tenantId);
      return res.json(mapData);
    } catch (err: any) {
      logger.error({ err }, 'Get map data error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async getPriorities(req: any, res: Response) {
    try {
      const tenantId = req.user?.tenantId;
      const priorities = await CommandCenterRepository.getPrioritiesByTenant(tenantId);
      return res.json(priorities);
    } catch (err: any) {
      logger.error({ err }, 'Get priorities error');
      return res.status(500).json({ error: err.message });
    }
  }
}
