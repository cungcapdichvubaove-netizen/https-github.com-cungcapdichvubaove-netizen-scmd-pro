import { logger } from '../../core/logger/index.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { ListVendorsUseCase } from './application/list-vendors.usecase.js';
import { CreateVendorUseCase } from './application/create-vendor.usecase.js';
import { ListContractsUseCase } from './application/list-contracts.usecase.js';
import { CreateContractUseCase } from './application/create-contract.usecase.js';
import { ListComplianceScoresUseCase } from './application/list-compliance.usecase.js';
export class VendorController {
    static async listVendors(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new ListVendorsUseCase();
            const vendors = await useCase.execute(ctx, undefined);
            return res.json(vendors);
        }
        catch (err) {
            logger.error({ err }, 'List vendors error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async createVendor(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new CreateVendorUseCase();
            const vendor = await useCase.execute(ctx, req.body);
            return res.status(201).json(vendor);
        }
        catch (err) {
            logger.error({ err }, 'Create vendor error');
            return res.status(400).json({ error: err.message });
        }
    }
    static async listContracts(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new ListContractsUseCase();
            const contracts = await useCase.execute(ctx, undefined);
            return res.json(contracts);
        }
        catch (err) {
            logger.error({ err }, 'List contracts error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async createContract(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new CreateContractUseCase();
            const contract = await useCase.execute(ctx, req.body);
            return res.status(201).json(contract);
        }
        catch (err) {
            logger.error({ err }, 'Create contract error');
            return res.status(400).json({ error: err.message });
        }
    }
    static async listComplianceScores(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new ListComplianceScoresUseCase();
            const scores = await useCase.execute(ctx, undefined);
            return res.json(scores);
        }
        catch (err) {
            logger.error({ err }, 'List compliance scores error');
            return res.status(500).json({ error: err.message });
        }
    }
}
