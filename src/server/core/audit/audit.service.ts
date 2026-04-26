import { logger } from '../logger/index.js';
import { db as prisma } from '../db/prisma.js';
import { trace, context } from '@opentelemetry/api';

export interface AuditEntry {
  userId: string;
  tenantId: string;
  action: string;
  resource: string;
  payload?: any;
  diff?: {
    before: any;
    after: any;
  };
  ip?: string;
  userAgent?: string;
  status: 'SUCCESS' | 'FAILURE' | 'WARNING';
}

export class AuditService {
  /**
   * Logs an audit entry.
   * Now FAANG-Level: Supports custom Transaction context to prevent deadlocks when called within an existing transaction.
   */
  static async log(entry: AuditEntry, tx?: any) {
    try {
      const now = new Date();
      
      const dbClient = tx || prisma.system();
      
      // ENTERPRISE OBSERVABILITY: Capture traceId from OpenTelemetry context
      const currentSpan = trace.getSpan(context.active());
      const traceId = currentSpan?.spanContext().traceId;
      
      // PostgreSQL as Source of Truth
      try {
        await dbClient.auditLog.create({
          data: {
            userId: entry.userId,
            tenantId: entry.tenantId,
            action: entry.action,
            resource: entry.resource,
            payload: entry.payload ? entry.payload as any : undefined,
            diff: entry.diff ? entry.diff as any : undefined,
            ip: entry.ip,
            userAgent: entry.userAgent,
            status: entry.status,
            traceId: traceId || undefined,
            createdAt: now,
            timestamp: BigInt(now.getTime())
          }
        });
      } catch (dbErr: any) {
        if (process.env.NODE_ENV !== 'production') {
           logger.warn({ entry }, 'Audit record skipped in preview due to Prisma DB error.');
        } else {
           throw dbErr;
        }
      }
    } catch (err) {
      logger.error({ err, entry }, 'CRITICAL_AUDIT_FAILURE: Failed to write audit log to PostgreSQL');
    }
  }

  static async logSensitiveChange(
    userId: string, 
    tenantId: string, 
    action: string, 
    resource: string, 
    before: any, 
    after: any,
    context?: { ip?: string; userAgent?: string },
    tx?: any
  ) {
    return this.log({
      userId,
      tenantId,
      action,
      resource,
      diff: { before, after },
      status: 'SUCCESS',
      ...context
    }, tx);
  }

  static async getLogsByTenant(tenantId: string, limit: number = 50) {
    try {
      const logs = await prisma.system().auditLog.findMany({
        where: { tenantId },
        orderBy: { timestamp: 'desc' },
        take: limit
      });
      
      return logs.map((log: any) => ({
        ...log,
        timestamp: Number(log.timestamp)
      }));
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
         logger.warn('Returning mock audit logs in preview due to Prisma DB error.');
         return [];
      }
      logger.error({ err, tenantId }, 'Failed to fetch audit logs from PostgreSQL');
      throw err;
    }
  }
}

