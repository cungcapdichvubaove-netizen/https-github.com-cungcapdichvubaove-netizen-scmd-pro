import { logger } from '../../core/logger/index.js';
import { MonitorRepository } from './monitor.repository.js';
import { RequestContextResolver } from '../../core/context/index.js';
export class MonitorController {
    static async getTrustScore(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const data = await MonitorRepository.getTrustScoreByTenant(ctx);
            res.json(data);
        }
        catch (err) {
            logger.error({ err }, 'Get trust score error');
            res.status(500).json({ error: err.message });
        }
    }
    static async getAnomalies(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const data = await MonitorRepository.getAnomaliesByTenant(ctx);
            res.json(data);
        }
        catch (err) {
            logger.error({ err }, 'Get anomalies error');
            res.status(500).json({ error: err.message });
        }
    }
}
