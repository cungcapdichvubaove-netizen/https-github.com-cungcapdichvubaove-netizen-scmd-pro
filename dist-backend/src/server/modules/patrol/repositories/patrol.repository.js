import { db } from '../../../core/db/prisma.js';
import { PATROL_PROXIMITY_METERS } from '../patrol.constants.js';
import { UserRole } from '../../../core/architecture/types.js';
export class PatrolRepository {
    /**
     * Creates a new patrol log entry.
     */
    static async createLog(ctx, checkpointId, metadata = {}) {
        if (!ctx.tenantId)
            throw new Error('SECURITY_ALERT: tenantId is missing');
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.patrolLog.create({
                data: {
                    staffId: ctx.userId,
                    checkpointId,
                    metadata: metadata || {},
                },
            });
        });
    }
    /**
     * Retrieves recent patrol logs for a specific tenant.
     * If context role is GUARD, enforces ownership filtering.
     */
    static async getLogsByTenant(ctx, limit = 20) {
        if (!ctx.tenantId)
            throw new Error('SECURITY_ALERT: tenantId is missing');
        const isGuard = ctx.role === UserRole.GUARD;
        // Using RLS + Auto-isolation + Optional Ownership via withTenant
        return await db.withTenant(ctx.tenantId, async (tx) => {
            return await tx.patrolLog.findMany({
                take: limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    staffId: true,
                    checkpointId: true,
                    createdAt: true,
                    metadata: true,
                    staff: {
                        select: {
                            fullName: true,
                            username: true
                        }
                    },
                    checkpoint: {
                        select: {
                            name: true,
                            status: true
                        }
                    }
                }
            });
        }, {
            ownerId: isGuard ? ctx.userId : undefined
        });
    }
    static async getCheckpointsByTenant(tenantId) {
        if (!tenantId)
            throw new Error('SECURITY_ALERT: tenantId is missing');
        return await db.withTenant(tenantId, async (tx) => {
            // NOTE: Location is Unsupported type. Basic findMany works for standard columns.
            return await tx.checkpoint.findMany({
                select: {
                    id: true,
                    name: true,
                    status: true,
                    qrHash: true,
                    updatedAt: true
                }
            });
        });
    }
    static async getCheckpointById(tenantId, id) {
        if (!tenantId)
            throw new Error('SECURITY_ALERT: tenantId is missing');
        return await db.withTenant(tenantId, async (tx) => {
            return await tx.checkpoint.findFirst({
                where: { id }
            });
        });
    }
    static async createCheckpoint(tenantId, data) {
        if (!tenantId)
            throw new Error('SECURITY_ALERT: tenantId is missing');
        return await db.withTenant(tenantId, async (tx) => {
            const { name, latitude, longitude, qr_hash, check_items } = data;
            // We must use raw SQL because the 'location' geography field is Unsupported in Prisma DSL
            const result = await tx.$queryRaw `
        INSERT INTO "checkpoints" ("id", "tenant_id", "name", "qr_hash", "check_items", "location", "created_at", "updated_at")
        VALUES (
          gen_random_uuid(), 
          ${tenantId}, 
          ${name}, 
          ${qr_hash}, 
          ${check_items ? JSON.stringify(check_items) : null}::jsonb,
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
          NOW(),
          NOW()
        )
        RETURNING *
      `;
            return result[0];
        });
    }
    static async updateCheckpoint(tenantId, id, data) {
        if (!tenantId)
            throw new Error('SECURITY_ALERT: tenantId is missing');
        return await db.withTenant(tenantId, async (tx) => {
            const { name, latitude, longitude, qr_hash, check_items } = data;
            if (latitude !== undefined && longitude !== undefined) {
                await tx.$executeRaw `
          UPDATE "checkpoints"
          SET 
            "name" = COALESCE(${name}, "name"),
            "qr_hash" = COALESCE(${qr_hash}, "qr_hash"),
            "check_items" = COALESCE(${check_items ? JSON.stringify(check_items) : null}::jsonb, "check_items"),
            "location" = ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
            "updated_at" = NOW()
          WHERE "id" = ${id} AND "tenant_id" = ${tenantId}
        `;
            }
            else {
                await tx.$executeRaw `
          UPDATE "checkpoints"
          SET 
            "name" = COALESCE(${name}, "name"),
            "qr_hash" = COALESCE(${qr_hash}, "qr_hash"),
            "check_items" = COALESCE(${check_items ? JSON.stringify(check_items) : null}::jsonb, "check_items"),
            "updated_at" = NOW()
          WHERE "id" = ${id} AND "tenant_id" = ${tenantId}
        `;
            }
            return this.getCheckpointById(tenantId, id);
        });
    }
    static async deleteCheckpoint(tenantId, id) {
        if (!tenantId)
            throw new Error('SECURITY_ALERT: tenantId is missing');
        return await db.withTenant(tenantId, async (tx) => {
            return await tx.checkpoint.delete({ where: { id } });
        });
    }
    /**
     * Verifies if the guard's current location is within the allowed proximity of the checkpoint.
     * Uses PostGIS spatial functions for high precision.
     * @param tenantId Unique identifier for the tenant
     * @param checkpointId ID of the target checkpoint
     * @param currentLat Current latitude of the guard
     * @param currentLng Current longitude of the guard
     */
    static async verifyGuardLocation(tenantId, checkpointId, currentLat, currentLng) {
        // FAIL-FAST TENANT ISOLATION
        if (!tenantId) {
            throw new Error('SECURITY_ALERT: tenantId is missing in verifyGuardLocation');
        }
        // Using RLS via withTenant for raw queries
        return await db.withTenant(tenantId, async (tx) => {
            /**
             * PostGIS Spatial Query protected by RLS:
             * 1. Even if we omitted tenantId check in WHERE, RLS would block access.
             */
            const result = await tx.$queryRaw `
        SELECT id 
        FROM "checkpoints"
        WHERE "tenant_id" = ${tenantId} 
          AND "id" = ${checkpointId}
          AND ST_DWithin(
            "location",
            ST_SetSRID(ST_MakePoint(${currentLng}, ${currentLat}), 4326)::geography,
            ${PATROL_PROXIMITY_METERS}
          )
        LIMIT 1;
      `;
            return result.length > 0;
        });
    }
}
