import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { logger } from '../logger/index.js';
import { SocketService } from '../../infra/socket/service.js';
import { prisma } from './prisma.js';
/**
 * PGNotifier handles PostgreSQL LISTEN/NOTIFY events
 * and broadcasts them to connected clients via Socket.io
 */
export class PGNotifier {
    static client;
    static attempt = 0;
    static async init() {
        const dbUrl = process.env.DATABASE_URL;
        if (!dbUrl) {
            logger.warn('DATABASE_URL not set, PG Real-time will not be initialized');
            return;
        }
        try {
            this.client = new pg.Client({
                connectionString: dbUrl,
                connectionTimeoutMillis: 5000
            });
            await this.client.connect();
            logger.info('PG Notifier connected to PostgreSQL');
            this.attempt = 0; // Reset attempts on successful connection
            // Apply Real-time Triggers if they exist
            const triggerSqlPath = path.join(process.cwd(), 'prisma', 'realtime_triggers.sql');
            if (fs.existsSync(triggerSqlPath)) {
                try {
                    const sql = fs.readFileSync(triggerSqlPath, 'utf8');
                    await this.client.query(sql);
                    logger.info('Applied PG Real-time triggers successfully');
                }
                catch (sqlErr) {
                    logger.error(sqlErr, 'Failed to apply PG Real-time triggers SQL');
                }
            }
            // Listen for patrol log events
            await this.client.query('LISTEN patrol_log_event');
            this.client.on('notification', async (msg) => {
                if (msg.channel === 'patrol_log_event' && msg.payload) {
                    try {
                        const data = JSON.parse(msg.payload);
                        const record = data.record;
                        logger.info({ id: record.id, tenantId: record.tenant_id }, 'PG Real-time event received, enriching...');
                        // Enrich the notification data with Names from DB
                        // Using raw prisma to bypass RLS in this system context
                        const patrolLog = await prisma.patrolLog.findUnique({
                            where: { id: record.id },
                            include: {
                                checkpoint: true,
                                staff: true
                            }
                        });
                        if (patrolLog) {
                            const io = SocketService.getIO();
                            const room = `tenant:${record.tenant_id}`;
                            io.to(room).emit('patrol_update', {
                                ...record,
                                staffId: patrolLog.staff.username,
                                checkpointName: patrolLog.checkpoint.name,
                                status: 'COMPLETED',
                                timestamp: new Date().toISOString(),
                                source: 'pg_notify'
                            });
                            logger.info({ id: record.id, room }, 'Broadcasted enriched patrol update to tenant room');
                        }
                    }
                    catch (err) {
                        logger.error(err, 'Error parsing/enriching PG notification payload');
                    }
                }
            });
            this.client.on('error', (err) => {
                logger.error(err, 'PG Notifier client error');
                this.reconnect();
            });
        }
        catch (err) {
            if (err.code === 'ECONNREFUSED') {
                logger.warn({ host: err.address, port: err.port }, 'PostgreSQL server not reachable. PG Real-time Listen/Notify disabled.');
            }
            else {
                logger.error(err, 'Failed to initialize PG Notifier');
            }
            this.reconnect();
        }
    }
    static reconnect() {
        this.attempt++;
        const delay = Math.min(this.attempt * 1000 + Math.random() * 500, 30000);
        logger.info({ attempt: this.attempt, delay }, 'Scheduled PG Notifier reconnection');
        setTimeout(() => this.init(), delay);
    }
    static async cleanup() {
        if (this.client) {
            await this.client.end();
        }
    }
}
