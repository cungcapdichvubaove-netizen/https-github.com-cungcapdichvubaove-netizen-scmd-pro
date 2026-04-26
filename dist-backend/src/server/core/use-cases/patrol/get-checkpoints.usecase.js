import { BaseUseCase } from '../../architecture/usecase.js';
import { PatrolRepository } from '../../../modules/patrol/repositories/patrol.repository.js';
export class GetCheckpointsUseCase extends BaseUseCase {
    async authorize(context) {
        if (!context.tenantId)
            throw new Error('UNAUTHORIZED: tenantId missing');
    }
    async internalExecute(context) {
        return await PatrolRepository.getCheckpointsByTenant(context.tenantId);
    }
}
