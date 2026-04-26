import { db } from '../../../core/db/prisma.js';
import { logger } from '../../../core/logger/index.js';

export class UpdatePerformanceMetricsUseCase {
  async execute() {
    logger.info('Starting staff performance metrics calculation job...');

    // Get all tenants
    const tenants = await (db.system() as any).tenant.findMany({
      where: { status: 'active' }
    });

    const now = new Date();
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    for (const tenant of tenants) {
      try {
        await db.forTenant(tenant.id).$transaction(async (tx: any) => {
          const staffs = await tx.staff.findMany({
            where: { status: 'active' }
          });

          for (const staff of staffs) {
            // Basic logic: Calculate score based on SOS and Disciplinary Actions
            const sosCount = await tx.incident.count({
              where: { staffId: staff.id, type: 'SOS', createdAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) } }
            });

            const disciplineCount = await tx.disciplinaryAction.count({
              where: { staffId: staff.id, occurredAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) } }
            });

            // Very simple trust score logic: Start at 100, -5 per discipline, +2 per SOS handled? 
            // Let's just do a basic formula for now.
            let trustScore = 95 - (disciplineCount * 10) + (sosCount * 1);
            if (trustScore > 100) trustScore = 100;
            if (trustScore < 0) trustScore = 0;

            await tx.staffPerformanceMetric.upsert({
              where: {
                tenantId_staffId_period: {
                  tenantId: tenant.id,
                  staffId: staff.id,
                  period: period
                }
              },
              update: {
                trustScore,
                sosCount,
                missedPoints: disciplineCount, // Simple mapping
                attendanceRate: 98.0 // Mock for now until attendance is real
              },
              create: {
                tenantId: tenant.id,
                staffId: staff.id,
                period,
                trustScore,
                sosCount,
                missedPoints: disciplineCount,
                attendanceRate: 98.0
              }
            });
          }
        });
      } catch (err) {
        logger.error({ err, tenantId: tenant.id }, 'Failed to update metrics for tenant');
      }
    }

    logger.info('Finished staff performance metrics calculation job');
  }
}
