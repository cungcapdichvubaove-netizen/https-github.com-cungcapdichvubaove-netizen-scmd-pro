export enum UserRole {
  GUARD = 'guard',
  SUPERVISOR = 'supervisor',
  TECHNICIAN = 'technician',
  TENANT_ADMIN = 'tenant-admin',
  SUPER_ADMIN = 'super-admin'
}

export type TenantId = string;
export type UserId = string;

export interface SecurityContext {
  userId: UserId;
  tenantId: TenantId;
  role: UserRole | string;
  clientContext?: {
    ip: string;
    userAgent: string;
  };
}

export interface DomainEvent {
  occurredAt: Date;
}

export interface OnboardTenantDTO {
  name: string;
  subdomain: string;
  plan: 'TRIAL' | 'BASIC' | 'PRO' | 'ENTERPRISE' | 'LITE';
  contactEmail: string;
  contactPhone: string;
  ownerName: string;
  status?: 'active' | 'suspended' | 'pending';
  max_employees?: number;
  admin_password?: string;
}

export interface CreateCheckpointDTO {
  name: string;
  latitude: number;
  longitude: number;
  qr_hash: string;
  check_items?: any[];
}

export interface ScanQRMetadata {
  _signature?: string;
  _timestamp?: number | string;
  [key: string]: any;
}

export interface LocationDTO {
  lat: number;
  lon: number;
}
