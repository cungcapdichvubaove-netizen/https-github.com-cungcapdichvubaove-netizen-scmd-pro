import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext } from '../../architecture/types.js';
import { prisma } from '../../db/prisma.js';

interface ListTasksRequest {
  status?: string;
  assigneeId?: string;
}

export class ListTasksUseCase extends BaseUseCase<ListTasksRequest, any[]> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (!context.tenantId) throw new Error('UNAUTHORIZED');
  }

  protected async internalExecute(context: SecurityContext, request: ListTasksRequest): Promise<any[]> {
    const { tenantId, userId: staffId, role } = context;
    const { status, assigneeId } = request;

    let query: any = { tenantId };
    
    if (status) query.status = status;
    if (assigneeId) query.assigneeId = assigneeId;
    if (role === 'guard' && !assigneeId) { 
       query.assigneeId = staffId;
    }

    return await prisma.task.findMany({
      where: query,
      orderBy: { createdAt: 'desc' }
    });
  }
}
