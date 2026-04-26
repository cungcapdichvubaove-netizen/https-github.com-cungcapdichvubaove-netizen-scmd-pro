import { SecurityContext } from '../../../core/architecture/types.js';
import { db } from '../../../core/db/prisma.js';
import { QueueService } from '../../../core/queue/index.js';

export class ExportIncidentPdfUseCase {
  async execute(ctx: SecurityContext, incidentId: string) {
    const incident = await db.forTenant(ctx.tenantId).incident.findUnique({
      where: { id: incidentId },
      include: {
        reporter: { select: { fullName: true } },
        assignee: { select: { fullName: true } }
      }
    });

    if (!incident) throw new Error('INCIDENT_NOT_FOUND');

    // We use Puppeteer to generate PDF from a specialized print-version URL
    // Or we use bullmq to handle it asynchronously
    const job = await QueueService.addJob('GENERATE_PDF', {
      type: 'GENERATE_PDF',
      url: `${process.env.APP_URL || 'http://localhost:3000'}/print/incident/${incidentId}?token=${ctx.tenantId}`,
      options: {
        format: 'A4',
        margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' }
      }
    });

    return { jobId: job.id, status: 'GENERATING' };
  }
}
