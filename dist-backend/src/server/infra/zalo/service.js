import opossum from 'opossum';
import { logger } from '../../core/logger/index.js'; // wait, need to check if axios is installed
class ZaloServiceImplementation {
    async sendMessage(params) {
        const zaloToken = process.env.ZALO_ACCESS_TOKEN;
        if (!zaloToken) {
            logger.warn({ phone: params.phone, tenantId: params.tenantId }, 'ZALO_ACCESS_TOKEN missing. Simulating Zalo message send.');
            return { success: true, simulated: true };
        }
        try {
            // Dùng fetch thay cho axios để không cần cài thêm dependencies nếu chưa có
            const response = await fetch('https://openapi.zalo.me/v3.0/oa/message/cs', {
                method: 'POST',
                headers: {
                    'access_token': zaloToken,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    recipient: { user_id: params.phone }, // Thường dùng API ZNS hoặc tracking bằng user_id của Zalo
                    message: { text: params.message }
                })
            });
            const data = await response.json();
            return data;
        }
        catch (error) {
            logger.error({ err: error.message }, 'Failed to send Zalo message');
            throw error;
        }
    }
}
const zaloServiceInstance = new ZaloServiceImplementation();
const breakerOptions = {
    timeout: 5000,
    errorThresholdPercentage: 50,
    resetTimeout: 30000
};
export const ZaloBreaker = new opossum(zaloServiceInstance.sendMessage.bind(zaloServiceInstance), breakerOptions);
ZaloBreaker.fallback((params, err) => {
    logger.error({ err, params }, 'Zalo Service Circuit Breaker Fallback triggered');
    return { success: false, fallback: true, error: err.message };
});
export class ZaloService {
    static async notifyAdmins(tenantId, message, getAdminsFn) {
        try {
            const admins = await getAdminsFn(tenantId);
            const notified = [];
            for (const admin of admins) {
                if (admin.phone) {
                    const result = await ZaloBreaker.fire({
                        phone: admin.phone,
                        message,
                        tenantId
                    });
                    notified.push({ phone: admin.phone, result });
                }
            }
            return notified;
        }
        catch (err) {
            logger.error({ err }, 'Error in notifyAdmins Zalo process');
            throw err;
        }
    }
}
