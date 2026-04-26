import { BaseUseCase } from '../../../core/architecture/usecase.js';
import { UserRole } from '../../../core/architecture/types.js';
import { PatrolRepository } from '../repositories/patrol.repository.js';
import { logger } from '../../../core/logger/index.js';
export class CompletePatrolUseCase extends BaseUseCase {
    async authorize(context) {
        const allowedRoles = [UserRole.GUARD, UserRole.SUPERVISOR, UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN];
        if (!allowedRoles.includes(context.role)) {
            throw new Error('UNAUTHORIZED_ACTION');
        }
    }
    async internalExecute(context, data) {
        try {
            // 1. Verify location if coords provided
            let isLocationValid = true;
            if (data.location) {
                isLocationValid = await PatrolRepository.verifyGuardLocation(context.tenantId, data.checkpointId, data.location.lat, data.location.lon);
                if (!isLocationValid) {
                    logger.warn({ context, checkpointId: data.checkpointId }, 'FRAUD_DETECTED: Guard completed patrol while too far from checkpoint');
                }
            }
            // 2. Save log to PG
            const log = await PatrolRepository.createLog(context, data.checkpointId, {
                startTime: data.startTime,
                endTime: data.endTime,
                checkItems: data.checkItemsData,
                anomaly: data.anomaly || (!isLocationValid ? 'LOCATION_MISMATCH_FRAUD' : null),
                status: !isLocationValid ? 'danger' : 'ok',
                location: data.location,
                deviceId: data.deviceId,
                offlineSignature: data._signature,
                offlineTimestamp: data._timestamp,
                syncTime: new Date().toISOString()
            });
            return { success: true, logId: log.id };
        }
        catch (err) {
            logger.error({ err, staffId: context.userId }, 'Complete patrol failed');
            throw err;
        }
    }
}
