import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { UserRole } from '../../../core/architecture/types.js';
import { VendorRepository } from '../vendor.repository.js';
export class ListContractsUseCase extends BaseUseCase {
    async authorize(context) {
        const allowedRoles = [UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN];
        if (!allowedRoles.includes(context.role)) {
            throw new Error('FORBIDDEN_ACCESS');
        }
    }
    async internalExecute(context) {
        return await VendorRepository.listContracts(context);
    }
}
