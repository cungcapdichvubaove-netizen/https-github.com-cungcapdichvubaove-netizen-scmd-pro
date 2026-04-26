import { TenantRepository } from '../tenant/tenant.repository.js';
import { logger } from '../../core/logger/index.js';
import { db } from '../../core/db/prisma.js';
import { MediaService } from '../../core/media/media.service.js';
import { cache } from '../../core/cache/index.js';
export class SuperAdminService {
    static async getStats() {
        const cacheKey = 'admin:dashboard_stats';
        const cachedStats = await cache.get(cacheKey);
        if (cachedStats)
            return cachedStats;
        const tenants = await TenantRepository.getAll();
        const result = {
            totalTenants: tenants.length,
            activeTenants: tenants.filter((t) => t.status === 'active' || t.status === 'TRIAL').length,
            liteTenants: tenants.filter((t) => t.plan === 'LITE').length,
            proTenants: tenants.filter((t) => t.plan === 'PRO').length,
            enterpriseTenants: tenants.filter((t) => t.plan === 'ENTERPRISE').length,
        };
        await cache.set(cacheKey, result, 300); // 5 mins cache
        return result;
    }
    static async listTenants() {
        return await TenantRepository.getAll();
    }
    static async onboardTenant(data) {
        logger.info({ name: data.name }, 'Onboarding new tenant');
        return await TenantRepository.save(data);
    }
    static async getStorageConfig() {
        const config = await db.system().systemConfig.findUnique({
            where: { key: 'STORAGE_CONFIG' }
        });
        return config?.value || null;
    }
    static async updateStorageConfig(data) {
        logger.info('Updating global storage configuration');
        const config = await db.system().systemConfig.upsert({
            where: { key: 'STORAGE_CONFIG' },
            update: { value: data },
            create: { key: 'STORAGE_CONFIG', value: data }
        });
        // Refresh MediaService internal provider
        await MediaService.refreshConfig();
        return config.value;
    }
}
