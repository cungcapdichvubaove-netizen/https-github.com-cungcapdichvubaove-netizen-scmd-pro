import { BaseUseCase } from '../../architecture/usecase.js';
import { prisma } from '../../db/prisma.js';
export class CreateTaskUseCase extends BaseUseCase {
    async authorize(context) {
        if (!context.tenantId)
            throw new Error('UNAUTHORIZED');
    }
    async internalExecute(context, request) {
        const { tenantId, userId: staffId } = context;
        const { title, description, status, priority, dueDate, assigneeId } = request;
        if (!title) {
            throw new Error('Title is required');
        }
        return await prisma.task.create({
            data: {
                tenantId,
                title,
                description,
                status: status || 'PENDING',
                priority: priority || 'MEDIUM',
                dueDate: dueDate ? new Date(dueDate) : null,
                assigneeId: assigneeId || null,
                createdBy: staffId
            }
        });
    }
}
