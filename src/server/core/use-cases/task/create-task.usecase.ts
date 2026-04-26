import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext } from '../../architecture/types.js';
import { prisma } from '../../db/prisma.js';

interface CreateTaskRequest {
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  dueDate?: string;
  assigneeId?: string;
}

export class CreateTaskUseCase extends BaseUseCase<CreateTaskRequest, any> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (!context.tenantId) throw new Error('UNAUTHORIZED');
  }

  protected async internalExecute(context: SecurityContext, request: CreateTaskRequest): Promise<any> {
    const { tenantId, userId: staffId } = context;
    const { title, description, status, priority, dueDate, assigneeId } = request;

    if (!title) {
      throw new Error('Title is required');
    }

    const task = await prisma.task.create({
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

    if (assigneeId) {
      const { NotificationService } = await import('../../../modules/notification/notification.service.js');
      await NotificationService.send({
        tenantId,
        userId: assigneeId,
        title: 'Công việc mới được giao',
        message: `Bạn được giao công việc: ${title}`,
        type: 'TASK_ASSIGNED',
        metadata: { taskId: task.id }
      });
    }

    return task;
  }
}
