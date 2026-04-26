import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext } from '../../architecture/types.js';
import { prisma } from '../../db/prisma.js';

export class DeleteTaskUseCase extends BaseUseCase<string, void> {
  protected async authorize(context: SecurityContext): Promise<void> {
    if (!context.tenantId) throw new Error('UNAUTHORIZED');
  }

  protected async internalExecute(context: SecurityContext, id: string): Promise<void> {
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
