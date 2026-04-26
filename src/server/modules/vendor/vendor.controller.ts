import { Request, Response } from 'express';
import { logger } from '../../core/logger/index.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { ListVendorsUseCase } from './application/list-vendors.usecase.js';
import { CreateVendorUseCase } from './application/create-vendor.usecase.js';
import { ListContractsUseCase } from './application/list-contracts.usecase.js';
import { CreateContractUseCase } from './application/create-contract.usecase.js';
import { ListComplianceScoresUseCase } from './application/list-compliance.usecase.js';
import { GetVendorEvaluationUseCase } from './application/get-vendor-evaluation.usecase.js';

export class VendorController {
  static async getVendorEvaluation(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new GetVendorEvaluationUseCase();
      const evaluation = await useCase.execute(ctx, id as string);
      return res.json(evaluation);
    } catch (err: any) {
      logger.error({ err }, 'Get vendor evaluation error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async listVendors(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new ListVendorsUseCase();
      const vendors = await useCase.execute(ctx, undefined);
      return res.json(vendors);
    } catch (err: any) {
      logger.error({ err }, 'List vendors error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async createVendor(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new CreateVendorUseCase();
      const vendor = await useCase.execute(ctx, req.body);
      return res.status(201).json(vendor);
    } catch (err: any) {
      logger.error({ err }, 'Create vendor error');
      return res.status(400).json({ error: err.message });
    }
  }

  static async listContracts(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new ListContractsUseCase();
      const contracts = await useCase.execute(ctx, undefined);
      return res.json(contracts);
    } catch (err: any) {
      logger.error({ err }, 'List contracts error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async createContract(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new CreateContractUseCase();
      const contract = await useCase.execute(ctx, req.body);
      return res.status(201).json(contract);
    } catch (err: any) {
      logger.error({ err }, 'Create contract error');
      return res.status(400).json({ error: err.message });
    }
  }

  static async listComplianceScores(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const useCase = new ListComplianceScoresUseCase();
      const scores = await useCase.execute(ctx, undefined);
      return res.json(scores);
    } catch (err: any) {
      logger.error({ err }, 'List compliance scores error');
      return res.status(500).json({ error: err.message });
    }
  }
}
