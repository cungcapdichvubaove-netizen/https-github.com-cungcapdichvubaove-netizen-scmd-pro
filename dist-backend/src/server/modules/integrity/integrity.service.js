import { db } from '../../core/db/prisma.js';
import { adminDb as firestore } from '../../core/database/admin.js';
import { logger } from '../../core/logger/index.js';
import { AuditService } from '../../core/audit/audit.service.js';
export class IntegrityService {
    /**
     * Performs a daily cross-check between PostgreSQL and Firestore.
     * Focuses on the 'Staff' entity which is critical for Auth.
     */
    static async verifyStaffIntegrity() {
        logger.info('Starting Data Integrity Check: Staff');
        const discrepancies = [];
        try {
            // 1. Fetch all staff from PostgreSQL
            const pgStaff = await db.system().staff.findMany();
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
                        details: { username: staff.username }
                    });
                    continue;
                }
                // Basic field comparison
                if (fsData.username !== staff.username || fsData.role !== staff.role) {
                    discrepancies.push({
                        id: staff.id,
                        entity: 'Staff',
                        issue: 'DATA_MISMATCH',
                        details: {
                            pg: { username: staff.username, role: staff.role },
                            fs: { username: fsData.username, role: fsData.role }
                        }
                    });
                }
            }
            // 4. Compare Firestore -> PG (check for orphans in FS)
            for (const [id, data] of fsStaffMap.entries()) {
                const pgData = pgStaff.find((s) => s.id === id);
                if (!pgData) {
                    discrepancies.push({
                        id,
                        entity: 'Staff',
                        issue: 'ORPHAN_IN_FIRESTORE',
                        details: { username: data.username }
                    });
                }
            }
            // 5. Report & Audit
            if (discrepancies.length > 0) {
                logger.warn({ count: discrepancies.length, discrepancies }, 'Data integrity discrepancies found');
                await AuditService.log({
                    userId: 'system',
                    tenantId: 'system',
                    action: 'INTEGRITY_CHECK_FAILURE',
                    resource: 'system/integrity',
                    status: 'FAILURE',
                    payload: { count: discrepancies.length, firstIssue: discrepancies[0] }
                });
                // In a real system, you might send an email or Slack alert here.
            }
            else {
                logger.info('Data Integrity Check: Staff - CLEAN');
                await AuditService.log({
                    userId: 'system',
                    tenantId: 'system',
                    action: 'INTEGRITY_CHECK_SUCCESS',
                    resource: 'system/integrity',
                    status: 'SUCCESS'
                });
            }
            return discrepancies;
        }
        catch (err) {
            logger.error({ err }, 'Integrity check process failed');
            throw err;
        }
    }
}
