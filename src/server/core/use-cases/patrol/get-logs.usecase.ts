import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext } from '../../architecture/types.js';
import { PatrolRepository } from '../../../modules/patrol/repositories/patrol.repository.js';

export class GetLogsUseCase extends BaseUseCase<{ page?: number; limit?: number }, any[]> {
  protected async authorize(context: SecurityContext): Promise<void> {
    // Basic auth check, tenant isolation handled in repository via withTenant
    if (!context.userId) throw new Error('UNAUTHORIZED');
  }

  protected async internalExecute(context: SecurityContext, params: { page?: number; limit?: number } = {}): Promise<any[]> {
    const { page = 1, limit = 20 } = params;
    return await PatrolRepository.getLogsByTenant(context, page, limit);
  }
}
