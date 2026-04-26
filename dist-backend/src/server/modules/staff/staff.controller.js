import { logger } from '../../core/logger/index.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { ListStaffUseCase } from './application/list-staff.usecase.js';
import { CreateStaffUseCase } from './application/create-staff.usecase.js';
import { UpdateStaffUseCase } from './application/update-staff.usecase.js';
import { DeleteStaffUseCase } from './application/delete-staff.usecase.js';
export class StaffController {
    static async list(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new ListStaffUseCase();
            const staff = await useCase.execute(ctx, undefined);
            return res.json(staff);
        }
        catch (err) {
            logger.error({ err }, 'List staff error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async create(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new CreateStaffUseCase();
            try {
                const staff = await useCase.execute(ctx, req.body);
                return res.status(201).json(staff);
            }
            catch (txErr) {
                if (txErr.message === 'CONFLICT_USERNAME') {
                    return res.status(400).json({ error: 'Username already exists' });
                }
                throw txErr;
            }
        }
        catch (err) {
            logger.error({ err }, 'Create staff error');
            return res.status(400).json({ error: err.message });
        }
    }
    static async update(req, res) {
        try {
            const { id } = req.params;
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new UpdateStaffUseCase();
            await useCase.execute(ctx, { id: id, data: req.body });
            return res.json({ success: true });
        }
        catch (err) {
            logger.error({ err }, 'Update staff error');
            return res.status(400).json({ error: err.message });
        }
    }
    static async delete(req, res) {
        try {
            const { id } = req.params;
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new DeleteStaffUseCase();
            await useCase.execute(ctx, id);
            return res.json({ success: true });
        }
        catch (err) {
            logger.error({ err }, 'Delete staff error');
            return res.status(500).json({ error: err.message });
        }
    }
}
