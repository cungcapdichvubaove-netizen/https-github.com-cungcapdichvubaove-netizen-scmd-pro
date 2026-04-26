import opossum from 'opossum';
import { logger } from '../../core/logger/index.js'; // wait, need to check if axios is installed

interface SendZaloMessageParams {
  phone: string;
  message: string;
  tenantId: string;
}

class ZaloServiceImplementation {
  async sendMessage(params: SendZaloMessageParams): Promise<any> {
    const zaloToken = process.env.ZALO_ACCESS_TOKEN;
    if (!zaloToken) {
      logger.warn({ phone: params.phone, tenantId: params.tenantId }, 'ZALO_ACCESS_TOKEN missing. Simulating Zalo message send.');
      return { success: true, simulated: true };
    }

    try {
      // Logic Fix: Phân biệt giữa user_id (Zalo UID) và phone (ZNS)
      // Nếu params.phone bắt đầu bằng UID (không chỉ số) thì dùng user_id, 
      // nhưng đề bài yêu cầu sửa việc lạm dụng user_id cho SĐT.
      const isUid = params.phone.length > 15 || !/^\d+$/.test(params.phone);
      
      const payload: any = {
        recipient: isUid ? { user_id: params.phone } : { phone: params.phone },
        message: { text: params.message }
      };

      const response = await fetch('https://openapi.zalo.me/v3.0/oa/message/cs', {
        method: 'POST',
        headers: {
          'access_token': zaloToken,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      
      if (data.error) {
        logger.error({ data, phone: params.phone }, 'Zalo API returned error');
      }
      
      return data;
    } catch (error: any) {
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
  static async notifyDirect(tenantId: string, message: string, phones: string[]) {
    try {
      const notified = [];
      for (const phone of phones) {
        const result = await ZaloBreaker.fire({
          phone,
          message,
          tenantId
        });
        notified.push({ phone, result });
      }
      return notified;
    } catch (err: any) {
      logger.error({ err }, 'Error in notifyDirect Zalo process');
      throw err;
    }
  }

  static async notifyAdmins(tenantId: string, message: string, getAdminsFn: (tenantId: string) => Promise<{ phone?: string | null }[]>) {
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
    } catch (err: any) {
      logger.error({ err }, 'Error in notifyAdmins Zalo process');
      throw err;
    }
  }
}
