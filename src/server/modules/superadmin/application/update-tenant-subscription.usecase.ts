import { db } from '../../../core/db/prisma.js';
import { logger } from '../../../core/logger/index.js';
import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { SecurityContext, UserRole } from '../../../core/architecture/types.js';

export interface UpdateTenantSubscriptionInput {
  tenantId: string;
  plan: 'FREE' | 'PRO';
}

export class UpdateTenantSubscriptionUseCase extends BaseUseCase<UpdateTenantSubscriptionInput, void> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (context.role !== UserRole.SUPER_ADMIN) {
      throw new Error('Unauthorized: Only Super Admins can update subscriptions');
    }
  }

  protected async internalExecute(context: SecurityContext, input: UpdateTenantSubscriptionInput): Promise<void> {
    const { tenantId, plan } = input;

    logger.info({ tenantId, plan, executor: context.userId }, 'SuperAdmin: Updating tenant subscription plan');

    // BẮT BUỘC: Sử dụng db.system() để bypass isolationGuard vì Tenant model không thuộc về 1 tenantId cụ thể nào (Cross-tenant)
    const systemDb = db.system() as any;

    await systemDb.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionPlan: plan,
        // Đồng bộ cả trường plan cũ để đảm bảo tính tương thích nếu cần
        plan: plan === 'PRO' ? 'PRO' : 'FREE',
        updatedAt: new Date()
      }
    });

    logger.info({ tenantId, plan }, 'SuperAdmin: Tenant subscription updated successfully');
  }
}
