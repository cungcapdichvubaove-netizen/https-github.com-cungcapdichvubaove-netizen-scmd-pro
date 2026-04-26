import { BaseUseCase } from '../../architecture/usecase.js';
import { prisma } from '../../db/prisma.js';
export class UpdateTaskUseCase extends BaseUseCase {
    async authorize(context) {
        if (!context.tenantId)
            throw new Error('UNAUTHORIZED');
    }
    async internalExecute(context, request) {
        const { tenantId } = context;
        const { id, data } = request;
        const { title, description, status, priority, dueDate, assigneeId } = data;
        const existingTask = await prisma.task.findFirst({
            where: { id, tenantId }
        });
        if (!existingTask) {
            throw new Error('Task not found');
        }
        return await prisma.task.update({
            where: { id },
            data: {
                title: title ?? existingTask.title,
                description: description !== undefined ? description : existingTask.description,
                status: status ?? existingTask.status,
                priority: priority ?? existingTask.priority,
                dueDate: dueDate !== undefined ? (dueDate ? new Date(dueDate) : null) : existingTask.dueDate,
                assigneeId: assigneeId !== undefined ? (assigneeId || null) : existingTask.assigneeId
            }
        });
    }
}
