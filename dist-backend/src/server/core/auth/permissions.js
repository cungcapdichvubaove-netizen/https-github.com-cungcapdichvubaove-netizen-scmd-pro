import { UserRole } from '../architecture/types.js';
export const ROLE_PERMISSIONS = {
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
export function hasPermission(role, permission) {
    const perms = ROLE_PERMISSIONS[role];
    if (!perms)
        return false;
    return perms.includes(permission);
}
