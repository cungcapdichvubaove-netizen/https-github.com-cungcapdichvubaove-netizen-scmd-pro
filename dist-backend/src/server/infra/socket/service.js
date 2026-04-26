import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { logger } from '../../core/logger/index.js';
import { AuthProviderFactory } from '../../core/auth/auth.provider.factory.js';
import { UserRole } from '../../core/architecture/types.js';
// Redundant import removed, still used via dynamic import inside init()
export class SocketService {
    static io;
    static async init(httpServer) {
        const allowedOrigins = process.env.ALLOWED_ORIGINS
            ? process.env.ALLOWED_ORIGINS.split(',')
            : ['http://localhost:3000'];
        this.io = new Server(httpServer, {
            cors: {
                origin: (origin, callback) => {
                    if (!origin)
                        return callback(null, true);
                    const isAllowed = allowedOrigins.some(allowed => {
                        if (allowed.includes('*')) {
                            const regex = new RegExp('^' + allowed.replace(/\./g, '\\.').replace(/\*/g, '.*') + '$');
                            return regex.test(origin);
                        }
                        return allowed === origin;
                    });
                    if (isAllowed || process.env.NODE_ENV !== 'production') {
                        callback(null, true);
                    }
                    else {
                        callback(new Error('Not allowed by CORS'));
                    }
                },
                methods: ["GET", "POST"],
                credentials: true
            }
        });
        // SCALABILITY UPGRADE: Redis Adapter for multi-instance support
        try {
            const { createStandaloneRedisClient } = await import('../../core/redis.js');
            const pubClient = await createStandaloneRedisClient();
            const subClient = await createStandaloneRedisClient();
            this.io.adapter(createAdapter(pubClient, subClient));
            logger.info('Socket.io Redis adapter connected successfully');
        }
        catch (err) {
            logger.error({ err }, 'Failed to initialize Socket.io Redis adapter. Fallback to Memory adapter.');
        }
        // Authentication Middleware
        this.io.use(async (socket, next) => {
            const token = socket.handshake.auth.token || socket.handshake.headers['authorization'];
            if (!token) {
                return next(new Error('Authentication error: No token provided'));
            }
            // Handle "Bearer <token>" format if present
            const tokenValue = token.startsWith('Bearer ') ? token.slice(7) : token;
            const authProvider = AuthProviderFactory.getProvider();
            const decoded = await authProvider.verifyToken(tokenValue);
            if (!decoded) {
                return next(new Error('Authentication error: Invalid token'));
            }
            socket.data.user = decoded;
            next();
        });
        this.io.on("connection", (socket) => {
            const user = socket.data.user;
            const tenantId = user?.tenantId;
            logger.info({
                socketId: socket.id,
                userId: user?.id,
                tenantId,
                ip: socket.handshake.address
            }, "Authenticated client connected");
            // Defense-in-depth: Auto-join tenant room on connection
            if (tenantId) {
                const room = `tenant:${tenantId}`;
                socket.join(room);
                logger.info({ socketId: socket.id, room }, "Client auto-joined tenant room");
            }
            // Cleanup on disconnect to prevent memory leaks
            socket.on("disconnect", (reason) => {
                logger.info({ socketId: socket.id, userId: user?.id, reason }, "Client disconnected and cleaned up");
                socket.removeAllListeners();
            });
            // We keep this for backward compatibility or explicit refreshes, 
            // but the data is already verified during handshake.
            socket.on("join_tenant", (targetTenantId) => {
                if (user?.role !== UserRole.SUPER_ADMIN && tenantId !== targetTenantId) {
                    logger.warn({ socketId: socket.id, userId: user?.id, attemptedTenant: targetTenantId }, "SECURITY_ALERT: Unauthorized join_tenant attempt");
                    return;
                }
                const room = `tenant:${targetTenantId}`;
                socket.join(room);
                logger.info({ socketId: socket.id, room }, "Client explicitly joined tenant room");
            });
            socket.on("sos_signal", (data) => {
                // SECURITY: Force use of authenticated tenantId, ignore client-provided one if mismatch
                const activeTenantId = (user?.role === UserRole.SUPER_ADMIN) ? (data.tenantId || tenantId) : tenantId;
                const room = `tenant:${activeTenantId}`;
                this.io.to(room).emit("sos_alert", {
                    ...data,
                    tenantId: activeTenantId, // Enforce correct tenantId in payload
                    timestamp: new Date().toISOString()
                });
            });
            socket.on("patrol_update", (data) => {
                // SECURITY: Force use of authenticated tenantId
                const activeTenantId = (user?.role === UserRole.SUPER_ADMIN) ? (data.tenantId || tenantId) : tenantId;
                const room = `tenant:${activeTenantId}`;
                this.io.to(room).emit("patrol_update", {
                    ...data,
                    tenantId: activeTenantId,
                    timestamp: new Date().toISOString()
                });
            });
        });
        return this.io;
    }
    static getIO() {
        if (!this.io) {
            throw new Error("Socket.io not initialized");
        }
        return this.io;
    }
}
