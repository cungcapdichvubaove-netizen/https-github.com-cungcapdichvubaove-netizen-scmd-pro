import { Request, Response } from 'express';
import { RequestContextResolver } from '../../core/context/index.js';
import { logger } from '../../core/logger/index.js';
import { CreateAuditUseCase } from './application/create-audit.usecase.js';
import { db } from '../../core/db/prisma.js';

export class AuditController {
  static async create(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new CreateAuditUseCase();
      const audit = await useCase.execute(ctx, req.body);
      return res.status(201).json(audit);
    } catch (err: any) {
      logger.error({ err }, 'Create audit error');
      return res.status(400).json({ error: err.message });
    }
  }

  static async list(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { siteId, from, to } = req.query;

      const audits = await db.forTenant(ctx.tenantId).audit.findMany({
        where: {
          ...(siteId ? { siteId: String(siteId) } : {}),
          ...(from || to ? {
            createdAt: {
              ...(from ? { gte: new Date(String(from)) } : {}),
              ...(to ? { lte: new Date(String(to)) } : {})
            }
          } : {})
        },
        orderBy: { createdAt: 'desc' },
        take: 100
      });
      return res.json(audits);
    } catch (err: any) {
      logger.error({ err }, 'List audits error');
      return res.status(500).json({ error: err.message });
    }
  }
}
