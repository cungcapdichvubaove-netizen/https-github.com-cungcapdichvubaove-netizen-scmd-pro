import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { TenantRepository } from '../tenant.repository.js';
export class GetMeUseCase extends BaseUseCase {
    async authorize(context) {
        if (!context.userId)
            throw new Error('UNAUTHORIZED');
    }
    async internalExecute(context) {
        const { userId, tenantId, role, clientContext } = context;
        let tenant = null;
        if (tenantId) {
            tenant = await TenantRepository.getById(tenantId);
        }
        return {
            user: { id: userId, tenantId, role, clientContext },
            tenant
        };
    }
}
