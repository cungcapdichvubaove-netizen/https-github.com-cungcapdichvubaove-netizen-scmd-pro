import { db } from '../../core/db/prisma.js';
export class VendorRepository {
    static async listVendors(ctx) {
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.vendor.findMany({
                orderBy: { score: 'desc' }
            });
        });
    }
    static async createVendor(ctx, data) {
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.vendor.create({
                data: {
                    ...data,
                    tenantId: ctx.tenantId
                }
            });
        });
    }
    static async listContracts(ctx) {
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.contract.findMany({
                include: { vendor: true },
                orderBy: { createdAt: 'desc' }
            });
        });
    }
    static async createContract(ctx, data) {
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.contract.create({
                data: {
                    ...data,
                    tenantId: ctx.tenantId
                }
            });
        });
    }
    static async listComplianceScores(ctx) {
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.complianceScore.findMany({
                include: { contract: true },
                orderBy: { month: 'desc' }
            });
        });
    }
    static async getVendorStats(ctx, vendorId) {
        return await db.withTenant(ctx.tenantId, async (tx) => {
            const scores = await tx.complianceScore.findMany({
                where: { vendorId },
                orderBy: { month: 'desc' },
                take: 12
            });
            return scores;
        });
    }
}
