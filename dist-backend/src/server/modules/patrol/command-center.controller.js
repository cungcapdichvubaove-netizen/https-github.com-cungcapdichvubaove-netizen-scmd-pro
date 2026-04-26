import { logger } from '../../core/logger/index.js';
import { CommandCenterRepository } from './command-center.repository.js';
export class CommandCenterController {
    static async getFeed(req, res) {
        try {
            const tenantId = req.user?.tenantId;
            const feed = await CommandCenterRepository.getFeedByTenant(tenantId);
            return res.json(feed);
        }
        catch (err) {
            logger.error({ err }, 'Get feed error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async getMapData(req, res) {
        try {
            const tenantId = req.user?.tenantId;
            const mapData = await CommandCenterRepository.getMapDataByTenant(tenantId);
            return res.json(mapData);
        }
        catch (err) {
            logger.error({ err }, 'Get map data error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async getPriorities(req, res) {
        try {
            const tenantId = req.user?.tenantId;
            const priorities = await CommandCenterRepository.getPrioritiesByTenant(tenantId);
            return res.json(priorities);
        }
        catch (err) {
            logger.error({ err }, 'Get priorities error');
            return res.status(500).json({ error: err.message });
        }
    }
}
