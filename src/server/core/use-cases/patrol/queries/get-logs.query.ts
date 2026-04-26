import { BaseUseCase } from '../../../architecture/usecase.js';
import { SecurityContext } from '../../../architecture/types.js';
import { PatrolRepository } from '../../../../modules/patrol/repositories/patrol.repository.js';

export class GetLogsQuery extends BaseUseCase<{ page?: number; limit?: number } | undefined, any[]> {
  protected async authorize(context: SecurityContext): Promise<void> {
    // Basic auth check, tenant isolation handled in repository via withTenant
    if (!context.userId) throw new Error('UNAUTHORIZED');
  }

  protected async internalExecute(context: SecurityContext, params?: { page?: number; limit?: number }): Promise<any[]> {
    const page = params?.page || 1;
    const limit = params?.limit || 20;
    return await PatrolRepository.getLogsByTenant(context, page, limit);
  }
}
