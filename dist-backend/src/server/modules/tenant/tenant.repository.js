import { db as prisma } from '../../core/db/prisma.js';
import { cache } from '../../core/cache/index.js';
// logger removed because it was unused
export class TenantRepository {
    static async getAll() {
        const tenants = await prisma.system().tenant.findMany({
            orderBy: { createdAt: 'desc' }
        });
        return tenants;
    }
    static async getById(id) {
        const cacheKey = `tenant:${id}`;
        const cached = await cache.get(cacheKey);
        if (cached)
            return cached;
        try {
            // PostgreSQL is Source of Truth
            const tenant = await prisma.system().tenant.findUnique({
                where: { id }
            });
            if (tenant) {
                await cache.set(cacheKey, tenant, 1800);
                return tenant;
            }
            return null;
        }
        catch (err) {
            if (process.env.NODE_ENV !== 'production' && id.startsWith('mock-tenant-')) {
                return {
                    id,
                    name: 'Demo Tenant',
                    subdomain: id.replace('mock-tenant-', ''),
                    plan: 'PRO',
                    subscriptionPlan: 'PRO',
                    status: 'active'
                };
            }
            throw err;
        }
    }
    static async getBySubdomain(subdomain) {
        const tenant = await prisma.system().tenant.findUnique({
            where: { subdomain }
        });
        return tenant;
    }
    static async save(data) {
        const id = data.id || crypto.randomUUID();
        // Save to PostgreSQL
        const tenant = await prisma.system().tenant.upsert({
            where: { id },
            update: {
                name: data.name,
                subdomain: data.subdomain,
                plan: data.plan,
                contactEmail: data.contactEmail || data.contact_email,
                contactPhone: data.contactPhone || data.contact_phone,
                ownerName: data.ownerName || data.owner_name,
                maxEmployees: data.maxEmployees || data.max_employees || 5,
                status: data.status || 'active'
            },
            create: {
                id,
                name: data.name,
                subdomain: data.subdomain,
                plan: data.plan || 'TRIAL',
                contactEmail: data.contactEmail || data.contact_email,
                contactPhone: data.contactPhone || data.contact_phone,
                ownerName: data.ownerName || data.owner_name,
                maxEmployees: data.maxEmployees || data.max_employees || 5,
                status: data.status || 'active'
            }
        });
        await cache.del(`tenant:${id}`);
        return tenant;
    }
}
