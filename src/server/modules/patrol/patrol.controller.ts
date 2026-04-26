import { Request, Response } from 'express';
import { logger } from '../../core/logger/index.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { QueueService } from '../../core/queue/index.js';
import { MediaService } from '../../core/media/media.service.js';
import { GetLogsQuery } from '../../core/use-cases/patrol/queries/get-logs.query.js';
import { GetCheckpointsUseCase } from '../../core/use-cases/patrol/get-checkpoints.usecase.js';
import { ScanQRUseCase } from '../../core/use-cases/patrol/scan-qr.usecase.js';
import { CreateCheckpointUseCase } from '../../core/use-cases/patrol/create-checkpoint.usecase.js';
import { UpdateCheckpointUseCase } from '../../core/use-cases/patrol/update-checkpoint.usecase.js';
import { DeleteCheckpointUseCase } from '../../core/use-cases/patrol/delete-checkpoint.usecase.js';
import { CompletePatrolUseCase } from '../../core/use-cases/patrol/complete-patrol.usecase.js';
import { PatrolService } from './patrol.service.js';

export class PatrolController {
  static async uploadPhoto(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      if (!req.file) {
        return res.status(400).json({ error: 'No photo uploaded' });
      }

      const { type = 'PATROL' } = req.body;
      
      const result = await MediaService.uploadImage(req.file.buffer, {
        tenantId: ctx.tenantId,
        guardId: ctx.userId,
        type
      });

      return res.json(result);
    } catch (err: any) {
      logger.error({ err }, 'Upload photo error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async getLogs(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { page, limit } = req.query;
      
      const query = new GetLogsQuery();
      const logs = await query.execute(ctx, {
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20
      });
      res.json(logs);
    } catch (err: any) {
      logger.error({ err }, 'Get logs error');
      res.status(err.message.includes('Unauthorized') ? 401 : 500).json({ error: err.message });
    }
  }

  static async scanQR(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { checkpointId, location, ...metadata } = req.body;
      
      // OPTIMIZATION: If this is an offline sync, push to queue to avoid DB bottleneck & support conflict resolution
      if (metadata._timestamp) {
        const jobId = await QueueService.addJob('OFFLINE_SYNC_SCAN', {
          context: ctx,
          request: {
            checkpointId,
            staffId: ctx.userId,
            location,
            _signature: metadata._signature,
            _timestamp: typeof metadata._timestamp === 'string' ? parseInt(metadata._timestamp, 10) : metadata._timestamp
          }
        }, `sync_scan_${ctx.userId}_${metadata._timestamp}`);
        
        return res.status(202).json({ success: true, queued: true, jobId: jobId.id });
      }

      const useCase = new ScanQRUseCase();
      const log = await useCase.execute(ctx, {
        checkpointId,
        staffId: ctx.userId,
        location,
        _signature: metadata._signature,
        _timestamp: typeof metadata._timestamp === 'string' ? parseInt(metadata._timestamp, 10) : metadata._timestamp
      });
      return res.json(log);
    } catch (err: any) {
      logger.error({ err }, 'Scan QR error');
      return res.status(err.message.includes('Unauthorized') ? 401 : 500).json({ error: err.message });
    }
  }

  static async complete(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const metadata = req.body;

      // OPTIMIZATION: Queue offline sync completions
      if (metadata._timestamp) {
        const jobId = await QueueService.addJob('OFFLINE_SYNC_COMPLETE', {
          context: ctx,
          data: req.body
        }, `sync_complete_${ctx.userId}_${metadata._timestamp}`);
        
        return res.status(202).json({ success: true, queued: true, jobId: jobId.id });
      }

      const useCase = new CompletePatrolUseCase();
      const result = await useCase.execute(ctx, req.body);
      return res.json(result);
    } catch (err: any) {
      logger.error({ err }, 'Complete patrol error');
      return res.status(err.message.includes('Unauthorized') ? 401 : 500).json({ error: err.message });
    }
  }

  static async getCheckpoints(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new GetCheckpointsUseCase();
      const checkpoints = await useCase.execute(ctx, undefined);
      res.json(checkpoints);
    } catch (err: any) {
      logger.error({ err }, 'Get checkpoints error');
      res.status(err.message.includes('Unauthorized') ? 401 : 500).json({ error: err.message });
    }
  }

  static async createCheckpoint(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new CreateCheckpointUseCase();
      const checkpoint = await useCase.execute(ctx, req.body);
      res.status(201).json(checkpoint);
    } catch (err: any) {
      logger.error({ err }, 'Create checkpoint error');
      res.status(err.message.includes('Unauthorized') ? 401 : 500).json({ error: err.message });
    }
  }

  static async updateCheckpoint(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const id = req.params.id as string;
      const useCase = new UpdateCheckpointUseCase();
      const checkpoint = await useCase.execute(ctx, { id, data: req.body });
      return res.json(checkpoint);
    } catch (err: any) {
      logger.error({ err }, 'Update checkpoint error');
      return res.status(err.message.includes('Unauthorized') ? 401 : 500).json({ error: err.message });
    }
  }

  static async deleteCheckpoint(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const id = req.params.id as string;
      const useCase = new DeleteCheckpointUseCase();
      await useCase.execute(ctx, id);
      return res.json({ success: true });
    } catch (err: any) {
      logger.error({ err }, 'Delete checkpoint error');
      return res.status(err.message.includes('Unauthorized') ? 401 : 500).json({ error: err.message });
    }
  }

  static async getRoutes(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const routes = await PatrolService.getRoutes(ctx);
      res.json(routes);
    } catch (err: any) {
      logger.error({ err }, 'Get routes error');
      res.status(500).json({ error: err.message });
    }
  }

  static async checkAttendance(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const record = await PatrolService.checkAttendance(ctx, req.body);
      res.status(201).json(record);
    } catch (err: any) {
      logger.error({ err }, 'Check attendance error');
      res.status(500).json({ error: err.message });
    }
  }

  static async getAttendance(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { page, limit } = req.query;
      const attendance = await PatrolService.getAttendance(
        ctx,
        page ? parseInt(page as string, 10) : 1,
        limit ? parseInt(limit as string, 10) : 50
      );
      res.json(attendance);
    } catch (err: any) {
      logger.error({ err }, 'Get attendance error');
      res.status(500).json({ error: err.message });
    }
  }
}
