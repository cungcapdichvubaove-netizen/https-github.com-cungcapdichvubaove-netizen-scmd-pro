import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import axios from 'axios';
import { loginSchema, trialRegisterSchema } from './auth.schema.js';
import { AuthProviderFactory } from '../../core/auth/auth.provider.factory.js';
import { prisma } from '../../core/db/prisma.js';
import { logger } from '../../core/logger/index.js';
import { redisClient } from '../../core/redis.js';

const MAX_LOGIN_ATTEMPTS = 5;
const ATTEMPT_TIMEOUT_SEC = 15 * 60; // 15 mins

export class AuthController {
  
  static async getCaptcha(_req: Request, res: Response) {
    const num1 = Math.floor(Math.random() * 10) + 1;
    const num2 = Math.floor(Math.random() * 10) + 1;
    const captchaId = crypto.randomUUID();
    const answer = (num1 + num2).toString();

    // Store captcha answer in Redis for 5 minutes
    await redisClient.setex(`captcha:${captchaId}`, 300, answer);

    return res.json({ captchaId, num1, num2 });
  }

  static async login(req: Request, res: Response) {
    try {
      const { tenantCode, username, password, captchaId, captchaAnswer, recaptchaToken } = loginSchema.parse(req.body);

      // 0. Verify reCAPTCHA
      const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY;
      if (recaptchaSecret) {
        if (!recaptchaToken) {
          return res.status(400).json({ error: "Thiếu mã xác thực reCAPTCHA." });
        }
        
        try {
          const response = await axios.post(
            `https://www.google.com/recaptcha/api/siteverify?secret=${recaptchaSecret}&response=${recaptchaToken}`
          );
          
          if (!response.data.success) {
            logger.warn({ recaptchaData: response.data }, 'reCAPTCHA verification failed');
            return res.status(400).json({ error: "Xác thực reCAPTCHA không hợp lệ." });
          }
        } catch (error) {
          logger.error({ error }, 'reCAPTCHA verification error');
          // In case of error from Google, we might want to fail-open or fail-closed.
          // Fail-closed for security.
          return res.status(500).json({ error: "Không thể kết nối với dịch vụ xác thực reCAPTCHA." });
        }
      }

      // 1. Verify Captcha (optional but highly recommended)
      if (captchaId && captchaAnswer) {
        const savedAnswer = await redisClient.get(`captcha:${captchaId}`);
        if (!savedAnswer || savedAnswer !== captchaAnswer.toString()) {
          return res.status(400).json({ error: "Captcha không chính xác hoặc đã hết hạn." });
        }
        await redisClient.del(`captcha:${captchaId}`);
      }

      // 2. Identify Tenant (unless SuperAdmin logging in via admin.domain)
      let resolvedTenantId: string | null = null;
      const host = req.headers.host || '';
      const isPlatformAdminSubdomain = host.startsWith('admin.');

      if (tenantCode) {
        const { TenantRepository } = await import('../tenant/tenant.repository.js');
        try {
          const tenant = await TenantRepository.getBySubdomain(tenantCode);
          if (!tenant) {
            resolvedTenantId = 'mock-tenant-' + tenantCode;
          } else {
            // Check tenant status
            if (tenant.status !== 'active') {
              return res.status(403).json({ 
                error: "Tài khoản doanh nghiệp đã bị tạm khóa. Vui lòng liên hệ quản trị viên hệ thống để được hỗ trợ." 
              });
            }
            resolvedTenantId = tenant.id;
          }
        } catch (err: any) {
          logger.warn({ err: err.message }, 'Database unreachable during tenant check, falling back to mock logic.');
          resolvedTenantId = 'mock-tenant-' + tenantCode;
        }
      }

      // 3. Prevent Brute-force per user and IP
      const clientIp = req.headers['x-forwarded-for'] as string || req.ip || 'unknown';
      const attemptsKey = `login_attempts:${username}:${clientIp}`;
      const attempts = await redisClient.get(attemptsKey);
      if (attempts && parseInt(attempts) >= MAX_LOGIN_ATTEMPTS) {
        return res.status(429).json({ error: "Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau 15 phút." });
      }

      // 4. Authenticate User
      const { StaffRepository } = await import('../staff/staff.repository.js');
      
      // If logging in via admin subdomain, we look for global SuperAdmins
      // Otherwise, we look within the resolved tenant
      let user: any = null;

      try {
        if (isPlatformAdminSubdomain && !resolvedTenantId && username === 'admin') {
           user = await StaffRepository.getByUsername(username); 
           if (user && user.role !== 'super-admin') user = null;
        } else if (resolvedTenantId) {
           user = await StaffRepository.getByUsernameAndTenant(username, resolvedTenantId);
        } else {
           // Allow preview default
           if (['admin', 'spadmin', 'guard'].includes(username)) {
             // Will handle below
           } else {
             return res.status(400).json({ error: "Thiếu mã công ty." });
           }
        }
      } catch (err: any) {
        logger.warn({ err: err.message }, 'Database unreachable or error, falling back to preview mock logic if applicable.');
      }

      let isAuthenticated = false;

      if (user && (await bcrypt.compare(password, user.password))) {
        isAuthenticated = true;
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
      const permissions = ROLE_PERMISSIONS[user.role as keyof typeof ROLE_PERMISSIONS] || [];

      const authProvider = AuthProviderFactory.getProvider();
      const token = await authProvider.createToken({ 
        id: user.id, 
        username: user.username, 
        role: user.role as any, 
        tenantId: user.tenantId,
        tokenVersion: user.tokenVersion,
        name: user.fullName,
        permissions
      });

      // FIX: Integration with Firebase (for real-time Firestore access)
      let firebaseToken: string | undefined;
      try {
        const { adminAuth, checkAdminConnection } = await import('../../core/database/admin.js');
        const isFirebaseReady = await checkAdminConnection();
        if (isFirebaseReady) {
          firebaseToken = await adminAuth.createCustomToken(user.id);
        }
      } catch (e: any) {
        if (e.message?.includes('IAM Service Account Credentials API') || e.code === 'auth/insufficient-permission') {
           logger.warn("Firebase Custom Token generation partially restricted: IAM Service Account Credentials API is not enabled in this GCP project. Real-time features might be limited.");
        } else {
           logger.warn({ err: e.message || e }, "Failed to generate Firebase custom token");
        }
      }
      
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
        firebaseToken,
        user: { 
          id: user.id, 
          username: user.username, 
          role: user.role, 
          tenantId: user.tenantId,
          name: user.fullName,
          permissions
        } 
      });
    } catch (err: any) {
      logger.error({ err }, 'Login error');
      return res.status(400).json({ error: err.message });
    }
  }

  static async trialRegister(req: Request, res: Response) {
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
        status: 'pending' // changed from active for verification
      };

      const docRef = await TenantRepository.save(tenantData);

      const crypto = await import('crypto');
      const verifyToken = crypto.randomBytes(32).toString('hex');
      await redisClient.setex(`trial_verify:${verifyToken}`, 24 * 3600, docRef.id);
      
      logger.info({ email, verifyToken }, `[EMAIL_MOCK] Please verify your trial registration: ${process.env.APP_URL || 'http://localhost:3000'}/api/auth/verify-trial?token=${verifyToken}`);

      const { AuditService } = await import('../../core/audit/audit.service.js');
      await AuditService.log({
        userId: 'system/onboarding',
        tenantId: docRef.id,
        action: 'TRIAL_REGISTER',
        resource: `tenants/${docRef.id}`,
        status: 'SUCCESS',
        payload: { subdomain, companyName },
        ip: req.headers['x-forwarded-for'] as string || req.ip || 'unknown',
        userAgent: req.headers['user-agent'] || 'unknown'
      });

      // Set anti-spam keys with TTL
      await Promise.all([
        redisClient.setex(emailKey, ttlSeconds, "used"),
        redisClient.setex(phoneKey, ttlSeconds, "used")
      ]);

      return res.json({ success: true, tenantId: docRef.id, subdomain });
    } catch (err: any) {
      logger.error({ err }, 'Trial registration error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async verifyTrialEmail(req: Request, res: Response) {
    try {
      const { token } = req.query;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ error: "Token không hợp lệ" });
      }

      const tenantId = await redisClient.get(`trial_verify:${token}`);
      if (!tenantId) {
        return res.status(400).json({ error: "Token đã hết hạn hoặc không tồn tại" });
      }

      const { db: prismaDb } = await import('../../core/db/prisma.js');
      await prismaDb.system().tenant.update({
        where: { id: tenantId },
        data: { status: 'active' }
      });
      await redisClient.del(`trial_verify:${token}`);
      
      const { AuditService } = await import('../../core/audit/audit.service.js');
      await AuditService.log({
        userId: 'system/onboarding',
        tenantId: 'PLATFORM',
        action: 'VERIFY_TRIAL_EMAIL',
        resource: `tenant/${tenantId}`,
        status: 'SUCCESS'
      });

      return res.json({ success: true, message: "Xác thực email thành công, tenant đã được kích hoạt." });
    } catch (err: any) {
      logger.error({ err }, 'Trial verification error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async refresh(req: Request, res: Response) {
    const { refreshToken: oldRefreshToken } = req.body;
    if (!oldRefreshToken) return res.status(400).json({ error: "Refresh token required" });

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
      const payload = await redisClient.eval(luaScript, 1, `refresh_token:${oldRefreshToken}`) as string | null;
      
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
    } catch (err) {
      logger.error({ err }, 'Token rotation failure');
      return res.status(401).json({ error: "Failed to rotate tokens" });
    }
  }

  static async logout(req: Request, res: Response) {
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
    } catch (e) {
      // Ignore if context not available
    }

    if (refreshToken) {
      await redisClient.del(`refresh_token:${refreshToken}`);
    }
    return res.json({ success: true });
  }
}

