import { Request, Response } from 'express';
import { QueueService } from '../../core/queue/index.js';
import { logger } from '../../core/logger/index.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { db } from '../../core/db/prisma.js';
import { GeminiService } from '../../core/ai/gemini.service.js';

const ALLOWED_REPORT_DOMAINS = [
  'app.scmdpro.com',
  'staging.scmdpro.com',
  'ais-dev-dpmioxlmu4sjnphglspohn-738607616175.asia-east1.run.app'
];

function validateReportUrl(url: string, _tenantId: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Invalid URL format');
  }

  // Allow only HTTPS
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS URLs allowed');
  }

  // Whitelist hostname check
  const isAllowed = ALLOWED_REPORT_DOMAINS.some(domain =>
    parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`)
  );
  if (!isAllowed) {
    throw new Error(`Domain '${parsed.hostname}' not permitted for reports`);
  }

  // Block private IP ranges (SSRF protection)
  const privatePatterns = [/^10\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^127\./, /^169\.254\./];
  if (privatePatterns.some(p => p.test(parsed.hostname))) {
    throw new Error('Private/internal URLs not allowed');
  }
}

export class ReportController {
  static async generatePDF(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { url, options } = req.body;
      
      validateReportUrl(url, ctx.tenantId);
      
      // ENTERPRISE GUARANTEES: Explicit Idempotency via QueueService
      const job = await QueueService.addJob('generate-pdf', {
        type: 'GENERATE_PDF',
        url,
        options,
        tenantId: ctx.tenantId,
        userId: ctx.userId
      });

      return res.json({ jobId: job.id, status: 'queued' });
    } catch (err: any) {
      logger.error({ err }, 'Generate PDF error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async getJobStatus(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { id } = req.params;
      
      // Use QueueService to check both main queue and DLQ
      const job = await QueueService.getJobStatus(id as string);
      
      if (!job) {
        return res.status(404).json({ error: 'Job not found' });
      }

      // Bug-V2-04: Tenant isolation for job status
      if (job.data?.tenantId !== ctx.tenantId) {
        return res.status(403).json({ error: 'Forbidden: Access to this job is denied' });
      }

      const state = await job.getState();
      return res.json({ id: job.id, state, result: job.returnvalue });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async getSmartMonthlyInsights(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { month } = req.query; // YYYY-MM
      
      if (!month || typeof month !== 'string') {
        return res.status(400).json({ error: 'Month parameter (YYYY-MM) is required' });
      }

      const [year, monthVal] = month.split('-').map(Number);
      if (!year || !monthVal) {
        return res.status(400).json({ error: 'Invalid month format (YYYY-MM)' });
      }

      const startDate = new Date(year, monthVal - 1, 1);
      const endDate = new Date(year, monthVal, 0, 23, 59, 59);

      const tenantDb = db.forTenant(ctx.tenantId);

      // Fetch all relevant data for the tenant and month
      const [attendanceLogs, patrolLogs, incidents, staffCount] = await Promise.all([
        tenantDb.attendanceRecord.findMany({
          where: { createdAt: { gte: startDate, lte: endDate } },
          select: { type: true, isValid: true, createdAt: true, staffId: true },
          take: 5000 // Protection against memory spike (PERF-02)
        }),
        tenantDb.patrolLog.findMany({
          where: { createdAt: { gte: startDate, lte: endDate } },
          select: { checkpointId: true, staffId: true, createdAt: true },
          take: 5000
        }),
        tenantDb.incident.findMany({
          where: { createdAt: { gte: startDate, lte: endDate } },
          select: { type: true, severity: true, createdAt: true },
          take: 1000
        }),
        tenantDb.staff.count({
          where: { status: 'active' }
        })
      ]);

      const insights = await GeminiService.analyzeMonthlyStrategy({
        attendanceLogs,
        patrolLogs,
        incidents,
        staffCount,
        month: month as string
      });

      return res.json(insights);
    } catch (err: any) {
      logger.error({ err }, 'Get Smart Monthly Insights error');
      return res.status(500).json({ error: err.message });
    }
  }
}
