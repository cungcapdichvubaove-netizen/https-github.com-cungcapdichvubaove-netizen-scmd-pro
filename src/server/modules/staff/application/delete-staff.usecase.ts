import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { SecurityContext, UserRole } from '../../../core/architecture/types.js';
import { StaffRepository } from '../staff.repository.js';

export class DeleteStaffUseCase extends BaseUseCase<string, void> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (context.role !== UserRole.TENANT_ADMIN && context.role !== UserRole.SUPER_ADMIN) {
      throw new Error('FORBIDDEN_ACTION');
    }
  }

  protected async internalExecute(context: SecurityContext, id: string): Promise<void> {
    await StaffRepository.delete(context, id);
  }
}
