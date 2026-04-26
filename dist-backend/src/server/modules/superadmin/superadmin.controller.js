import { SuperAdminService } from './superadmin.service.js';
import { NewsRepository } from '../news/news.repository.js';
import { logger } from '../../core/logger/index.js';
import { onboardTenantSchema, updateSubscriptionSchema } from './superadmin.schema.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { UpdateTenantSubscriptionUseCase } from './application/update-tenant-subscription.usecase.js';
export class SuperAdminController {
    static async getStats(_req, res) {
        try {
            const stats = await SuperAdminService.getStats();
            return res.json(stats);
        }
        catch (err) {
            logger.error({ err }, 'Get stats error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async runIntegrityCheck(_req, res) {
        return res.json({ success: true, message: "Hệ thống đã hợp nhất Database (PostgreSQL). Không cần kiểm tra chéo Firestore." });
    }
    static async listTenants(_req, res) {
        try {
            const tenants = await SuperAdminService.listTenants();
            return res.json(tenants);
        }
        catch (err) {
            logger.error({ err }, 'List tenants error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async getMediaSettings(_req, res) {
        try {
            const config = await SuperAdminService.getStorageConfig();
            return res.json(config);
        }
        catch (err) {
            logger.error({ err }, 'Get media settings error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async updateMediaSettings(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const config = await SuperAdminService.updateStorageConfig(req.body);
            await AuditService.log({
                userId: ctx.userId,
                tenantId: 'SYSTEM',
                action: 'UPDATE_MEDIA_SETTINGS',
                resource: 'system/settings/media',
                status: 'SUCCESS',
                payload: req.body
            });
            res.json(config);
            return;
        }
        catch (err) {
            logger.error({ err }, 'Update media settings error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async onboardTenant(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const validatedData = onboardTenantSchema.parse(req.body);
            const tenant = await SuperAdminService.onboardTenant(validatedData);
            await AuditService.log({
                userId: ctx.userId,
                tenantId: 'SYSTEM',
                action: 'ONBOARD_TENANT',
                resource: `tenants/${tenant.id}`,
                status: 'SUCCESS',
                payload: { subdomain: tenant.subdomain }
            });
            return res.json(tenant);
        }
        catch (err) {
            logger.error({ err }, 'Onboard tenant error');
            return res.status(500).json({ error: err.message });
        }
    }
    // News Management
    static async listNews(_req, res) {
        try {
            const news = await NewsRepository.getAll();
            return res.json(news);
        }
        catch (err) {
            logger.error({ err }, 'List news error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async createNews(req, res) {
        try {
            const news = await NewsRepository.create(req.body);
            return res.json(news);
        }
        catch (err) {
            logger.error({ err }, 'Create news error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async updateNews(req, res) {
        try {
            const id = req.params.id;
            const news = await NewsRepository.update(id, req.body);
            return res.json(news);
        }
        catch (err) {
            logger.error({ err }, 'Update news error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async deleteNews(req, res) {
        try {
            const id = req.params.id;
            await NewsRepository.delete(id);
            return res.json({ success: true });
        }
        catch (err) {
            logger.error({ err }, 'Delete news error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async updateSubscription(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const tenantId = req.params.tenantId;
            const { plan } = updateSubscriptionSchema.parse(req.body);
            const useCase = new UpdateTenantSubscriptionUseCase();
            await useCase.execute(ctx, { tenantId, plan });
            await AuditService.log({
                userId: ctx.userId,
                tenantId: 'SYSTEM',
                action: 'UPDATE_TENANT_SUBSCRIPTION',
                resource: `tenants/${tenantId}`,
                status: 'SUCCESS',
                payload: { plan }
            });
            return res.json({ success: true, message: `Tenant đã được chuyển sang gói ${plan}` });
        }
        catch (err) {
            logger.error({ err }, 'Update subscription error');
            return res.status(err.status || 500).json({ error: err.message });
        }
    }
}
