import { AuthProviderFactory } from '../../core/auth/auth.provider.factory.js';
import { UserRole } from '../../core/architecture/types.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { logger } from '../../core/logger/index.js';
export const requireAuth = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    const clientIp = req.headers['x-forwarded-for'] || req.ip || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';
    req.clientContext = { ip: clientIp, userAgent };
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Authentication token is required' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const authProvider = AuthProviderFactory.getProvider();
        const decoded = await authProvider.verifyToken(token);
        if (!decoded || !decoded.id || !decoded.tenantId) {
            await AuditService.log({
                userId: 'anonymous',
                tenantId: 'system',
                action: 'ACCESS_DENIED',
                resource: req.originalUrl,
                ip: clientIp,
                userAgent,
                status: 'FAILURE',
                payload: { reason: 'Invalid or expired token' }
            });
            return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
        }
        // --- SaaS Security Core: Tenant Cross-Access Guard ---
        // FIX 4.3: Strict Subdomain Verification
        // Thay thế logic .includes() lỏng lẻo bằng so khớp tuyệt đối để ngăn chặn tấn công giả mạo tenant
        if (req.subdomain && decoded.role !== UserRole.SUPER_ADMIN) {
            if (req.subdomain !== decoded.tenantId && decoded.tenantId !== 'SYSTEM') {
                logger.warn({
                    userId: decoded.id,
                    tokenTenant: decoded.tenantId,
                    requestSubdomain: req.subdomain
                }, 'SECURITY ALERT: Tenant Mismatch (Cross-Tenant Access Attempt blocked)');
                return res.status(403).json({
                    error: 'Forbidden: You do not have access to this workspace.',
                    code: 'TENANT_MISMATCH'
                });
            }
        }
        req.user = decoded;
        req.tenantId = decoded.tenantId;
        return next();
    }
    catch (err) {
        logger.error({ err }, 'Auth Middleware internal error');
        return res.status(500).json({ error: 'Internal Server Error during Authentication' });
    }
};
import { hasPermission } from '../../core/auth/permissions.js';
export const requirePermission = (permission) => {
    return async (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        if (!hasPermission(req.user.role, permission)) {
            await AuditService.log({
                userId: req.user.id,
                tenantId: req.user.tenantId,
                action: 'INSUFFICIENT_PERMISSIONS',
                resource: req.originalUrl,
                ip: req.clientContext.ip,
                userAgent: req.clientContext.userAgent,
                payload: { requiredPermission: permission, userRole: req.user.role },
                status: 'FAILURE'
            });
            return res.status(403).json({ error: 'Forbidden: Insufficient permissions for this operation' });
        }
        return next();
    };
};
export const requireRole = (roles) => {
    return async (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        if (!roles.includes(req.user.role)) {
            await AuditService.log({
                userId: req.user.id,
                tenantId: req.user.tenantId,
                action: 'INSUFFICIENT_PERMISSIONS',
                resource: req.originalUrl,
                ip: req.clientContext.ip,
                userAgent: req.clientContext.userAgent,
                payload: { requiredRoles: roles, userRole: req.user.role },
                status: 'FAILURE'
            });
            return res.status(403).json({ error: 'Forbidden: Insufficient permissions for this operation' });
        }
        return next();
    };
};
