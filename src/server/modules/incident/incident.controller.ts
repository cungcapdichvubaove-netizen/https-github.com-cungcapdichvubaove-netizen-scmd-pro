import { Request, Response } from 'express';
import { RequestContextResolver } from '../../core/context/index.js';
import { logger } from '../../core/logger/index.js';
import { db as pgDb } from '../../core/db/prisma.js';

export class IncidentController {
  static async list(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { status, type, page, limit } = req.query;

      const p = page ? parseInt(page as string, 10) : 1;
      const l = limit ? parseInt(limit as string, 10) : 50;
      const skip = (p - 1) * l;

      const incidents = await pgDb.forTenant(ctx.tenantId).incident.findMany({
        where: {
          ...(status ? { status: String(status) } : {}),
          ...(type ? { type: String(type) } : {})
        },
        orderBy: { createdAt: 'desc' },
        include: {
          reporter: {
            select: { fullName: true, role: true }
          },
          assignee: {
            select: { fullName: true, role: true }
          }
        },
        skip,
        take: l
      });
      return res.json(incidents);
    } catch (err: any) {
      logger.error({ err }, 'Failed to list incidents');
      return res.status(500).json({ error: err.message });
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      const ctx = RequestContextResolver.resolve(req);
      const incident = await pgDb.forTenant(ctx.tenantId).incident.findUnique({
        where: { id },
        include: {
          reporter: { select: { fullName: true, username: true } },
          assignee: { select: { fullName: true, username: true } }
        }
      });
      if (!incident) return res.status(404).json({ error: 'Không tìm thấy sự cố' });
      return res.json(incident);
    } catch (err: any) {
      logger.error({ err }, 'Failed to get incident');
      return res.status(500).json({ error: err.message });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { CreateIncidentUseCase } = await import('./application/create-incident.usecase.js');
      
      const useCase = new CreateIncidentUseCase();
      const incident = await useCase.execute(ctx, req.body);

      return res.json(incident);
    } catch (err: any) {
      logger.error({ err }, 'Failed to create incident');
      return res.status(500).json({ error: err.message });
    }
  }

  static async assign(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      const { staffId } = req.body;
      const ctx = RequestContextResolver.resolve(req);

      // Verify staff exists in this tenant
      const staff = await pgDb.forTenant(ctx.tenantId).staff.findUnique({ where: { id: staffId } });
      if (!staff) return res.status(400).json({ error: 'Staff không tồn tại trong thiết lập của doanh nghiệp (Tenant) này' });

      const incident = await pgDb.forTenant(ctx.tenantId).incident.update({
        where: { id },
        data: {
          assignedToId: staffId,
          status: 'investigating',
          investigatingAt: new Date()
        }
      });

      return res.json(incident);
    } catch (err: any) {
      logger.error({ err }, 'Failed to assign incident');
      return res.status(500).json({ error: err.message });
    }
  }

  static async updateStatus(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      const { status, resolutionNotes, resolutionImages } = req.body;
      const ctx = RequestContextResolver.resolve(req);

      const existingIncident = await pgDb.forTenant(ctx.tenantId).incident.findUnique({
        where: { id }
      });

      if (!existingIncident) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      const INCIDENT_TRANSITIONS: Record<string, string[]> = {
        'open':         ['investigating', 'cancelled'],
        'investigating': ['resolved', 'escalated'],
        'escalated':    ['investigating', 'resolved'],
        'resolved':     ['closed', 'reopened'],
        'closed':       [],
        'cancelled':    []
      };

      const fromStatus = existingIncident.status || 'open';
      if (!INCIDENT_TRANSITIONS[fromStatus]?.includes(status)) {
        return res.status(400).json({ 
          error: `INVALID_STATE_TRANSITION`, 
          message: `Cannot transition incident from ${fromStatus} to ${status}` 
        });
      }

      const updateData: any = { status };
      if (status === 'investigating') updateData.investigatingAt = new Date();
      if (status === 'resolved') {
        updateData.resolvedAt = new Date();
        updateData.resolutionNotes = resolutionNotes;
        updateData.resolutionImages = resolutionImages || [];
      }
      if (status === 'closed') updateData.closedAt = new Date();

      const incident = await pgDb.forTenant(ctx.tenantId).incident.update({
        where: { id },
        data: updateData
      });

      return res.json(incident);
    } catch (err: any) {
      logger.error({ err }, 'Failed to update incident status');
      return res.status(500).json({ error: err.message });
    }
  }

  static async exportPdf(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      const ctx = RequestContextResolver.resolve(req);
      const { ExportIncidentPdfUseCase } = await import('./application/export-incident-pdf.usecase.js');
      const useCase = new ExportIncidentPdfUseCase();
      const result = await useCase.execute(ctx, id);
      return res.json(result);
    } catch (err: any) {
      logger.error({ err }, 'Failed to export incident PDF');
      return res.status(500).json({ error: err.message });
    }
  }

  static async submitAnomalyFeedback(req: Request, res: Response) {
    try {
      const { alertId } = req.params;
      const { verdict, notes } = req.body;
      const ctx = RequestContextResolver.resolve(req);
      const { db: pgDb } = await import('../../core/db/prisma.js');

      const feedback = await pgDb.forTenant(ctx.tenantId).feedback.create({
        data: {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          title: `Anomaly Feedback: ${alertId}`,
          description: `${verdict} - ${notes || ''}`,
          type: 'AI_FEEDBACK',
          status: 'CLOSED',
          severity: verdict === 'TRUE_POSITIVE' ? 'HIGH' : 'LOW'
        }
      });

      res.status(200).json({ success: true, feedback });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }
}

