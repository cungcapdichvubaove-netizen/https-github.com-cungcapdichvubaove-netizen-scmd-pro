import { PatrolRepository } from './repositories/patrol.repository.js';
import { logger } from '../../core/logger/index.js';
import { db } from '../../core/db/prisma.js';
import { ScanQRUseCase } from '../../core/use-cases/patrol/scan-qr.usecase.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { cache } from '../../core/cache/index.js';
const scanQRUseCase = new ScanQRUseCase();
export class PatrolService {
    static async getLogs(ctx) {
        return await PatrolRepository.getLogsByTenant(ctx);
    }
    static async scanQR(ctx, checkpointId, location, metadata = {}) {
        try {
            return await scanQRUseCase.execute(ctx, {
                checkpointId,
                staffId: ctx.userId,
                location,
                _signature: metadata._signature,
                _timestamp: typeof metadata._timestamp === 'string' ? parseInt(metadata._timestamp, 10) : metadata._timestamp
            });
        }
        catch (err) {
            logger.error({ err, checkpointId, staffId: ctx.userId }, 'ScanQR failed');
            throw err;
        }
    }
    static async completePatrol(ctx, data) {
        try {
            // 1. Verify location if coords provided
            let isLocationValid = true;
            if (data.location) {
                isLocationValid = await PatrolRepository.verifyGuardLocation(ctx.tenantId, data.checkpointId, data.location.lat, data.location.lon);
                if (!isLocationValid) {
                    logger.warn({ ctx, checkpointId: data.checkpointId }, 'FRAUD_DETECTED: Guard completed patrol while too far from checkpoint');
                }
            }
            // 2. Save log to PG
            const log = await PatrolRepository.createLog(ctx, data.checkpointId, {
                startTime: data.startTime,
                endTime: data.endTime,
                checkItems: data.checkItemsData,
                anomaly: data.anomaly || (!isLocationValid ? 'LOCATION_MISMATCH_FRAUD' : null),
                status: !isLocationValid ? 'danger' : 'ok',
                location: data.location,
                deviceId: data.deviceId,
                offlineSignature: data._signature,
                offlineTimestamp: data._timestamp,
                syncTime: new Date().toISOString()
            });
            return { success: true, logId: log.id };
        }
        catch (err) {
            logger.error({ err, staffId: ctx.userId }, 'Complete patrol failed');
            throw err;
        }
    }
    static async getCheckpoints(ctx) {
        const cacheKey = `tenant:${ctx.tenantId}:checkpoints`;
        let checkpoints = await cache.get(cacheKey);
        if (!checkpoints) {
            checkpoints = await PatrolRepository.getCheckpointsByTenant(ctx.tenantId);
            await cache.set(cacheKey, checkpoints, 300); // cache for 5 minutes
        }
        return checkpoints || [];
    }
    static async createCheckpoint(ctx, data) {
        const checkpoint = await PatrolRepository.createCheckpoint(ctx.tenantId, data);
        // Invalidate cache
        await cache.del(`tenant:${ctx.tenantId}:checkpoints`);
        await AuditService.log({
            userId: ctx.userId,
            tenantId: ctx.tenantId,
            action: 'CREATE_CHECKPOINT',
            resource: `checkpoint/${checkpoint.id}`,
            status: 'SUCCESS',
            payload: { name: checkpoint.name }
        });
        return checkpoint;
    }
    static async updateCheckpoint(ctx, id, data) {
        const existing = await PatrolRepository.getCheckpointById(ctx.tenantId, id);
        if (!existing)
            throw new Error('Checkpoint not found');
        if (existing.tenantId !== ctx.tenantId)
            throw new Error('Cross-tenant access denied');
        const updated = await PatrolRepository.updateCheckpoint(ctx.tenantId, id, data);
        await AuditService.logSensitiveChange(ctx.userId, ctx.tenantId, 'UPDATE_CHECKPOINT', `checkpoint/${id}`, existing, updated);
        return updated;
    }
    static async deleteCheckpoint(ctx, id) {
        const existing = await PatrolRepository.getCheckpointById(ctx.tenantId, id);
        if (!existing)
            throw new Error('Checkpoint not found');
        if (existing.tenantId !== ctx.tenantId)
            throw new Error('Cross-tenant access denied');
        await PatrolRepository.deleteCheckpoint(ctx.tenantId, id);
        await AuditService.logSensitiveChange(ctx.userId, ctx.tenantId, 'DELETE_CHECKPOINT', `checkpoint/${id}`, existing, null);
        return { success: true };
    }
    static async getRoutes(ctx) {
        // Basic real data: list checkpoints as a single default route
        const checkpoints = await this.getCheckpoints(ctx);
        return [{
                id: 'default-route',
                name: 'Lộ trình mặc định',
                checkpoints: checkpoints.map((c) => ({ id: c.id, name: c.name }))
            }];
    }
    static async checkAttendance(ctx, data) {
        return await db.forTenant(ctx.tenantId).attendanceRecord.create({
            data: {
                tenantId: ctx.tenantId,
                staffId: ctx.userId,
                type: data.type,
                location: data.location ? (typeof data.location === 'string' ? JSON.parse(data.location) : data.location) : null,
                imageUri: data.imageUri || null,
                notes: data.notes || null,
            }
        });
    }
    static async getAttendance(ctx) {
        // 1. Get explicit attendance records
        const records = await db.forTenant(ctx.tenantId).attendanceRecord.findMany({
            orderBy: { createdAt: 'desc' },
            include: { staff: { select: { fullName: true, username: true } } }
        });
        // 2. Also get patrol logs for fallback/summary
        const logs = await this.getLogs(ctx);
        const summary = {};
        logs.forEach((log) => {
            if (!summary[log.staffId]) {
                let staffName = log.staff?.fullName || log.staffId;
                summary[log.staffId] = { staffId: log.staffId, staffName, count: 0, lastActive: log.createdAt };
            }
            summary[log.staffId].count++;
            if (log.createdAt > summary[log.staffId].lastActive) {
                summary[log.staffId].lastActive = log.createdAt;
            }
        });
        return {
            records,
            summary: Object.values(summary)
        };
    }
}
