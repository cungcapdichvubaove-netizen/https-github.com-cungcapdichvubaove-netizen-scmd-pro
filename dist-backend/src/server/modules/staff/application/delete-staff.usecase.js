import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { UserRole } from '../../../core/architecture/types.js';
import { StaffRepository } from '../staff.repository.js';
export class DeleteStaffUseCase extends BaseUseCase {
    async authorize(context) {
        if (context.role !== UserRole.TENANT_ADMIN && context.role !== UserRole.SUPER_ADMIN) {
            throw new Error('FORBIDDEN_ACTION');
        }
    }
    async internalExecute(context, id) {
        await StaffRepository.delete(context, id);
    }
}
