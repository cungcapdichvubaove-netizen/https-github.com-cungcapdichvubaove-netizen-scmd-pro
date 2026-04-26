import { db } from '../../core/db/prisma.js';
import { SecurityContext } from '../../core/architecture/types.js';
import { VendorDTO, ContractDTO } from './vendor.schema.js';

export class VendorRepository {
  static async listVendors(ctx: SecurityContext) {
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      return await tx.vendor.findMany({
        orderBy: { score: 'desc' }
      });
    });
  }

  static async createVendor(ctx: SecurityContext, data: VendorDTO) {
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      return await tx.vendor.create({
        data: {
          ...data,
          tenantId: ctx.tenantId
        }
      });
    });
  }

  static async listContracts(ctx: SecurityContext) {
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      return await tx.contract.findMany({
        include: { vendor: true },
        orderBy: { createdAt: 'desc' }
      });
    });
  }

  static async createContract(ctx: SecurityContext, data: ContractDTO) {
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      return await tx.contract.create({
        data: {
          ...data,
          tenantId: ctx.tenantId
        }
      });
    });
  }

  static async listComplianceScores(ctx: SecurityContext) {
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      return await tx.complianceScore.findMany({
        include: { contract: true },
        orderBy: { month: 'desc' }
      });
    });
  }

  static async getVendorStats(ctx: SecurityContext, vendorId: string) {
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      const scores = await tx.complianceScore.findMany({
        where: { vendorId },
        orderBy: { month: 'desc' },
        take: 12
      });
      return scores;
    });
  }
}
