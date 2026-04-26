import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext } from '../../architecture/types.js';
import { PatrolRepository } from '../../../modules/patrol/repositories/patrol.repository.js';

export class GetCheckpointsUseCase extends BaseUseCase<void, any[]> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (!context.tenantId) throw new Error('UNAUTHORIZED: tenantId missing');
  }

  protected async internalExecute(context: SecurityContext): Promise<any[]> {
    return await PatrolRepository.getCheckpointsByTenant(context.tenantId);
  }
}
