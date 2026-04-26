import { db } from '../../core/db/prisma.js';
import bcrypt from 'bcryptjs';
import { logger } from '../../core/logger/index.js';
import { Staff, createStaffSchema } from './staff.schema.js';
import { EventBus } from '../../core/events/event-bus.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { SecurityContext, UserRole } from '../../core/architecture/types.js';
import { StaffEntity } from './domain/staff.entity.js';

export class StaffRepository {
  /**
   * Retrieves all staff for a tenant.
   * If role is GUARD, this will effectively return ONLY themselves thanks to withTenant proxy.
   */
  static async getAllByTenant(ctx: SecurityContext, page: number = 1, limit: number = 20): Promise<Omit<Staff, 'password'>[]> {
    const isGuard = ctx.role === UserRole.GUARD;
    const skip = (page - 1) * limit;
    
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      // FIX 5.1: Loại bỏ trường password (bcrypt hash) khỏi kết quả query, ngăn rò rỉ dữ liệu qua API List
      return await tx.staff.findMany({
        skip,
        take: limit,
        orderBy: { fullName: 'asc' },
        select: {
          id: true,
          tenantId: true,
          username: true,
          fullName: true,
          role: true,
          status: true,
          phone: true,
          tokenVersion: true,
          qualifications: true,
          createdAt: true,
          updatedAt: true,
        }
      });
    }, { ownerId: isGuard ? ctx.userId : undefined });
  }

  /**
   * Revokes all active sessions for a staff member by incrementing their token version.
   */
  static async revokeSessions(ctx: SecurityContext, id: string): Promise<void> {
    const { redisClient } = await import('../../core/redis.js');
    
    await db.withTenant(ctx.tenantId, async (tx: any) => {
      const staff = await tx.staff.update({
        where: { id },
        data: {
          tokenVersion: { increment: 1 },
          updatedAt: new Date()
        }
      });

      // Update Redis cache immediately for instant revocation and profile invalidation
      await redisClient.setex(`user_token_version:${id}`, 3600, staff.tokenVersion.toString());
      await redisClient.del(`staff_profile:${id}`);
      
      logger.info({ userId: ctx.userId, targetId: id, version: staff.tokenVersion }, 'Sessions revoked for staff member');
    });
  }

  static async getById(ctx: SecurityContext, id: string): Promise<Omit<Staff, 'password'> | null> {
    const { redisClient } = await import('../../core/redis.js');
    const cacheKey = `staff_profile:${id}`;

    // 1. Try Cache First
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {
      logger.warn({ id, err }, 'Redis Cache Read Error');
    }

    const isGuard = ctx.role === UserRole.GUARD;
    const staff = await db.withTenant(ctx.tenantId, async (tx: any) => {
      return await tx.staff.findUnique({
        where: { id },
        select: {
          id: true,
          tenantId: true,
          username: true,
          fullName: true,
          role: true,
          status: true,
          phone: true,
          tokenVersion: true,
          qualifications: true,
          createdAt: true,
          updatedAt: true,
        }
      });
    }, { ownerId: isGuard ? ctx.userId : undefined });

    // 2. Set Cache if found (TTL 1 hour)
    if (staff) {
      try {
        await redisClient.setex(cacheKey, 3600, JSON.stringify(staff));
      } catch (err) {
        logger.warn({ id, err }, 'Redis Cache Write Error');
      }
    }

    return staff;
  }

  /**
   * Internal method for auth-related lookups that NEED the password hash.
   */
  static async getByIdWithPassword(ctx: SecurityContext, id: string): Promise<Staff | null> {
    const isGuard = ctx.role === UserRole.GUARD;
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      return await tx.staff.findUnique({
        where: { id }
      }) as Staff | null;
    }, { ownerId: isGuard ? ctx.userId : undefined });
  }

  static async getEntityById(ctx: SecurityContext, id: string): Promise<StaffEntity | null> {
    const raw = await this.getByIdWithPassword(ctx, id);
    if (!raw) return null;
    return StaffEntity.create(raw.id, raw.tenantId, {
      username: raw.username,
      fullName: raw.fullName,
      phone: raw.phone,
      role: raw.role,
      status: raw.status,
      password: raw.password,
      qualifications: raw.qualifications,
    }, raw.createdAt, raw.updatedAt);
  }

  static async save(ctx: SecurityContext, entity: StaffEntity): Promise<StaffEntity> {
    const isGuard = ctx.role === UserRole.GUARD;
    
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      const before = await tx.staff.findUnique({ where: { id: entity.id } });
      if (!before) throw new Error('NOT_FOUND_OR_ACCESS_DENIED');

      const props = entity.getProps();
      const updated = await tx.staff.update({
        where: { id: entity.id },
        data: {
          fullName: props.fullName,
          phone: props.phone,
          role: props.role,
          status: props.status,
          qualifications: props.qualifications,
          updatedAt: new Date()
        }
      });

      // Invalidate Cache for consistency
      const { redisClient } = await import('../../core/redis.js');
      await redisClient.del(`staff_profile:${entity.id}`);

      // Domain Event
      await EventBus.dispatch({
        type: 'STAFF_UPDATED',
        version: '1.1',
        tenantId: ctx.tenantId,
        actorId: ctx.userId,
        payload: { 
          staffId: entity.id, 
          before: before,
          after: updated,
          changes: { status: props.status, role: props.role } 
        }
      }, tx);

      return entity;
    }, { ownerId: isGuard ? ctx.userId : undefined });
  }

  /**
   * Creates a new staff member within a transaction.
   */
  static async create(ctx: SecurityContext, data: any): Promise<Staff> {
    const validated = createStaffSchema.parse(data);
    
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      // 1. Check max employees limit
      const tenant = await tx.tenant.findUnique({
        where: { id: ctx.tenantId },
        select: { maxEmployees: true }
      });

      if (tenant) {
        const currentCount = await tx.staff.count({
          where: { tenantId: ctx.tenantId }
        });

        if (currentCount >= tenant.maxEmployees) {
          throw new Error('LIMIT_REACHED: Số lượng nhân viên đã đạt giới hạn tối đa của gói dịch vụ. Vui lòng nâng cấp hoặc xóa bớt nhân sự cũ.');
        }
      }

      // 2. Transactional check for duplicate username
      const existing = await tx.staff.findUnique({
        where: { username: validated.username }
      });
      if (existing) throw new Error('CONFLICT_USERNAME');

      // 3. Create staff record
      const staff = await tx.staff.create({
        data: {
          ...validated
        }
      });

      // 3. Dispatch Domain Event (Transactional Outbox)
      await EventBus.dispatch({
        type: 'STAFF_CREATED',
        version: '1.1',
        tenantId: ctx.tenantId,
        actorId: ctx.userId,
        payload: { staffId: staff.id, fullName: staff.fullName }
      }, tx);

      return staff as Staff;
    });
  }

  static async update(ctx: SecurityContext, id: string, data: any): Promise<Staff> {
    const isGuard = ctx.role === UserRole.GUARD;
    
    // FIX 4.5: Password Security - Băm mật khẩu nếu có thay đổi trong Repository update path
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      // 1. Fetch current state for diffing (with ownership check if guard)
      const before = await tx.staff.findUnique({ where: { id } });
      if (!before) throw new Error('NOT_FOUND_OR_ACCESS_DENIED');

      // 2. Perform update
      const staff = await tx.staff.update({
        where: { id },
        data: {
          ...data,
          updatedAt: new Date()
        }
      });

      // 3. Log Sensitive Change with Diff
      await AuditService.logSensitiveChange(
        ctx.userId,
        ctx.tenantId,
        'UPDATE_STAFF',
        `staff/${id}`,
        before,
        staff
      );

      return staff as Staff;
    }, { ownerId: isGuard ? ctx.userId : undefined });
  }

  static async delete(ctx: SecurityContext, id: string): Promise<void> {
    const { redisClient } = await import('../../core/redis.js');
    
    return await db.withTenant(ctx.tenantId, async (tx: any) => {
      const before = await tx.staff.findUnique({ where: { id } });
      if (!before) return; // Idempotent or Access Denied

      await tx.staff.delete({
        where: { id }
      });

      // Invalidate Cache
      await redisClient.del(`staff_profile:${id}`);
      await redisClient.del(`user_token_version:${id}`);

      // Domain Event
      await EventBus.dispatch({
        type: 'STAFF_DELETED',
        version: '1.1',
        tenantId: ctx.tenantId,
        actorId: ctx.userId,
        payload: { staffId: id, before }
      }, tx);
    });
  }

  static async getByUsername(username: string): Promise<Staff | null> {
    // SECURITY: Use SYSTEM context for global admin lookup, strictly limited to super-admin role
    return await db.withTenant('SYSTEM', async (tx: any) => {
      const user = await tx.staff.findUnique({
        where: { username }
      });
      // Safety check: only allow super-admin if queried via SYSTEM context
      if (user && user.role !== UserRole.SUPER_ADMIN) return null;
      return user as Staff | null;
    });
  }

  static async getByUsernameAndTenant(username: string, tenantId: string): Promise<Staff | null> {
    // This is used for standard Tenant Login - SECURE ISOLATION
    return await db.withTenant(tenantId, async (tx: any) => {
      return await tx.staff.findUnique({
        where: { username } // Auto-isolated by tenantId
      }) as Staff | null;
    });
  }
}
