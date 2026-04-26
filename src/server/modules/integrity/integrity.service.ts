import { db } from '../../core/db/prisma.js';
import { adminDb as firestore } from '../../core/database/admin.js';
import { logger } from '../../core/logger/index.js';
import { AuditService } from '../../core/audit/audit.service.js';

export class IntegrityService {
  /**
   * Performs a cross-check between PostgreSQL and Firestore.
   * Focuses on the 'Staff' entity which is critical for Auth and Monitoring.
   */
  static async verifyStaffIntegrity(options: { autoFix?: boolean } = {}) {
    logger.info({ autoFix: options.autoFix }, 'Starting Data Integrity Check: Staff');
    const discrepancies: any[] = [];
    const fixed: string[] = [];

    try {
      // 1. Fetch staff from PostgreSQL
      const pgStaff = await db.system().staff.findMany({
        take: 5000, // Enterprise scale
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          tenantId: true,
          username: true,
          fullName: true,
          role: true,
          status: true,
          updatedAt: true
        }
      });
      
      // 2. Fetch all staff from Firestore
      const fsSnapshot = await firestore.collection('staff').get();
      const fsStaffMap = new Map();
      fsSnapshot.forEach(doc => {
        fsStaffMap.set(doc.id, doc.data());
      });

      // 3. Compare PG -> Firestore
      for (const staff of pgStaff) {
        const fsData = fsStaffMap.get(staff.id);
        
        if (!fsData) {
          discrepancies.push({
            id: staff.id,
            entity: 'Staff',
            issue: 'MISSING_IN_FIRESTORE',
            details: { username: staff.username, fullName: staff.fullName }
          });

          if (options.autoFix) {
            await firestore.collection('staff').doc(staff.id).set({
              id: staff.id,
              tenantId: staff.tenantId,
              fullName: staff.fullName,
              role: staff.role,
              status: staff.status,
              updatedAt: staff.updatedAt.toISOString()
            });
            fixed.push(staff.id);
          }
          continue;
        }

        // Field comparison
        const isMismatch = 
          fsData.fullName !== staff.fullName || 
          fsData.role !== staff.role || 
          fsData.status !== staff.status;

        if (isMismatch) {
          discrepancies.push({
            id: staff.id,
            entity: 'Staff',
            issue: 'DATA_MISMATCH',
            details: {
              pg: { fullName: staff.fullName, role: staff.role, status: staff.status },
              fs: { fullName: fsData.fullName, role: fsData.role, status: fsData.status }
            }
          });

          if (options.autoFix) {
            await firestore.collection('staff').doc(staff.id).update({
              fullName: staff.fullName,
              role: staff.role,
              status: staff.status,
              updatedAt: staff.updatedAt.toISOString()
            });
            fixed.push(staff.id);
          }
        }
      }

      // 4. Compare Firestore -> PG (check for orphans in FS)
      for (const [id, data] of fsStaffMap.entries()) {
        const pgData = pgStaff.find((s: any) => s.id === id);
        if (!pgData) {
          discrepancies.push({
            id,
            entity: 'Staff',
            issue: 'ORPHAN_IN_FIRESTORE',
            details: { username: data.username, fullName: data.fullName }
          });

          if (options.autoFix) {
            await firestore.collection('staff').doc(id).delete();
            fixed.push(id);
          }
        }
      }

      // 5. Summary & Logging
      const report = {
        scanCount: pgStaff.length,
        discrepancyCount: discrepancies.length,
        fixedCount: fixed.length,
        discrepancies: discrepancies.slice(0, 50), // Limit payload size in audit logs
        status: discrepancies.length === 0 ? 'CLEAN' : (options.autoFix ? 'HEALED' : 'DIRTY')
      };

      logger.info(report, 'Integrity Check Complete');

      await AuditService.log({
        userId: 'system',
        tenantId: 'system',
        action: 'INTEGRITY_CHECK',
        resource: 'system/integrity/staff',
        status: discrepancies.length === 0 ? 'SUCCESS' : 'WARNING',
        payload: { 
          stats: { scan: report.scanCount, diff: report.discrepancyCount, fixed: report.fixedCount },
          autoFix: options.autoFix
        }
      });

      return report;
    } catch (err: any) {
      logger.error({ err }, 'Integrity check process failed');
      throw err;
    }
  }
}

