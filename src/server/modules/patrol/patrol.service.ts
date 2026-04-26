import { PatrolRepository } from './repositories/patrol.repository.js';
import { logger } from '../../core/logger/index.js';
import { db } from '../../core/db/prisma.js';
import { ScanQRUseCase } from '../../core/use-cases/patrol/scan-qr.usecase.js';
import { SecurityContext, LocationDTO, CreateCheckpointDTO, ScanQRMetadata } from '../../core/architecture/types.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { cache } from '../../core/cache/index.js';

const scanQRUseCase = new ScanQRUseCase();

export class PatrolService {
  static async getLogs(ctx: SecurityContext) {
    return await PatrolRepository.getLogsByTenant(ctx);
  }

  static async scanQR(ctx: SecurityContext, checkpointId: string, location: LocationDTO, metadata: ScanQRMetadata = {}) {
    try {
      return await scanQRUseCase.execute(ctx, {
        checkpointId,
        staffId: ctx.userId,
        location,
        _signature: metadata._signature,
        _timestamp: typeof metadata._timestamp === 'string' ? parseInt(metadata._timestamp, 10) : metadata._timestamp
      });
    } catch (err: any) {
      logger.error({ err, checkpointId, staffId: ctx.userId }, 'ScanQR failed');
      throw err;
    }
  }

  static async completePatrol(ctx: SecurityContext, data: { checkpointId: string, location?: LocationDTO, startTime: string, endTime: string, checkItemsData?: any[], anomaly?: any, deviceId?: string, _signature?: string, _timestamp?: string }) {
    try {
      const start = new Date(data.startTime);
      const end = new Date(data.endTime);
      const now = new Date();
      
      if (start >= end) throw new Error('INVALID_TIMERANGE: startTime must be before endTime');
      if (end > new Date(now.getTime() + 5 * 60 * 1000)) { // Max 5 min clock skew
        throw new Error('FUTURE_TIMESTAMP: endTime cannot be in the future');
      }
      const durationMinutes = (end.getTime() - start.getTime()) / 60000;
      if (durationMinutes < 0.5 || durationMinutes > 480) { // 30 seconds to 8 hours
        throw new Error('SUSPICIOUS_DURATION');
      }

      // 1. Verify location if coords provided
      let isLocationValid = true;
      if (data.location) {
        isLocationValid = await PatrolRepository.verifyGuardLocation(
          ctx.tenantId, 
          data.checkpointId, 
          data.location.lat, 
          data.location.lon
        );
        if (!isLocationValid) {
          logger.warn({ ctx, checkpointId: data.checkpointId }, 'FRAUD_DETECTED: Guard completed patrol while too far from checkpoint');
        }
      }

      // 2. Save log to PG
      const log = await PatrolRepository.createLog(
        ctx, 
        data.checkpointId, 
        {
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
        }
      );

      return { success: true, logId: log.id };
    } catch (err: any) {
      logger.error({ err, staffId: ctx.userId }, 'Complete patrol failed');
      throw err;
    }
  }

  static async getCheckpoints(ctx: SecurityContext) {
    const cacheKey = `tenant:${ctx.tenantId}:checkpoints`;
    return await cache.getOrFetch(cacheKey, async () => {
      return await PatrolRepository.getCheckpointsByTenant(ctx.tenantId);
    }, 300); // 5 minutes
  }

  static async createCheckpoint(ctx: SecurityContext, data: CreateCheckpointDTO) {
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

  static async updateCheckpoint(ctx: SecurityContext, id: string, data: Partial<CreateCheckpointDTO>) {
    const existing = await PatrolRepository.getCheckpointById(ctx.tenantId, id);
    if (!existing) throw new Error('Checkpoint not found');
    if (existing.tenantId !== ctx.tenantId) throw new Error('Cross-tenant access denied');
  
    const updated = await PatrolRepository.updateCheckpoint(ctx.tenantId, id, data);
    
    // Invalidate cache
    await cache.del(`tenant:${ctx.tenantId}:checkpoints`);

    await AuditService.logSensitiveChange(
      ctx.userId,
      ctx.tenantId,
      'UPDATE_CHECKPOINT',
      `checkpoint/${id}`,
      existing,
      updated
    );

    return updated;
  }

  static async deleteCheckpoint(ctx: SecurityContext, id: string) {
    const existing = await PatrolRepository.getCheckpointById(ctx.tenantId, id);
    if (!existing) throw new Error('Checkpoint not found');
    if (existing.tenantId !== ctx.tenantId) throw new Error('Cross-tenant access denied');
    
    await PatrolRepository.deleteCheckpoint(ctx.tenantId, id);
    
    // Invalidate cache
    await cache.del(`tenant:${ctx.tenantId}:checkpoints`);

    await AuditService.logSensitiveChange(
      ctx.userId,
      ctx.tenantId,
      'DELETE_CHECKPOINT',
      `checkpoint/${id}`,
      existing,
      null
    );

    return { success: true };
  }

  static async getRoutes(ctx: SecurityContext) {
    const configKey = `routes_${ctx.tenantId}`;
    const customRoutesConfig = await db.system().systemConfig.findUnique({
      where: { key: configKey }
    });

    if (customRoutesConfig && Array.isArray(customRoutesConfig.value)) {
      return customRoutesConfig.value; // Return custom routes mapped with new properties
    }

    // Basic real data: list checkpoints as a single default route with enhanced properties
    const checkpoints = await this.getCheckpoints(ctx);
    return [{
      id: 'default-route',
      name: 'Lộ trình tiêu chuẩn',
      estimatedMinutes: checkpoints.length * 5, // 5 mins per checkpoint
      schedule: '00:00 - 23:59', // All day
      isMandatory: true,
      checkpoints: checkpoints.map((c: any, index: number) => ({ 
        id: c.id, 
        name: c.name,
        checkpointOrder: index + 1,
        isMandatory: true
      }))
    }];
  }

  static async checkAttendance(ctx: SecurityContext, data: { type: string; location?: any; imageUri?: string; notes?: string }) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (data.type === 'CHECK_IN') {
      const existingCheckIn = await db.forTenant(ctx.tenantId).attendanceRecord.findFirst({
        where: {
          staffId: ctx.userId,
          type: 'CHECK_IN',
          createdAt: { gte: today }
        }
      });
      if (existingCheckIn) throw new Error('ALREADY_CHECKED_IN');
    }
    
    if (data.type === 'CHECK_OUT') {
      const openCheckIn = await db.forTenant(ctx.tenantId).attendanceRecord.findFirst({
        where: { staffId: ctx.userId, type: 'CHECK_IN', createdAt: { gte: today } }
      });
      if (!openCheckIn) throw new Error('NOT_CHECKED_IN');
    }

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

  static async getAttendance(ctx: SecurityContext, page: number = 1, limit: number = 50) {
    // PERF-01 Fix: Add base limit to avoid huge unscoped memory loads
    const skip = (page - 1) * limit;
    
    // 1. Get real attendance records
    const records = await db.forTenant(ctx.tenantId).attendanceRecord.findMany({
      orderBy: { createdAt: 'desc' },
      include: { staff: { select: { fullName: true, username: true } } },
      skip,
      take: limit // Basic limit to prevent thundering herd
    });

    // 2. Optimized DB-side aggregation
    const summaryDataRaw = await db.forTenant(ctx.tenantId).patrolLog.groupBy({
      by: ['staffId'],
      _count: { id: true },
      _max: { createdAt: true },
      orderBy: { _count: { id: 'desc' } },
      take: 50
    });
    
    // Get staff names for the summary
    const summary = [];
    const summaryData = summaryDataRaw || [];
    
    if (summaryData.length > 0) {
      const staffIds = summaryData.map(s => s.staffId).filter(Boolean) as string[];
      
      if (staffIds.length > 0) {
        const staffs = await db.forTenant(ctx.tenantId).staff.findMany({
          where: { id: { in: staffIds } },
          select: { id: true, fullName: true, username: true }
        }) || [];
        const staffMap = new Map((staffs || []).map(s => [s.id, s.fullName || s.username]));
        
        summary.push(...summaryData.map(s => ({
          staffId: s.staffId,
          staffName: staffMap.get(s.staffId) || s.staffId,
          count: s._count.id,
          lastActive: s._max.createdAt
        })));
      }
    }

    return {
      records,
      summary
    };
  }
}
