import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { UserRole } from '../../../core/architecture/types.js';
import { StaffRepository } from '../staff.repository.js';
import { createStaffSchema } from '../staff.schema.js';
export class CreateStaffUseCase extends BaseUseCase {
    async authorize(context) {
        if (context.role !== UserRole.TENANT_ADMIN && context.role !== UserRole.SUPER_ADMIN) {
            throw new Error('FORBIDDEN_ACTION');
        }
    }
    async validate(request) {
        createStaffSchema.parse(request);
    }
    async internalExecute(context, request) {
        return await StaffRepository.create(context, request);
    }
}
