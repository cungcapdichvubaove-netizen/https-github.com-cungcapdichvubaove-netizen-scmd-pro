import { Request, Response } from 'express';
import { logger } from '../../core/logger/index.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { ListStaffUseCase } from './application/list-staff.usecase.js';
import { CreateStaffUseCase } from './application/create-staff.usecase.js';
import { UpdateStaffUseCase } from './application/update-staff.usecase.js';
import { DeleteStaffUseCase } from './application/delete-staff.usecase.js';
import { GetStaffPerformanceUseCase } from './application/get-staff-performance.usecase.js';
import { AddDisciplinaryActionUseCase } from './application/add-disciplinary-action.usecase.js';

export class StaffController {
  static async list(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const { page, limit } = req.query;
      
      const useCase = new ListStaffUseCase();
      const staff = await useCase.execute(ctx, { 
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20
      });
      return res.json(staff);
    } catch (err: any) {
      logger.error({ err }, 'List staff error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new CreateStaffUseCase();
      
      try {
        const staff = await useCase.execute(ctx, req.body);
        return res.status(201).json(staff);
      } catch (txErr: any) {
        if (txErr.message === 'CONFLICT_USERNAME') {
          return res.status(400).json({ error: 'Username already exists' });
        }
        throw txErr;
      }
    } catch (err: any) {
      logger.error({ err }, 'Create staff error');
      return res.status(400).json({ error: err.message });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new UpdateStaffUseCase();
      
      await useCase.execute(ctx, { id: id as string, data: req.body });
      return res.json({ success: true });
    } catch (err: any) {
      logger.error({ err }, 'Update staff error');
      return res.status(400).json({ error: err.message });
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new DeleteStaffUseCase();
      
      await useCase.execute(ctx, id as string);
      return res.json({ success: true });
    } catch (err: any) {
      logger.error({ err }, 'Delete staff error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async getPerformance(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new GetStaffPerformanceUseCase();
      const performance = await useCase.execute(ctx, id as string);
      return res.json(performance);
    } catch (err: any) {
      logger.error({ err }, 'Get staff performance error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async addDisciplinary(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new AddDisciplinaryActionUseCase();
      const action = await useCase.execute(ctx, { ...req.body, staffId: id as string });
      return res.status(201).json(action);
    } catch (err: any) {
      logger.error({ err }, 'Add disciplinary action error');
      return res.status(400).json({ error: err.message });
    }
  }
}
