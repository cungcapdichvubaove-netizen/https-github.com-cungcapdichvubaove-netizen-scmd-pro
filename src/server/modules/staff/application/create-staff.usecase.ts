import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { SecurityContext, UserRole } from '../../../core/architecture/types.js';
import { StaffRepository } from '../staff.repository.js';
import { Staff, createStaffSchema } from '../staff.schema.js';

export class CreateStaffUseCase extends BaseUseCase<any, Staff> {
  override async authorize(context: SecurityContext): Promise<void> {
    if (context.role !== UserRole.TENANT_ADMIN && context.role !== UserRole.SUPER_ADMIN) {
      throw new Error('FORBIDDEN_ACTION');
    }
  }

  override async validate(request: any): Promise<void> {
    createStaffSchema.parse(request);
  }

  override async internalExecute(context: SecurityContext, request: any): Promise<Staff> {
    return await StaffRepository.create(context, request);
  }
}
