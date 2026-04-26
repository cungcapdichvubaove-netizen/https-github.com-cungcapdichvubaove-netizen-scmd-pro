import { logger } from '../../core/logger/index.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { ListTasksUseCase } from '../../core/use-cases/task/list-tasks.usecase.js';
import { CreateTaskUseCase } from '../../core/use-cases/task/create-task.usecase.js';
import { UpdateTaskUseCase } from '../../core/use-cases/task/update-task.usecase.js';
import { DeleteTaskUseCase } from '../../core/use-cases/task/delete-task.usecase.js';
export class TaskController {
    static async list(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new ListTasksUseCase();
            const { status, assigneeId } = req.query;
            const tasks = await useCase.execute(ctx, {
                status: status,
                assigneeId: assigneeId
            });
            return res.json(tasks);
        }
        catch (error) {
            logger.error({ error }, 'List tasks error');
            return res.status(error.message === 'UNAUTHORIZED' ? 401 : 500).json({ error: error.message });
        }
    }
    static async create(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const useCase = new CreateTaskUseCase();
            const task = await useCase.execute(ctx, req.body);
            return res.status(201).json(task);
        }
        catch (error) {
            logger.error({ error }, 'Create task error');
            return res.status(error.message === 'UNAUTHORIZED' ? 401 : 500).json({ error: error.message });
        }
    }
    static async update(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const id = req.params.id;
            const useCase = new UpdateTaskUseCase();
            const task = await useCase.execute(ctx, { id, data: req.body });
            return res.json(task);
        }
        catch (error) {
            logger.error({ error }, 'Update task error');
            return res.status(error.message === 'Task not found' ? 404 : (error.message === 'UNAUTHORIZED' ? 401 : 500)).json({ error: error.message });
        }
    }
    static async delete(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const id = req.params.id;
            const useCase = new DeleteTaskUseCase();
            await useCase.execute(ctx, id);
            return res.json({ success: true });
        }
        catch (error) {
            logger.error({ error }, 'Delete task error');
            return res.status(error.message === 'Task not found' ? 404 : (error.message === 'UNAUTHORIZED' ? 401 : 500)).json({ error: error.message });
        }
    }
}
