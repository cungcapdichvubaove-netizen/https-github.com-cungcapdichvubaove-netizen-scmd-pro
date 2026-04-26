import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { UserRole } from '../../../core/architecture/types.js';
import { VendorRepository } from '../vendor.repository.js';
import { vendorSchema } from '../vendor.schema.js';
export class CreateVendorUseCase extends BaseUseCase {
    async authorize(context) {
        const allowedRoles = [UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN];
        if (!allowedRoles.includes(context.role)) {
            throw new Error('FORBIDDEN_ACCESS');
        }
    }
    async internalExecute(context, data) {
        const validated = vendorSchema.parse(data);
        return await VendorRepository.createVendor(context, validated);
    }
}
