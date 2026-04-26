import jwt from 'jsonwebtoken';
// logger removed because it was unused
const JWT_SECRET = process.env.JWT_SECRET || 'scmd_ultra_secret_2026';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'scmd_refresh_secret_2026';
export class AuthService {
    static signToken(payload) {
        return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
    }
    static signRefreshToken(payload) {
        return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: '7d' });
    }
    static verifyToken(token) {
        try {
            return jwt.verify(token, JWT_SECRET);
        }
        catch (e) {
            return null;
        }
    }
    static verifyRefreshToken(token) {
        try {
            return jwt.verify(token, JWT_REFRESH_SECRET);
        }
        catch (e) {
            return null;
        }
    }
}
