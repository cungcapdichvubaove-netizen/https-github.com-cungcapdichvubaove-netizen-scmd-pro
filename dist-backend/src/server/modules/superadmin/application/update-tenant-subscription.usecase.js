import { db } from '../../../core/db/prisma.js';
import { logger } from '../../../core/logger/index.js';
import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { UserRole } from '../../../core/architecture/types.js';
export class UpdateTenantSubscriptionUseCase extends BaseUseCase {
    async authorize(context) {
        if (context.role !== UserRole.SUPER_ADMIN) {
            throw new Error('Unauthorized: Only Super Admins can update subscriptions');
        }
    }
    async internalExecute(context, input) {
        const { tenantId, plan } = input;
        logger.info({ tenantId, plan, executor: context.userId }, 'SuperAdmin: Updating tenant subscription plan');
        // BẮT BUỘC: Sử dụng db.system() để bypass isolationGuard vì Tenant model không thuộc về 1 tenantId cụ thể nào (Cross-tenant)
        const systemDb = db.system();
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
