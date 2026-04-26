// ─────────────────────────────────────────────────────────────
// ⚠️ LOAD ENV + TELEMETRY (PHẢI ĐỨNG ĐẦU FILE)
// ─────────────────────────────────────────────────────────────
import 'dotenv/config';
import telemetry from './core/telemetry/index.js';
telemetry.start();
// ─────────────────────────────────────────────────────────────
// ⚠️ IMPORT KHÔNG SIDE-EFFECT (SAFE IMPORT ONLY)
// ─────────────────────────────────────────────────────────────
import { createServer } from 'http';
import { logger } from './core/logger/index.js';
import { initRedis, initBullRedis } from './infra/redis/client.js'; // 👈 FIX
// ❌ KHÔNG import worker/scheduler ở đây
// ─────────────────────────────────────────────────────────────
// 🚀 BOOTSTRAP (CONTROL LIFECYCLE)
// ─────────────────────────────────────────────────────────────
async function bootstrap() {
    const SERVICE_TYPE = process.env.SERVICE_TYPE || 'ALL';
    const PORT = 3000;
    try {
        logger.info({ SERVICE_TYPE }, '🚀 Starting SCMD system');
        // ── STEP 1: INIT REDIS ─────────────────────────────────────
        await initRedis();
        logger.info('✅ Redis pool initialized');
        // ── ✅ STEP 1.5: INIT BULLMQ REDIS (BẮT BUỘC) ─────────────
        await initBullRedis(); // 👈 FIX QUAN TRỌNG
        logger.info('✅ BullMQ Redis initialized');
        // ── STEP 2: LOAD QUEUE/WORKER SAU KHI REDIS READY ──────────
        const { getAutomationWorker } = await import('./core/queue/automation.worker.js');
        const { Scheduler } = await import('./core/queue/scheduler.js');
        // ── STEP 3: WORKER & SCHEDULER ─────────────────────────────
        if (SERVICE_TYPE === 'WORKER' || SERVICE_TYPE === 'ALL') {
            const automationWorker = getAutomationWorker();
            await automationWorker.run();
            logger.info('✅ Automation worker started');
            await Scheduler.init();
            logger.info('✅ Scheduler initialized');
            if (SERVICE_TYPE === 'WORKER') {
                logger.info('🟡 Worker service running (no HTTP server)');
                return;
            }
        }
        // ── STEP 4: API SERVER ─────────────────────────────────────
        const { createApp } = await import('./app.js');
        const app = await createApp();
        const httpServer = createServer(app);
        // ── STEP 5: REALTIME ───────────────────────────────────────
        if (SERVICE_TYPE === 'REALTIME' || SERVICE_TYPE === 'ALL') {
            const { SocketService } = await import('./infra/socket/service.js');
            const { PGNotifier } = await import('./core/db/pg-notifier.js');
            await SocketService.init(httpServer);
            logger.info('✅ Realtime service initialized');
            await PGNotifier.init();
            logger.info('✅ PG Listen/Notify initialized');
        }
        // ── STEP 6: START SERVER ───────────────────────────────────
        httpServer.listen(PORT, '0.0.0.0', () => {
            logger.info(`🔥 Service [${SERVICE_TYPE}] running on port ${PORT}`);
        });
    }
    catch (err) {
        logger.error({ err }, '❌ Bootstrap failed');
        process.exit(1);
    }
}
// ─────────────────────────────────────────────────────────────
// ▶️ START SYSTEM
// ─────────────────────────────────────────────────────────────
bootstrap();
