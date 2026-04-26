import { UserRole } from '../architecture/types.js';

export type Permission = 
  | 'staff:read' 
  | 'staff:write' 
  | 'checkpoint:read' 
  | 'checkpoint:write' 
  | 'log:read' 
  | 'log:write' 
  | 'report:generate' 
  | 'tenant:manage' 
  | 'system:manage'
  | 'task:read'
  | 'task:write'
  | 'vendor:read'
  | 'vendor:write';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.SUPER_ADMIN]: [
    'staff:read', 'staff:write', 
    'checkpoint:read', 'checkpoint:write', 
    'log:read', 'log:write', 
    'report:generate', 
    'tenant:manage', 
    'system:manage',
    'task:read', 'task:write',
    'vendor:read', 'vendor:write'
  ],
  [UserRole.TENANT_ADMIN]: [
    'staff:read', 'staff:write', 
    'checkpoint:read', 'checkpoint:write', 
    'log:read', 
    'report:generate',
    'task:read', 'task:write',
    'vendor:read', 'vendor:write'
  ],
  [UserRole.SUPERVISOR]: [
    'staff:read', 
    'checkpoint:read', 
    'log:read', 
    'report:generate',
    'task:read', 'task:write'
  ],
  [UserRole.TECHNICIAN]: [
    'checkpoint:read', 'checkpoint:write',
    'log:read',
    'task:read'
  ],
  [UserRole.GUARD]: [
    'checkpoint:read',
    'log:write',
    'log:read', // Limited by ownership in repository
    'task:read'
  ]
};

export function hasPermission(role: UserRole | string, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as UserRole];
  if (!perms) return false;
  return perms.includes(permission);
}
