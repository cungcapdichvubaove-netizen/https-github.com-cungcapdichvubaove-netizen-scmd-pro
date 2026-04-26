import { BaseUseCase } from '../../architecture/usecase.js';
import { SecurityContext, UserRole } from '../../architecture/types.js';
import { PatrolRepository } from '../../../modules/patrol/repositories/patrol.repository.js';

interface ScanQRRequest {
  checkpointId: string;
  staffId: string;
  location: { lat: number; lon: number };
  _signature?: string;
  _timestamp?: number;
}

export class ScanQRUseCase extends BaseUseCase<ScanQRRequest, any> {
  constructor() {
    super();
  }

  protected async authorize(context: SecurityContext, _request: ScanQRRequest): Promise<void> {
    const allowedRoles: string[] = [
      UserRole.GUARD, 
      UserRole.SUPERVISOR, 
      UserRole.TENANT_ADMIN, 
      UserRole.SUPER_ADMIN
    ];
    
    if (!allowedRoles.includes(context.role)) {
      throw new Error('UNAUTHORIZED_ACTION');
    }
  }

  protected async internalExecute(context: SecurityContext, request: ScanQRRequest): Promise<any> {
    const { checkpointId, location, staffId: _staffId, _signature, _timestamp } = request;
    const { tenantId } = context;

    // 1. Get checkpoint via PostgreSQL repository
    const checkpoint = await PatrolRepository.getCheckpointById(tenantId, checkpointId) as any;
    if (!checkpoint) throw new Error('NOT_FOUND');

    // 2. Domain rules: Cannot scan if not active
    if (checkpoint.status !== 'active') {
      throw new Error(`StateConflict: Checkpoint '${checkpointId}' is ${checkpoint.status}, scans are forbidden.`);
    }

    // 3. Proximity check using PostgreSQL PostGIS (Server-authoritative)
    const isProximityValid = await PatrolRepository.verifyGuardLocation(
      tenantId,
      checkpointId,
      location.lat,
      location.lon
    );

    if (!isProximityValid) {
      throw new Error('LOCATION_FRAUD_DETECTED: Guard too far from checkpoint');
    }

    // 4. Create log in PostgreSQL
    const log = await PatrolRepository.createLog(
      context,
      checkpointId,
      {
        location,
        status: 'scanned',
        offlineSignature: _signature,
        offlineTimestamp: _timestamp,
        syncTime: new Date().toISOString()
      }
    );
    
    return { success: true, log };
  }
}
