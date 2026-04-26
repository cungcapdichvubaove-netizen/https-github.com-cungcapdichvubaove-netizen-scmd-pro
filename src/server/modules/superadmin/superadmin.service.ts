import { TenantRepository } from '../tenant/tenant.repository.js';
import { logger } from '../../core/logger/index.js';
import { OnboardTenantDTO } from '../../core/architecture/types.js';
import { db } from '../../core/db/prisma.js';
import { MediaService } from '../../core/media/media.service.js';
import { cache } from '../../core/cache/index.js';

export class SuperAdminService {
  static async getStats() {
    const cacheKey = 'admin:dashboard_stats';
    const cachedStats = await cache.get(cacheKey);
    if (cachedStats) return cachedStats;

    const tenants = await TenantRepository.getAll();
    
    const result = {
      totalTenants: tenants.length,
      activeTenants: tenants.filter((t: any) => t.status === 'active' || t.status === 'TRIAL').length,
      liteTenants: tenants.filter((t: any) => t.plan === 'LITE').length,
      proTenants: tenants.filter((t: any) => t.subscriptionPlan === 'PRO' || t.plan === 'PRO').length,
      enterpriseTenants: tenants.filter((t: any) => t.plan === 'ENTERPRISE').length,
    };

    await cache.set(cacheKey, result, 300); // 5 mins cache
    return result;
  }

  static async listTenants() {
    return await TenantRepository.getAll();
  }

  static async onboardTenant(data: OnboardTenantDTO) {
    logger.info({ name: data.name }, 'Onboarding new tenant');
    return await TenantRepository.save(data);
  }

  static async updateTenantStatus(tenantId: string, status: string) {
    logger.info({ tenantId, status }, 'Updating tenant status');
    return await db.system().tenant.update({
      where: { id: tenantId },
      data: { status }
    });
  }

  static async updateTenantFeatures(tenantId: string, features: any) {
    logger.info({ tenantId, features }, 'Updating tenant features_enabled');
    return await db.system().tenant.update({
      where: { id: tenantId },
      data: { featuresEnabled: features }
    });
  }
  
  static async updateTenantMaxEmployees(tenantId: string, count: number) {
    logger.info({ tenantId, count }, 'Updating tenant max_employees');
    return await db.system().tenant.update({
      where: { id: tenantId },
      data: { maxEmployees: count }
    });
  }

  static async resetTenantAdminPassword(tenantId: string, newPassword: string) {
    logger.info({ tenantId }, 'Resetting tenant admin password');
    const bcrypt = await import('bcryptjs');
    const hashedPassword = await bcrypt.default.hash(newPassword, 10);
    
    // We update the staff member with role 'tenant-admin' in that tenant 
    // In our simplified mock db, we just update the first tenant-admin we find for that tenant
    return await db.system().staff.updateMany({
      where: { 
        id: { startsWith: `staff-${tenantId}` }, // Assuming this pattern based on seed
        role: 'tenant-admin' 
      },
      data: { password: hashedPassword }
    });
  }

  static async getStorageConfig() {
    const config = await db.system().systemConfig.findUnique({
      where: { key: 'STORAGE_CONFIG' }
    });
    return config?.value || null;
  }

  static async updateStorageConfig(data: any) {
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
