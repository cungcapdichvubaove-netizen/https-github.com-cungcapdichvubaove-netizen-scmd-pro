import { BaseUseCase } from '../../architecture/usecase.js';
import { prisma } from '../../db/prisma.js';
export class ListTasksUseCase extends BaseUseCase {
    async authorize(context) {
        if (!context.tenantId)
            throw new Error('UNAUTHORIZED');
    }
    async internalExecute(context, request) {
        const { tenantId, userId: staffId, role } = context;
        const { status, assigneeId } = request;
        let query = { tenantId };
        if (status)
            query.status = status;
        if (assigneeId)
            query.assigneeId = assigneeId;
        if (role === 'guard' && !assigneeId) {
            query.assigneeId = staffId;
        }
        return await prisma.task.findMany({
            where: query,
            orderBy: { createdAt: 'desc' }
        });
    }
}
