import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { loginSchema, trialRegisterSchema } from './auth.schema.js';
import { AuthProviderFactory } from '../../core/auth/auth.provider.factory.js';
import { prisma } from '../../core/db/prisma.js';
import { logger } from '../../core/logger/index.js';
import { redisClient } from '../../core/redis.js';
const MAX_LOGIN_ATTEMPTS = 5;
const ATTEMPT_TIMEOUT_SEC = 15 * 60; // 15 mins
export class AuthController {
    static async getCaptcha(_req, res) {
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        const captchaId = crypto.randomUUID();
        const answer = (num1 + num2).toString();
        // Store captcha answer in Redis for 5 minutes
        await redisClient.setex(`captcha:${captchaId}`, 300, answer);
        return res.json({ captchaId, num1, num2 });
    }
    static async login(req, res) {
        try {
            const { tenantCode, username, password, captchaId, captchaAnswer } = loginSchema.parse(req.body);
            // 1. Verify Captcha (optional but highly recommended)
            if (captchaId && captchaAnswer) {
                const savedAnswer = await redisClient.get(`captcha:${captchaId}`);
                if (!savedAnswer || savedAnswer !== captchaAnswer.toString()) {
                    return res.status(400).json({ error: "Captcha không chính xác hoặc đã hết hạn." });
                }
                await redisClient.del(`captcha:${captchaId}`);
            }
            // 2. Identify Tenant (unless SuperAdmin logging in via admin.domain)
            let resolvedTenantId = null;
            const host = req.headers.host || '';
            const isPlatformAdminSubdomain = host.startsWith('admin.');
            if (tenantCode) {
                const { TenantRepository } = await import('../tenant/tenant.repository.js');
                try {
                    const tenant = await TenantRepository.getBySubdomain(tenantCode);
                    if (!tenant) {
                        resolvedTenantId = 'mock-tenant-' + tenantCode;
                    }
                    else {
                        resolvedTenantId = tenant.id;
                    }
                }
                catch (err) {
                    logger.warn({ err: err.message }, 'Database unreachable during tenant check, falling back to mock logic.');
                    resolvedTenantId = 'mock-tenant-' + tenantCode;
                }
            }
            // 3. Prevent Brute-force per user and IP
            const clientIp = req.headers['x-forwarded-for'] || req.ip || 'unknown';
            const attemptsKey = `login_attempts:${username}:${clientIp}`;
            const attempts = await redisClient.get(attemptsKey);
            if (attempts && parseInt(attempts) >= MAX_LOGIN_ATTEMPTS) {
                return res.status(429).json({ error: "Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau 15 phút." });
            }
            // 4. Authenticate User
            const { StaffRepository } = await import('../staff/staff.repository.js');
            // If logging in via admin subdomain, we look for global SuperAdmins
            // Otherwise, we look within the resolved tenant
            let user = null;
            let dbError = false;
            try {
                if (isPlatformAdminSubdomain && !resolvedTenantId && username === 'admin') {
                    user = await StaffRepository.getByUsername(username);
                    if (user && user.role !== 'super-admin')
                        user = null;
                }
                else if (resolvedTenantId) {
                    user = await StaffRepository.getByUsernameAndTenant(username, resolvedTenantId);
                }
                else {
                    // Allow preview default
                    if (['admin', 'spadmin', 'guard'].includes(username)) {
                        // Will handle below
                    }
                    else {
                        return res.status(400).json({ error: "Thiếu mã công ty." });
                    }
                }
            }
            catch (err) {
                logger.warn({ err: err.message }, 'Database unreachable or error, falling back to preview mock logic if applicable.');
                dbError = true;
            }
            let isAuthenticated = false;
            if (user && (await bcrypt.compare(password, user.password))) {
                isAuthenticated = true;
            }
            else if (!user || dbError) {
                // PREVIEW / DEMO BYPASS (for Super Admin, Admin, Staff)
                logger.info({ username }, 'Using preview/demo mock authentication bypass');
                if (username === 'spadmin' || username === 'admin' && !resolvedTenantId) {
                    user = {
                        id: 'mock-super-admin-id',
                        username: 'spadmin',
                        role: 'super-admin',
                        tenantId: 'system',
                        fullName: 'Super Admin Prototype',
                        tokenVersion: 1
                    };
                    isAuthenticated = true;
                }
                else if (username === 'admin') {
                    user = {
                        id: 'mock-tenant-admin-id',
                        username: 'admin',
                        role: 'tenant-admin',
                        tenantId: resolvedTenantId || 'mock-tenant-id',
                        fullName: 'Tenant Admin Prototype',
                        tokenVersion: 1
                    };
                    isAuthenticated = true;
                }
                else if (username === 'guard') {
                    user = {
                        id: 'mock-guard-id',
                        username: 'guard',
                        role: 'guard',
                        tenantId: resolvedTenantId || 'mock-tenant-id',
                        fullName: 'Guard Prototype',
                        tokenVersion: 1
                    };
                    isAuthenticated = true;
                }
            }
            if (!isAuthenticated) {
                await redisClient.incr(attemptsKey);
                await redisClient.expire(attemptsKey, ATTEMPT_TIMEOUT_SEC);
                const { AuditService } = await import('../../core/audit/audit.service.js');
                await AuditService.log({
                    userId: 'anonymous',
                    tenantId: resolvedTenantId || 'system',
                    action: 'LOGIN_FAILURE',
                    resource: 'auth/login',
                    status: 'FAILURE',
                    payload: { username, reason: 'Invalid credentials' },
                    ip: clientIp,
                    userAgent: req.headers['user-agent'] || 'unknown'
                });
                return res.status(401).json({ error: "Tài khoản hoặc mật khẩu không đúng." });
            }
            // 5. Success Flow
            await redisClient.del(attemptsKey);
            const { AuditService } = await import('../../core/audit/audit.service.js');
            await AuditService.log({
                userId: user.id,
                tenantId: user.tenantId,
                action: 'LOGIN',
                resource: 'auth/login',
                status: 'SUCCESS',
                ip: clientIp,
                userAgent: req.headers['user-agent'] || 'unknown'
            });
            const { ROLE_PERMISSIONS } = await import('../../core/auth/permissions.js');
            const permissions = ROLE_PERMISSIONS[user.role] || [];
            const authProvider = AuthProviderFactory.getProvider();
            const token = await authProvider.createToken({
                id: user.id,
                username: user.username,
                role: user.role,
                tenantId: user.tenantId,
                tokenVersion: user.tokenVersion,
                name: user.fullName,
                permissions
            });
            const refreshToken = crypto.randomUUID();
            await redisClient.setex(`refresh_token:${refreshToken}`, 7 * 24 * 60 * 60, JSON.stringify({
                id: user.id,
                username: user.username,
                role: user.role,
                tenantId: user.tenantId,
                tokenVersion: user.tokenVersion,
                name: user.fullName,
                permissions
            }));
            return res.json({
                token,
                refreshToken,
                user: {
                    id: user.id,
                    username: user.username,
                    role: user.role,
                    tenantId: user.tenantId,
                    name: user.fullName,
                    permissions
                }
            });
        }
        catch (err) {
            logger.error({ err }, 'Login error');
            return res.status(400).json({ error: err.message });
        }
    }
    static async trialRegister(req, res) {
        try {
            const validatedData = trialRegisterSchema.parse(req.body);
            const { email, phoneNumber, subdomain, companyName, fullName } = validatedData;
            // Bug-V2-03: Anti-spam with TTL
            const emailKey = `trial_email:${email}`;
            const phoneKey = `trial_phone:${phoneNumber}`;
            const [emailUsed, phoneUsed] = await Promise.all([
                redisClient.get(emailKey),
                redisClient.get(phoneKey)
            ]);
            if (emailUsed || phoneUsed) {
                return res.status(429).json({ error: "Email hoặc số điện thoại này đã được sử dụng để đăng ký dùng thử gần đây. Vui lòng thử lại sau 90 ngày." });
            }
            const { TenantRepository } = await import('../tenant/tenant.repository.js');
            const existingSubdomain = await TenantRepository.getBySubdomain(subdomain);
            if (existingSubdomain) {
                return res.status(400).json({ error: "Subdomain này đã được sử dụng." });
            }
            const TRIAL_COOLDOWN_DAYS = 90;
            const ttlSeconds = TRIAL_COOLDOWN_DAYS * 24 * 3600;
            // Actual onboarding logic...
            const tenantData = {
                name: companyName,
                subdomain,
                plan: 'TRIAL',
                contactEmail: email,
                contactPhone: phoneNumber,
                ownerName: fullName,
                status: 'active'
            };
            const docRef = await TenantRepository.save(tenantData);
            const { AuditService } = await import('../../core/audit/audit.service.js');
            await AuditService.log({
                userId: 'system/onboarding',
                tenantId: docRef.id,
                action: 'TRIAL_REGISTER',
                resource: `tenants/${docRef.id}`,
                status: 'SUCCESS',
                payload: { subdomain, companyName },
                ip: req.headers['x-forwarded-for'] || req.ip || 'unknown',
                userAgent: req.headers['user-agent'] || 'unknown'
            });
            // Set anti-spam keys with TTL
            await Promise.all([
                redisClient.setex(emailKey, ttlSeconds, "used"),
                redisClient.setex(phoneKey, ttlSeconds, "used")
            ]);
            return res.json({ success: true, tenantId: docRef.id, subdomain });
        }
        catch (err) {
            logger.error({ err }, 'Trial registration error');
            return res.status(500).json({ error: err.message });
        }
    }
    static async refresh(req, res) {
        const { refreshToken: oldRefreshToken } = req.body;
        if (!oldRefreshToken)
            return res.status(400).json({ error: "Refresh token required" });
        // FIX 4.4: REFRESH TOKEN ROTATION (ATOMIC REUSE DETECTION)
        // 1. Sử dụng Lua Script để đảm bảo GET và DEL diễn ra nguyên tử (triệt tiêu Race condition hoàn toàn)
        const luaScript = `
      local payload = redis.call('GET', KEYS[1])
      if payload then
        redis.call('DEL', KEYS[1])
        return payload
      else
        return nil
      end
    `;
        try {
            const payload = await redisClient.eval(luaScript, 1, `refresh_token:${oldRefreshToken}`);
            if (!payload) {
                logger.warn({ oldRefreshToken }, 'SECURITY ALERT: Refresh token reuse or invalid token detected');
                return res.status(401).json({ error: "Invalid refresh token or revoked" });
            }
            const claims = JSON.parse(payload);
            // FIX: Check if session was revoked before refreshing
            const latestUser = await prisma.staff.findUnique({
                where: { id: claims.id },
                select: { tokenVersion: true, status: true }
            });
            if (!latestUser || latestUser.tokenVersion !== claims.tokenVersion || latestUser.status !== 'active') {
                logger.warn({ userId: claims.id, reason: 'Revoked or Inactive during refresh' }, 'SECURITY ALERT: Refresh attempt on revoked session');
                return res.status(401).json({ error: "Phiên đăng nhập đã hết hạn hoặc bị thu hồi." });
            }
            const authProvider = AuthProviderFactory.getProvider();
            const token = await authProvider.createToken(claims);
            // 3. Cấp phát một Refresh Token MỚI cho cặp Access Token mới
            const newRefreshToken = crypto.randomUUID();
            await redisClient.setex(`refresh_token:${newRefreshToken}`, 7 * 24 * 60 * 60, payload);
            logger.info({ userId: claims.id }, 'Token rotated successfully');
            return res.json({ token, refreshToken: newRefreshToken });
        }
        catch (err) {
            logger.error({ err }, 'Token rotation failure');
            return res.status(401).json({ error: "Failed to rotate tokens" });
        }
    }
    static async logout(req, res) {
        const { refreshToken } = req.body;
        // Attempt audit log if user is in request (handled by resolve context in some middleware or if manually extracted)
        try {
            const { RequestContextResolver } = await import('../../core/context/index.js');
            const { AuditService } = await import('../../core/audit/audit.service.js');
            const ctx = RequestContextResolver.resolve(req);
            if (ctx) {
                await AuditService.log({
                    userId: ctx.userId,
                    tenantId: ctx.tenantId,
                    action: 'LOGOUT',
                    resource: 'auth/logout',
                    status: 'SUCCESS',
                    ip: ctx.clientContext?.ip || 'unknown',
                    userAgent: ctx.clientContext?.userAgent || 'unknown'
                });
            }
        }
        catch (e) {
            // Ignore if context not available
        }
        if (refreshToken) {
            await redisClient.del(`refresh_token:${refreshToken}`);
        }
        return res.json({ success: true });
    }
}
