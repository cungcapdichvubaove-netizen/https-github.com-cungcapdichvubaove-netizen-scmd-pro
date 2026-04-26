import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { SecurityContext } from '../../../core/architecture/types.js';
import { TenantRepository } from '../tenant.repository.js';

export class GetMeUseCase extends BaseUseCase<void, any> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (!context.userId) throw new Error('UNAUTHORIZED');
  }

  protected async internalExecute(context: SecurityContext): Promise<any> {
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
