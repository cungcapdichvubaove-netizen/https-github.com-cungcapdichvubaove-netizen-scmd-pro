import { logger } from '../../core/logger/index.js';
import { PatrolService } from '../patrol/patrol.service.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { GetMeUseCase } from './application/get-me.usecase.js';
import { SubmitFeedbackUseCase } from './application/submit-feedback.usecase.js';
import { cache } from '../../core/cache/index.js';
export class TenantController {
    static async submitFeedback(req, res) {
        try {
            const tenantId = req.user.tenantId;
            const userId = req.user.id;
            const { title, description, severity, type } = req.body;
            const useCase = new SubmitFeedbackUseCase();
            const feedback = await useCase.execute({
                tenantId,
                userId,
                title,
                description,
                severity,
                type
            });
            return res.status(201).json(feedback);
        }
        catch (err) {
            logger.error({ err }, 'Submit feedback error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async getMe(req, res) {
        try {
            const ctx = {
                userId: req.user.id,
                tenantId: req.user.tenantId,
                role: req.user.role,
                clientContext: req.clientContext
            };
            const useCase = new GetMeUseCase();
            const result = await useCase.execute(ctx, undefined);
            return res.json(result);
        }
        catch (err) {
            logger.error({ err }, 'Get me error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async getStats(req, res) {
        try {
            const ctx = {
                userId: req.user.id,
                tenantId: req.user.tenantId,
                role: req.user.role,
                clientContext: req.clientContext
            };
            // Redis caching layer
            const cacheKey = `dashboard_stats:${ctx.tenantId}`;
            const cachedStats = await cache.get(cacheKey);
            if (cachedStats) {
                return res.json(cachedStats);
            }
            // FIX 3.3: Chuyển từ việc truyền string tenantId sang truyền full SecurityContext đối tượng
            // Điều này đảm bảo PatrolService có thể thực hiện kiểm tra IS_GUARD và lọc theo ownerId chính xác.
            const [logs, checkpoints] = await Promise.all([
                PatrolService.getLogs(ctx),
                PatrolService.getCheckpoints(ctx)
            ]);
            const totalCheckpoints = checkpoints?.length || 0;
            const today = new Date().toISOString().split('T')[0];
            const logsToday = logs.filter((l) => {
                // Defensive normalization: handles both Date objects (Prisma) and ISO strings (Legacy/Firestore)
                const d = l.createdAt instanceof Date ? l.createdAt : new Date(l.createdAt);
                return d.toISOString().startsWith(today);
            });
            // Calculate completion rate based on unique checkpoints scanned today
            const uniqueCheckpointsToday = new Set(logsToday.map((l) => l.checkpointId));
            const completionRate = totalCheckpoints > 0
                ? Math.round((uniqueCheckpointsToday.size / totalCheckpoints) * 100)
                : 0;
            const result = {
                completionRate,
                totalCheckpoints,
                completedCheckpoints: uniqueCheckpointsToday.size,
                dailyStats: [
                    { name: 'Hôm nay', completion: completionRate }
                ]
            };
            // Set to redis, expire in 5 minutes (300 seconds)
            await cache.set(cacheKey, result, 300);
            return res.json(result);
        }
        catch (err) {
            logger.error({ err }, 'Get tenant stats error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async getPricing(_req, res) {
        try {
            return res.json({
                currency: 'VND',
                methods: ['bank_transfer', 'momo', 'vnpay'],
                plans: {
                    basic: { name: 'Cơ bản', price: 500000, max_guards: 5, ai_enabled: false },
                    pro: { name: 'Chuyên nghiệp', price: 2000000, max_guards: 20, ai_enabled: true },
                    enterprise: { name: 'Doanh nghiệp', price: 5000000, max_guards: 100, ai_enabled: true }
                }
            });
        }
        catch (err) {
            logger.error({ err }, 'Get pricing error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async getAuditLogs(req, res) {
        try {
            const tenantId = req.user.tenantId;
            const { limit = 50 } = req.query;
            const logs = await AuditService.getLogsByTenant(tenantId, parseInt(limit, 10));
            return res.json(logs);
        }
        catch (err) {
            logger.error({ err }, 'Get audit logs error');
            return res.status(500).json({ error: err.message });
        }
    }
}
