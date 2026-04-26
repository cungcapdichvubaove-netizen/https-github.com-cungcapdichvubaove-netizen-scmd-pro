import { db } from '../../core/db/prisma.js';
import bcrypt from 'bcryptjs';
import { logger } from '../../core/logger/index.js';
import { createStaffSchema } from './staff.schema.js';
import { EventBus } from '../../core/events/event-bus.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { UserRole } from '../../core/architecture/types.js';
import { StaffEntity } from './domain/staff.entity.js';
export class StaffRepository {
    /**
     * Retrieves all staff for a tenant.
     * If role is GUARD, this will effectively return ONLY themselves thanks to withTenant proxy.
     */
    static async getAllByTenant(ctx) {
        const isGuard = ctx.role === UserRole.GUARD;
        return await db.withTenant(ctx.tenantId, async (tx) => {
            // FIX 5.1: Loại bỏ trường password (bcrypt hash) khỏi kết quả query, ngăn rò rỉ dữ liệu qua API List
            return await tx.staff.findMany({
                orderBy: { fullName: 'asc' },
                select: {
                    id: true,
                    tenantId: true,
                    username: true,
                    fullName: true,
                    role: true,
                    status: true,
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
    static async revokeSessions(ctx, id) {
        const { redisClient } = await import('../../core/redis.js');
        await db.withTenant(ctx.tenantId, async (tx) => {
            const staff = await tx.staff.update({
                where: { id },
                data: {
                    tokenVersion: { increment: 1 },
                    updatedAt: new Date()
                }
            });
            // Update Redis cache immediately for instant revocation
            await redisClient.setex(`user_token_version:${id}`, 3600, staff.tokenVersion.toString());
            logger.info({ userId: ctx.userId, targetId: id, version: staff.tokenVersion }, 'Sessions revoked for staff member');
        });
    }
    static async getById(ctx, id) {
        const isGuard = ctx.role === UserRole.GUARD;
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.staff.findUnique({
                where: { id }
            });
        }, { ownerId: isGuard ? ctx.userId : undefined });
    }
    static async getEntityById(ctx, id) {
        const raw = await this.getById(ctx, id);
        if (!raw)
            return null;
        return StaffEntity.create(raw.id, raw.tenantId, {
            username: raw.username,
            fullName: raw.fullName,
            role: raw.role,
            status: raw.status,
            password: raw.password,
            qualifications: raw.qualifications,
        }, raw.createdAt, raw.updatedAt);
    }
    static async save(ctx, entity) {
        const isGuard = ctx.role === UserRole.GUARD;
        return await db.withTenant(ctx.tenantId, async (tx) => {
            const before = await tx.staff.findUnique({ where: { id: entity.id } });
            if (!before)
                throw new Error('NOT_FOUND_OR_ACCESS_DENIED');
            const props = entity.getProps();
            const updated = await tx.staff.update({
                where: { id: entity.id },
                data: {
                    fullName: props.fullName,
                    role: props.role,
                    status: props.status,
                    qualifications: props.qualifications,
                    updatedAt: new Date()
                }
            });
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
    static async create(ctx, data) {
        const validated = createStaffSchema.parse(data);
        return await db.withTenant(ctx.tenantId, async (tx) => {
            // 1. Transactional check for duplicate username
            const existing = await tx.staff.findUnique({
                where: { username: validated.username }
            });
            if (existing)
                throw new Error('CONFLICT_USERNAME');
            // 2. Create staff record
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
            return staff;
        });
    }
    static async update(ctx, id, data) {
        const isGuard = ctx.role === UserRole.GUARD;
        // FIX 4.5: Password Security - Băm mật khẩu nếu có thay đổi trong Repository update path
        if (data.password) {
            data.password = await bcrypt.hash(data.password, 10);
        }
        return await db.withTenant(ctx.tenantId, async (tx) => {
            // 1. Fetch current state for diffing (with ownership check if guard)
            const before = await tx.staff.findUnique({ where: { id } });
            if (!before)
                throw new Error('NOT_FOUND_OR_ACCESS_DENIED');
            // 2. Perform update
            const staff = await tx.staff.update({
                where: { id },
                data: {
                    ...data,
                    updatedAt: new Date()
                }
            });
            // 3. Log Sensitive Change with Diff
            await AuditService.logSensitiveChange(ctx.userId, ctx.tenantId, 'UPDATE_STAFF', `staff/${id}`, before, staff);
            return staff;
        }, { ownerId: isGuard ? ctx.userId : undefined });
    }
    static async delete(ctx, id) {
        return await db.withTenant(ctx.tenantId, async (tx) => {
            const before = await tx.staff.findUnique({ where: { id } });
            if (!before)
                return; // Idempotent or Access Denied
            await tx.staff.delete({
                where: { id }
            });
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
    static async getByUsername(username) {
        // SECURITY: Use SYSTEM context for global admin lookup, strictly limited to super-admin role
        return await db.withTenant('SYSTEM', async (tx) => {
            const user = await tx.staff.findUnique({
                where: { username }
            });
            // Safety check: only allow super-admin if queried via SYSTEM context
            if (user && user.role !== UserRole.SUPER_ADMIN)
                return null;
            return user;
        });
    }
    static async getByUsernameAndTenant(username, tenantId) {
        // This is used for standard Tenant Login - SECURE ISOLATION
        return await db.withTenant(tenantId, async (tx) => {
            return await tx.staff.findUnique({
                where: { username } // Auto-isolated by tenantId
            });
        });
    }
}
