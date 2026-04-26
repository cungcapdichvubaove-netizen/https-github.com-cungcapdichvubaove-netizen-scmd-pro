import { PatrolRepository } from './repositories/patrol.repository.js';
export class MonitorRepository {
    static async getTrustScoreByTenant(ctx) {
        // Logic: Calculate based on anomalies in recent logs
        const logs = await PatrolRepository.getLogsByTenant(ctx, 100);
        const anomalies = logs.filter((l) => l.metadata?.status === 'danger' || l.metadata?.anomaly).length;
        const score = logs.length > 0 ? Math.max(0, 100 - (anomalies / logs.length * 200)) : 100;
        return {
            tenantId: ctx.tenantId,
            averageScore: Math.round(score),
            status: score > 90 ? 'EXCELLENT' : (score > 70 ? 'GOOD' : 'WARNING'),
            trend: []
        };
    }
    static async getAnomaliesByTenant(ctx) {
        // Real data from Prisma logs
        const logs = await PatrolRepository.getLogsByTenant(ctx, 50);
        const dangerLogs = logs.filter((l) => l.metadata?.status === 'danger' || l.metadata?.anomaly);
        return {
            tenantId: ctx.tenantId,
            anomalies: dangerLogs,
            stats: {
                totalCount: dangerLogs.length,
                stationaryCount: dangerLogs.filter((l) => l.metadata?.anomaly === 'STATIONARY_ALERT').length,
                missedCount: 0,
                criticalCount: dangerLogs.filter((l) => l.metadata?.status === 'danger').length
            }
        };
    }
}
