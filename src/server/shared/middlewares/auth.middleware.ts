import { Request, Response, NextFunction } from 'express';
import { AuthProviderFactory } from '../../core/auth/auth.provider.factory.js';
import { UserRole } from '../../core/architecture/types.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { logger } from '../../core/logger/index.js';

export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    username: string;
    role: string;
    tenantId: string;
  };
  tenantId: string;
  clientContext: {
    ip: string;
    userAgent: string;
  };
}

export const requireAuth = async (req: any, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.ip || 'unknown';
  const userAgent = req.headers['user-agent'] || 'unknown';
  
  req.clientContext = { ip: clientIp, userAgent };

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Authentication token is required' });
  }

  const token = authHeader.split(' ')[1];
  
  try {
    const authProvider = AuthProviderFactory.getProvider();
    const decoded = await authProvider.verifyToken(token) as any;

    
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

      // Check tenant status
      if (decoded.tenantId && decoded.tenantId !== 'SYSTEM' && decoded.tenantId !== 'PLATFORM') {
        const { db } = await import('../../core/db/prisma.js');
        const { cache } = await import('../../core/cache/index.js');
        const cacheKey = `tenant:status:${decoded.tenantId}`;
        let status = await cache.get<string>(cacheKey);
        
        if (!status) {
          const tenant = await db.system().tenant.findUnique({
            where: { id: decoded.tenantId },
            select: { status: true }
          });
          status = tenant?.status || 'inactive';
          await cache.set(cacheKey, status, 60); // 60 giây cache
        }
        
        if (status !== 'active') {
          return res.status(403).json({ error: 'Tenant is suspended or inactive' });
        }
      }

      // --- SaaS Security Core: Tenant Cross-Access Guard ---
      // FIX 4.3: Strict Subdomain Verification
      // SEC-06 Fix: Always verify tenantId from token against context, ensuring isolation even if subdomain is missing
      if (decoded.role !== UserRole.SUPER_ADMIN) {
        const targetTenantId = req.subdomain || req.headers['x-tenant-id'];
        
        if (targetTenantId && targetTenantId !== decoded.tenantId && decoded.tenantId !== 'SYSTEM') {
          logger.warn({ 
            userId: decoded.id, 
            tokenTenant: decoded.tenantId, 
            requestTenant: targetTenantId 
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
  } catch (err: any) {
    logger.error({ err }, 'Auth Middleware internal error');
    return res.status(500).json({ error: 'Internal Server Error during Authentication' });
  }
};

import { Permission, hasPermission } from '../../core/auth/permissions.js';

export const requirePermission = (permission: Permission) => {
  return async (req: any, res: Response, next: NextFunction) => {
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

export const requireRole = (roles: (UserRole | string)[]) => {
  return async (req: any, res: Response, next: NextFunction) => {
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
