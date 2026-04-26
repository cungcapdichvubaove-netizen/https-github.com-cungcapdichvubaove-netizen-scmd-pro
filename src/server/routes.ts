import { Router } from 'express';
import { logger } from './core/logger/index.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { PatrolController } from './modules/patrol/patrol.controller.js';
import { ReportController } from './modules/report/report.controller.js';
import { SuperAdminController } from './modules/superadmin/superadmin.controller.js';
import { StaffController } from './modules/staff/staff.controller.js';
import { TenantController } from './modules/tenant/tenant.controller.js';
import { TaskController } from './modules/task/task.controller.js';
import { NewsController } from './modules/news/news.controller.js';
import { VendorController } from './modules/vendor/vendor.controller.js';
import { IncidentController } from './modules/incident/incident.controller.js';
import { AuditController } from './modules/audit/audit.controller.js';
import { CommandCenterController } from './modules/patrol/command-center.controller.js';
import { MonitorController } from './modules/patrol/monitor.controller.js';
import { HelpController } from './modules/help/help.controller.js';
import { NotificationController } from './modules/notification/notification.controller.js';
import { requireAuth, requireRole, requirePermission } from './shared/middlewares/auth.middleware.js';
import { UserRole } from './core/architecture/types.js';
import { upload } from './shared/middlewares/upload.middleware.js';
import { authLimiter, criticalLimiter } from './app.js';
import { idempotency } from './core/middleware/idempotency.middleware.js';
import { metrics } from './core/metrics.js';

export function createRouter() {
  const router = Router();

  // Metrics (Internal monitoring)
  router.get('/monitor/metrics', requireRole([UserRole.SUPER_ADMIN]), (_req, res) => {
    res.json(metrics.getSnapshot());
  });

  // Auth Routes
  router.get('/auth/captcha', AuthController.getCaptcha);
  router.post('/auth/login', authLimiter, AuthController.login);
  router.post('/auth/trial-register', authLimiter, AuthController.trialRegister);
  router.get('/auth/verify-trial', AuthController.verifyTrialEmail);
  router.post('/auth/refresh', AuthController.refresh);
  router.post('/auth/logout', AuthController.logout);
  
  // News Routes (Public)
  router.get('/news', NewsController.getAll);
  router.get('/news/:slug', NewsController.getBySlug);
  
  // Protected Routes - Mandatory Authentication
  router.use(requireAuth);

  // Me & Tenant Info (Enforced by requireAuth)
  router.get('/me', TenantController.getMe);
  router.get('/subscriptions/pricing', TenantController.getPricing);

  // Staff Management Routes
  router.get('/tenant/staff', requirePermission('staff:read'), StaffController.list);
  router.post('/tenant/staff', requirePermission('staff:write'), idempotency, StaffController.create);
  router.get('/tenant/staff/:id/performance', requirePermission('staff:read'), StaffController.getPerformance);
  router.post('/tenant/staff/:id/disciplinary', requirePermission('staff:write'), StaffController.addDisciplinary);
  router.put('/tenant/staff/:id', requirePermission('staff:write'), StaffController.update);
  router.delete('/tenant/staff/:id', requirePermission('staff:write'), StaffController.delete);

  // Task Routes
  router.get('/tenant/tasks', requirePermission('task:read'), TaskController.list);
  router.post('/tenant/tasks', requirePermission('task:write'), idempotency, TaskController.create);
  router.put('/tenant/tasks/:id', requirePermission('task:write'), TaskController.update);
  router.delete('/tenant/tasks/:id', requirePermission('task:write'), TaskController.delete);

  // Patrol Routes
  router.get('/tenant/patrol-logs', requirePermission('log:read'), PatrolController.getLogs);
  router.get('/tenant/checkpoints', requirePermission('checkpoint:read'), PatrolController.getCheckpoints);
  router.get('/security/patrol/checkpoints', requirePermission('checkpoint:read'), PatrolController.getCheckpoints); // Alias for mobile app compatibility
  router.post('/tenant/checkpoints', requirePermission('checkpoint:write'), idempotency, PatrolController.createCheckpoint);
  router.put('/tenant/checkpoints/:id', requirePermission('checkpoint:write'), PatrolController.updateCheckpoint);
  router.delete('/tenant/checkpoints/:id', requirePermission('checkpoint:write'), PatrolController.deleteCheckpoint);
  
  router.post('/tenant/feedback', TenantController.submitFeedback);

  router.get('/tenant/routes', requirePermission('log:read'), PatrolController.getRoutes);
  router.get('/tenant/attendance', requirePermission('log:read'), PatrolController.getAttendance);
  router.post('/security/attendance/check', requirePermission('log:write'), PatrolController.checkAttendance);
  
  router.post('/tenant/patrol/upload-photo', upload.single('photo'), PatrolController.uploadPhoto);
  router.post('/security/patrol/scan-qr', requirePermission('log:write'), idempotency, PatrolController.scanQR);
  router.post('/security/patrol/complete', requirePermission('log:write'), idempotency, PatrolController.complete);
  router.post('/security/incidents', requirePermission('log:write'), criticalLimiter, idempotency, IncidentController.create);
  router.get('/tenant/incidents', requirePermission('log:read'), IncidentController.list);
  router.get('/tenant/incidents/:id', requirePermission('log:read'), IncidentController.getById);
  router.post('/tenant/incidents/:id/assign', requirePermission('staff:write'), IncidentController.assign);
  router.post('/tenant/incidents/:id/status', requirePermission('staff:write'), IncidentController.updateStatus);
  router.get('/tenant/incidents/:id/export-pdf', requirePermission('staff:read'), IncidentController.exportPdf);
  router.post('/ai/anomaly/:alertId/feedback', requireAuth, IncidentController.submitAnomalyFeedback);

  // Command Center & Monitor
  router.get('/tenant/command-center/feed', requirePermission('log:read'), CommandCenterController.getFeed);
  router.get('/tenant/command-center/map-data', requirePermission('log:read'), CommandCenterController.getMapData);
  router.get('/tenant/command-center/priorities', requirePermission('log:read'), CommandCenterController.getPriorities);
  router.get('/tenant/monitor/trust-score', requirePermission('log:read'), MonitorController.getTrustScore);
  router.get('/tenant/monitor/anomalies', requirePermission('log:read'), MonitorController.getAnomalies);
  router.get('/tenant/stats', requirePermission('log:read'), TenantController.getStats);
  router.get('/tenant/notifications', NotificationController.list);
  router.patch('/tenant/notifications/:id/read', NotificationController.markAsRead);
  router.post('/tenant/notifications/mark-all-read', NotificationController.markAllAsRead);
  router.get('/tenant/audit-logs', requirePermission('log:read'), TenantController.getAuditLogs);

  // Surprise Audit Routes
  router.get('/tenant/audits', requirePermission('staff:read'), AuditController.list);
  router.post('/tenant/audits', requirePermission('staff:write'), AuditController.create);

  // AI Analysis (Resilient via Circuit Breaker)
  router.post('/ai/analyze-patrol', requirePermission('log:read'), async (req: any, res) => {
    try {
      const { gpsTrajectory, imageUri } = req.body;

      // SEC-05 Fix: Basic payload size validation
      if (imageUri && imageUri.length > 5 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image too large (max 5MB)' });
      }
      if (gpsTrajectory && JSON.stringify(gpsTrajectory).length > 200 * 1024) {
        return res.status(400).json({ error: 'GPS Trajectory too large' });
      }

      const { GeminiService } = await import('./core/ai/gemini.service.js');
      const result = await GeminiService.analyzePatrolAnomaly(gpsTrajectory, imageUri);
      return res.json(result);
    } catch (err: any) {
      logger.error({ err }, 'AI Analysis failed (Patrol)');
      return res.status(500).json({ error: 'AI analysis temporarily unavailable', code: 'AI_CIRCUIT_OPEN' });
    }
  });

  router.post('/ai/analyze-behavior', requirePermission('log:read'), async (req: any, res) => {
    try {
      const { logs, checkpoints, staffList } = req.body;
      const { GeminiService } = await import('./core/ai/gemini.service.js');
      const result = await GeminiService.analyzeBehaviorAnomaly(logs, checkpoints, staffList);
      return res.json(result);
    } catch (err: any) {
      logger.error({ err }, 'AI Analysis failed (Behavior)');
      return res.status(500).json({ error: 'AI analysis temporarily unavailable', code: 'AI_CIRCUIT_OPEN' });
    }
  });

  // Help Center
  router.get('/help/articles', requirePermission('staff:read'), HelpController.getArticles);

  // Report Routes
  router.post('/reports/generate-pdf', requirePermission('report:generate'), criticalLimiter, idempotency, ReportController.generatePDF);
  router.get('/reports/status/:id', ReportController.getJobStatus);
  router.get('/reports/smart-monthly', requirePermission('report:generate'), ReportController.getSmartMonthlyInsights);

  // Super Admin Routes
  router.get('/admin/stats', requirePermission('system:manage'), SuperAdminController.getStats);
  router.get('/admin/media-settings', requirePermission('system:manage'), SuperAdminController.getMediaSettings);
  router.put('/admin/media-settings', requirePermission('system:manage'), SuperAdminController.updateMediaSettings);
  router.post('/admin/integrity/check', requirePermission('system:manage'), SuperAdminController.runIntegrityCheck);
  router.get('/admin/tenants', requirePermission('tenant:manage'), SuperAdminController.listTenants);
  router.post('/admin/tenants/onboarding', requirePermission('tenant:manage'), SuperAdminController.onboardTenant);
  router.put('/admin/tenants/:tenantId/subscription', requirePermission('tenant:manage'), SuperAdminController.updateSubscription);
  router.post('/admin/tenants/:tenantId/activate', requirePermission('tenant:manage'), SuperAdminController.activateTenant);
  router.post('/admin/tenants/:tenantId/suspend', requirePermission('tenant:manage'), SuperAdminController.suspendTenant);
  router.patch('/admin/tenants/:tenantId/features', requirePermission('tenant:manage'), SuperAdminController.updateFeatures);
  router.patch('/admin/tenants/:tenantId/max-employees', requirePermission('tenant:manage'), SuperAdminController.updateMaxEmployees);
  router.post('/admin/tenants/:tenantId/reset-password', requirePermission('tenant:manage'), SuperAdminController.resetPassword);
  
  // Vendor & Contract Management routes
  router.get('/admin/vendors', requirePermission('vendor:read'), VendorController.listVendors);
  router.get('/admin/vendors/:id/evaluation', requirePermission('vendor:read'), VendorController.getVendorEvaluation);
  router.post('/admin/vendors', requirePermission('vendor:write'), VendorController.createVendor);
  router.get('/admin/contracts', requirePermission('vendor:read'), VendorController.listContracts);
  router.post('/admin/contracts', requirePermission('vendor:write'), VendorController.createContract);
  router.get('/admin/compliance-scores', requirePermission('vendor:read'), VendorController.listComplianceScores);

  // News Management (Super Admin)
  router.get('/admin/news', requirePermission('system:manage'), SuperAdminController.listNews);
  router.post('/admin/news', requirePermission('system:manage'), SuperAdminController.createNews);
  router.put('/admin/news/:id', requirePermission('system:manage'), SuperAdminController.updateNews);
  router.delete('/admin/news/:id', requirePermission('system:manage'), SuperAdminController.deleteNews);

  return router;
}
