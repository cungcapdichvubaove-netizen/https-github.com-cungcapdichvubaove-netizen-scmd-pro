import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { SecurityContext, UserRole } from '../../../core/architecture/types.js';
import { StaffRepository } from '../staff.repository.js';
import { Staff, updateStaffSchema } from '../staff.schema.js';
import { logger } from '../../../core/logger/index.js';

export class UpdateStaffUseCase extends BaseUseCase<{ id: string, data: any }, Staff> {
  override async authorize(context: SecurityContext, request: { id: string, data: any }): Promise<void> {
    // Guards can only update their own profile (this is further enforced in repository)
    if (context.role === UserRole.GUARD && context.userId !== request.id) {
      throw new Error('FORBIDDEN_ACTION');
    }
  }

  override async validate(request: { id: string, data: any }): Promise<void> {
    updateStaffSchema.parse(request.data);
  }

  override async internalExecute(context: SecurityContext, request: { id: string, data: any }): Promise<any> {
    const { id, data } = request;
    const staff = await StaffRepository.getEntityById(context, id);
    if (!staff) throw new Error('NOT_FOUND_OR_ACCESS_DENIED');

    // FIX 3.2: Chống Privilege Escalation (VÁ LẠI - HARDENED)
    // 1. Chỉ Admin mới được phép đổi Role hoặc Status
    const isAdmin = context.role === UserRole.TENANT_ADMIN || context.role === UserRole.SUPER_ADMIN;

    if (!isAdmin) {
      // Nếu không phải admin, ép buộc sử dụng role hiện tại của entity để không bị ghi đè bởi req.body
      data.role = staff.toJSON().role;
      data.status = staff.toJSON().status;
    } else {
      // 2. NGĂN CHẶN TENANT_ADMIN TỰ PHONG MÌNH (HOẶC NGƯỜI KHÁC) LÊN SUPER_ADMIN
      // Chỉ có SUPER_ADMIN mới được phép thiết lập role là SUPER_ADMIN
      if (data.role === UserRole.SUPER_ADMIN && context.role !== UserRole.SUPER_ADMIN) {
        logger.warn({ actorId: context.userId, targetId: id }, 'SECURITY VIOLATION: TenantAdmin attempted to promote a user to SuperAdmin. Blocked.');
        data.role = staff.toJSON().role; // Revert role
      }

      // FIX 5.2: NGĂN CHẶN TENANT_ADMIN GIÁNG CHỨC HOẶC TIM KIẾM LỖ HỔNG HÀNH VI TỪ SUPER_ADMIN
      // Nếu người bị thay đổi đang là SUPER_ADMIN, chỉ có SUPER_ADMIN khác mới có quyền chạm vào ROLE của họ
      if (staff.toJSON().role === UserRole.SUPER_ADMIN && context.role !== UserRole.SUPER_ADMIN && data.role && data.role !== UserRole.SUPER_ADMIN) {
        logger.warn({ actorId: context.userId, targetId: id }, 'SECURITY VIOLATION: TenantAdmin attempted to demote a SuperAdmin. Blocked.');
        data.role = staff.toJSON().role; // Revert role
      }
    }

    if (data.fullName || data.phone !== undefined) {
      staff.updateProfile(data.fullName || staff.fullName, data.role, data.phone);
    }
    
    if (data.status) {
      if (data.status === 'inactive') {
        staff.deactivate();
      } else if (data.status === 'active') {
        staff.activate();
      }
    }

    if (data.qualifications) {
      staff.updateQualifications(data.qualifications);
    }

    await StaffRepository.save(context, staff);
    return staff.toJSON();
  }
}
