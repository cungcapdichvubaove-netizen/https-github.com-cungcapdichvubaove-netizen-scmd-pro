import { Request, Response } from 'express';
import { SuperAdminService } from './superadmin.service.js';
import { NewsRepository } from '../news/news.repository.js';
import { logger } from '../../core/logger/index.js';
import { onboardTenantSchema, updateSubscriptionSchema } from './superadmin.schema.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { RequestContextResolver } from '../../core/context/index.js';
import { UpdateTenantSubscriptionUseCase } from './application/update-tenant-subscription.usecase.js';

export class SuperAdminController {
  static async getStats(_req: Request, res: Response) {
    try {
      const stats = await SuperAdminService.getStats();
      return res.json(stats);
    } catch (err: any) {
      logger.error({ err }, 'Get stats error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async runIntegrityCheck(req: Request, res: Response) {
    try {
      const { IntegrityService } = await import('../integrity/integrity.service.js');
      const autoFix = req.body.autoFix === true;
      
      const report = await IntegrityService.verifyStaffIntegrity({ autoFix });
      
      return res.json({ 
        success: true, 
        message: autoFix ? "Đã hoàn tất kiểm tra và tự động sửa lỗi dữ liệu." : "Đã hoàn tất kiểm tra tính toàn vẹn dữ liệu.",
        report 
      });
    } catch (err: any) {
      logger.error({ err }, 'Integrity check error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async listTenants(_req: Request, res: Response) {
    try {
      const tenants = await SuperAdminService.listTenants();
      return res.json(tenants);
    } catch (err: any) {
      logger.error({ err }, 'List tenants error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async getMediaSettings(_req: Request, res: Response) {
    try {
      const config = await SuperAdminService.getStorageConfig();
      return res.json(config);
    } catch (err: any) {
      logger.error({ err }, 'Get media settings error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async updateMediaSettings(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const config = await SuperAdminService.updateStorageConfig(req.body);
      
      await AuditService.log({
        userId: ctx.userId,
        tenantId: 'SYSTEM',
        action: 'UPDATE_MEDIA_SETTINGS',
        resource: 'system/settings/media',
        status: 'SUCCESS',
        payload: req.body
      });

      res.json(config);
      return;
    } catch (err: any) {
      logger.error({ err }, 'Update media settings error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async onboardTenant(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const validatedData = onboardTenantSchema.parse(req.body);
      const tenant = await SuperAdminService.onboardTenant(validatedData);

      await AuditService.log({
        userId: ctx.userId,
        tenantId: 'PLATFORM',
        action: 'ONBOARD_TENANT',
        resource: `tenant/${tenant.id}`,
        status: 'SUCCESS',
        payload: { subdomain: tenant.subdomain }
      });

      return res.json(tenant);
    } catch (err: any) {
      logger.error({ err }, 'Onboard tenant error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async activateTenant(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const id = req.params.tenantId as string;
      await SuperAdminService.updateTenantStatus(id, 'active');
      
      await AuditService.log({
        userId: ctx.userId,
        tenantId: 'PLATFORM',
        action: 'ACTIVATE_TENANT',
        resource: `tenant/${id}`,
        status: 'SUCCESS'
      });

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async suspendTenant(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const id = req.params.tenantId as string;
      await SuperAdminService.updateTenantStatus(id, 'suspended');

      await AuditService.log({
        userId: ctx.userId,
        tenantId: 'PLATFORM',
        action: 'SUSPEND_TENANT',
        resource: `tenant/${id}`,
        status: 'SUCCESS'
      });

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async updateFeatures(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const id = req.params.tenantId as string;
      const { features_enabled } = req.body;
      await SuperAdminService.updateTenantFeatures(id, features_enabled);

      await AuditService.log({
        userId: ctx.userId,
        tenantId: 'PLATFORM',
        action: 'UPDATE_TENANT_FEATURES',
        resource: `tenant/${id}`,
        status: 'SUCCESS',
        payload: { features_enabled }
      });

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async updateMaxEmployees(req: Request, res: Response) {
    try {
      const id = req.params.tenantId as string;
      const { max_employees } = req.body;
      await SuperAdminService.updateTenantMaxEmployees(id, Number(max_employees));
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const id = req.params.tenantId as string;
      const { new_password } = req.body;
      await SuperAdminService.resetTenantAdminPassword(id, new_password);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  // News Management
  static async listNews(req: Request, res: Response) {
    try {
      const { page, limit } = req.query;
      const news = await NewsRepository.getAll(
        page ? parseInt(page as string, 10) : 1,
        limit ? parseInt(limit as string, 10) : 20
      );
      return res.json(news);
    } catch (err: any) {
      logger.error({ err }, 'List news error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async createNews(req: Request, res: Response) {
    try {
      const news = await NewsRepository.create(req.body);
      return res.json(news);
    } catch (err: any) {
      logger.error({ err }, 'Create news error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async updateNews(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      const news = await NewsRepository.update(id, req.body);
      return res.json(news);
    } catch (err: any) {
      logger.error({ err }, 'Update news error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async deleteNews(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      await NewsRepository.delete(id);
      return res.json({ success: true });
    } catch (err: any) {
      logger.error({ err }, 'Delete news error');
      return res.status(500).json({ error: err.message });
    }
  }

  static async updateSubscription(req: Request, res: Response) {
    try {
      const ctx = RequestContextResolver.resolve(req);
      const tenantId = req.params.tenantId as string;
      const { plan } = updateSubscriptionSchema.parse(req.body);

      const useCase = new UpdateTenantSubscriptionUseCase();
      await useCase.execute(ctx, { tenantId, plan });

      await AuditService.log({
        userId: ctx.userId,
        tenantId: 'SYSTEM',
        action: 'UPDATE_TENANT_SUBSCRIPTION',
        resource: `tenants/${tenantId}`,
        status: 'SUCCESS',
        payload: { plan }
      });

      return res.json({ success: true, message: `Tenant đã được chuyển sang gói ${plan}` });
    } catch (err: any) {
      logger.error({ err }, 'Update subscription error');
      return res.status(err.status || 500).json({ error: err.message });
    }
  }
}
