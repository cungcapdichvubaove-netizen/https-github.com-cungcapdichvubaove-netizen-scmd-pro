import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext, LocationDTO, UserRole } from '../../architecture/types.js';
import { PatrolRepository } from '../../../modules/patrol/repositories/patrol.repository.js';
import { logger } from '../../logger/index.js';

interface CompletePatrolRequest {
  checkpointId: string;
  location?: LocationDTO;
  startTime: string;
  endTime: string;
  checkItemsData?: any[];
  anomaly?: any;
  deviceId?: string;
  _signature?: string;
  _timestamp?: string;
}

export class CompletePatrolUseCase extends BaseUseCase<CompletePatrolRequest, any> {
  protected async authorize(context: SecurityContext): Promise<void> {
    const allowedRoles = [UserRole.GUARD, UserRole.SUPERVISOR, UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN];
    if (!allowedRoles.includes(context.role as UserRole)) {
      throw new Error('UNAUTHORIZED_ACTION');
    }
  }

  protected async internalExecute(context: SecurityContext, data: CompletePatrolRequest): Promise<any> {
    try {
      // 1. Verify location if coords provided
      let isLocationValid = true;
      if (data.location) {
        isLocationValid = await PatrolRepository.verifyGuardLocation(
          context.tenantId, 
          data.checkpointId, 
          data.location.lat, 
          data.location.lon
        );
        if (!isLocationValid) {
          logger.warn({ context, checkpointId: data.checkpointId }, 'FRAUD_DETECTED: Guard completed patrol while too far from checkpoint');
        }
      }

      // 2. Save log to PG
      const log = await PatrolRepository.createLog(
        context, 
        data.checkpointId, 
        {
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
        }
      );

      return { success: true, logId: log.id };
    } catch (err: any) {
      logger.error({ err, staffId: context.userId }, 'Complete patrol failed');
      throw err;
    }
  }
}
