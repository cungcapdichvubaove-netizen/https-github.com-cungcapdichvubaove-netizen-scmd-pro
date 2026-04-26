import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { SecurityContext, UserRole } from '../../../core/architecture/types.js';
import { StaffRepository } from '../staff.repository.js';
import { Staff } from '../staff.schema.js';

export class ListStaffUseCase extends BaseUseCase<{ page?: number; limit?: number } | undefined, Omit<Staff, 'password'>[]> {
  protected async authorize(context: SecurityContext): Promise<void> {
    // Permission: staff:read (mapped in permissions.ts, normally handled by middleware)
    // But for defense-in-depth, we check role here too
    const allowedRoles = [UserRole.TENANT_ADMIN, UserRole.SUPERVISOR, UserRole.SUPER_ADMIN];
    if (!allowedRoles.includes(context.role as UserRole)) {
      throw new Error('FORBIDDEN_ACCESS');
    }
  }

  protected async internalExecute(context: SecurityContext, params?: { page?: number; limit?: number }): Promise<Omit<Staff, 'password'>[]> {
    const page = params?.page || 1;
    const limit = params?.limit || 20;
    return await StaffRepository.getAllByTenant(context, page, limit);
  }
}
