import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { UserRole } from '../../../core/architecture/types.js';
import { VendorRepository } from '../vendor.repository.js';
import { contractSchema } from '../vendor.schema.js';
export class CreateContractUseCase extends BaseUseCase {
    async authorize(context) {
        const allowedRoles = [UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN];
        if (!allowedRoles.includes(context.role)) {
            throw new Error('FORBIDDEN_ACCESS');
        }
    }
    async internalExecute(context, data) {
        const validated = contractSchema.parse(data);
        return await VendorRepository.createContract(context, validated);
    }
}
