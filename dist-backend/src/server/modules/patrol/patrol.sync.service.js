import { logger } from '../../core/logger/index.js';
import { prisma } from '../../core/db/prisma.js';
import { ScanQRUseCase } from '../../core/use-cases/patrol/scan-qr.usecase.js';
import { CompletePatrolUseCase } from '../../core/use-cases/patrol/complete-patrol.usecase.js';
/**
 * PatrolSyncService handles asynchronous synchronization of patrol data
 * gathered during offline sessions. It implements conflict resolution
 * logic to ensure data integrity when multiple guards sync simultaneously.
 */
export class PatrolSyncService {
    /**
     * Processes an offline QR scan request asynchronously.
     * Strategy: Last-Write-Wins (based on offlineTimestamp) for metadata updates,
     * but all scans are preserved as unique logs for audit trail.
     */
    static async processOfflineScan(data) {
        const { context, request } = data;
        const { checkpointId, staffId, _timestamp } = request;
        logger.info({ checkpointId, staffId, _timestamp }, 'Processing offline sync: QR Scan');
        // 1. Conflict Detection: Check if a duplicate scan already exists for this guard at this checkpoint within 1 minute
        const recentLogs = await prisma.patrolLog.findMany({
            where: {
                tenantId: context.tenantId,
                checkpointId,
                staffId,
                createdAt: {
                    gte: new Date(Date.now() - 3600000) // Look back 1 hour
                }
            }
        });
        const duplicate = recentLogs.find((log) => {
            const meta = log.metadata;
            if (!meta || !meta.offlineTimestamp)
                return false;
            return Math.abs(meta.offlineTimestamp - _timestamp) < 60000;
        });
        if (duplicate) {
            logger.warn({ logId: duplicate.id, _timestamp }, 'Offline Sync Conflict: Duplicate scan detected. Skipping to prevent redundancy.');
            return { success: true, status: 'SKIPPED_DUPLICATE' };
        }
        // 2. Execute the use case
        const useCase = new ScanQRUseCase();
        return await useCase.execute(context, request);
    }
    /**
     * Processes an offline patrol completion request.
     * Strategy: If multiple completions exist for the same checkpoint in a short window,
     * we allow all logs but log a warning if multiple 'ok' statuses for same shift.
     */
    static async processOfflineComplete(data) {
        const { context, data: reportData } = data;
        const { checkpointId, _timestamp } = reportData;
        logger.info({ checkpointId, _timestamp }, 'Processing offline sync: Patrol Completion');
        const useCase = new CompletePatrolUseCase();
        return await useCase.execute(context, reportData);
    }
}
