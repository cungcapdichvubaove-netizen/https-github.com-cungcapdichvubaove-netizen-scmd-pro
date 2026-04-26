import { BaseUseCase } from '../../architecture/usecase.js';
import { prisma } from '../../db/prisma.js';
export class DeleteTaskUseCase extends BaseUseCase {
    async authorize(context) {
        if (!context.tenantId)
            throw new Error('UNAUTHORIZED');
    }
    async internalExecute(context, id) {
        const { tenantId } = context;
        const existingTask = await prisma.task.findFirst({
            where: { id, tenantId }
        });
        if (!existingTask) {
            throw new Error('Task not found');
        }
        await prisma.task.delete({
            where: { id }
        });
    }
}
