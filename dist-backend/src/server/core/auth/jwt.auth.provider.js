import jwt from 'jsonwebtoken';
import { redisClient } from '../redis.js';
import { prisma } from '../db/prisma.js';
import { logger } from '../logger/index.js';
export class JwtAuthProvider {
    secret;
    constructor() {
        this.secret = process.env.JWT_SECRET || 'scmd_ultra_secret_2026';
    }
    async verifyToken(token) {
        try {
            const decoded = jwt.verify(token, this.secret);
            // OPTIMIZATION: Check token version for instant revocation
            const cacheKey = `user_token_version:${decoded.id}`;
            let currentVersion = await redisClient.get(cacheKey);
            if (currentVersion === null) {
                // Fallback to DB if not in cache
                let staff;
                try {
                    staff = await prisma.staff.findUnique({
                        where: { id: decoded.id },
                        select: { tokenVersion: true }
                    });
                }
                catch (dbErr) {
                    if (process.env.NODE_ENV !== 'production' && decoded.id.startsWith('mock-')) {
                        staff = { tokenVersion: 1 };
                    }
                    else {
                        throw dbErr;
                    }
                }
                if (!staff) {
                    if (process.env.NODE_ENV !== 'production' && decoded.id.startsWith('mock-')) {
                        staff = { tokenVersion: 1 };
                    }
                    else {
                        return null;
                    }
                }
                currentVersion = staff.tokenVersion.toString();
                // Cache for 1 hour to reduce DB load
                await redisClient.setex(cacheKey, 3600, String(currentVersion ?? '0'));
            }
            if (currentVersion === null || decoded.tokenVersion !== parseInt(currentVersion)) {
                logger.warn({ userId: decoded.id, tokenVersion: decoded.tokenVersion, currentVersion }, 'SECURITY_ALERT: Revoked token attempt detected');
                return null;
            }
            return decoded;
        }
        catch (e) {
            return null;
        }
    }
    async createToken(user, expiresIn = '1h') {
        return jwt.sign(user, this.secret, { expiresIn: expiresIn });
    }
}
