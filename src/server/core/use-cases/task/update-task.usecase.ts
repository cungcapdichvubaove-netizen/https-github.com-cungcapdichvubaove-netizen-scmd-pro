import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext } from '../../architecture/types.js';
import { prisma } from '../../db/prisma.js';

interface UpdateTaskRequest {
  id: string;
  data: {
    title?: string;
    description?: string;
    status?: string;
    priority?: string;
    dueDate?: string;
    assigneeId?: string;
  }
}

export class UpdateTaskUseCase extends BaseUseCase<UpdateTaskRequest, any> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (!context.tenantId) throw new Error('UNAUTHORIZED');
  }

  protected async internalExecute(context: SecurityContext, request: UpdateTaskRequest): Promise<any> {
    const { tenantId } = context;
    const { id, data } = request;
    const { title, description, status, priority, dueDate, assigneeId } = data;

    const existingTask = await prisma.task.findFirst({
      where: { id, tenantId }
    });

    if (!existingTask) {
      throw new Error('Task not found');
    }

    const updatedTask = await prisma.task.update({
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

    // Notify on reassignment
    if (assigneeId && assigneeId !== existingTask.assigneeId) {
      const { NotificationService } = await import('../../../modules/notification/notification.service.js');
      await NotificationService.send({
        tenantId,
        userId: assigneeId,
        title: 'Công việc mới được giao',
        message: `Bạn được giao công việc: ${updatedTask.title}`,
        type: 'TASK_ASSIGNED',
        metadata: { taskId: updatedTask.id }
      });
    }

    // Notify admin on completion
    if (status === 'COMPLETED' && existingTask.status !== 'COMPLETED') {
      const { NotificationService } = await import('../../../modules/notification/notification.service.js');
      await NotificationService.send({
        tenantId,
        title: 'Công việc đã hoàn thành',
        message: `Công việc "${updatedTask.title}" đã được hoàn thành`,
        type: 'TASK_COMPLETED',
        metadata: { taskId: updatedTask.id, completedBy: context.userId }
      });
    }

    return updatedTask;
  }
}
