import { RequestContextResolver } from '../../core/context/index.js';
import { logger } from '../../core/logger/index.js';
import { ZaloService } from '../../infra/zalo/service.js';
import { db as pgDb } from '../../core/db/prisma.js';
export class IncidentController {
    static async create(req, res) {
        try {
            const ctx = RequestContextResolver.resolve(req);
            const { type, severity, description, imageUri, location } = req.body;
            // 1. Tự động đánh giá khẩn cấp (Cao, Trung bình v.v)
            // Theo yêu cầu: "khẩn cấp, quan trọng thì sẽ tự động gửi tin nhắn đến Zalo"
            const isCritical = severity === 'Cao' || severity === 'High' || severity === 'KHẨN CẤP';
            // 2. Lưu Incident vào PostgreSQL thay vì Firestore (Tránh lỗ hổng dual-source)
            // Dùng pgDb.forTenant để đảm bảo RLS
            const incident = await pgDb.forTenant(ctx.tenantId).incident.create({
                data: {
                    tenantId: ctx.tenantId,
                    staffId: ctx.userId,
                    type: type || 'Khác',
                    severity: severity || 'Thấp',
                    description: description || '',
                    imageUri: imageUri || null,
                    location: location ? (typeof location === 'string' ? JSON.parse(location) : location) : null,
                    status: 'reported'
                }
            });
            // 3. Nếu là Khẩn Cấp, gửi Zalo cho Admin / Tổ trưởng
            if (isCritical) {
                logger.info({ incidentId: incident.id, tenantId: ctx.tenantId }, 'Mức độ khẩn cấp, đang kích hoạt Zalo SMS cho quản lý.');
                // Lấy danh sách admin/supervisor của tenant an toàn (RLS / Isolation Guard)
                const managers = await pgDb.forTenant(ctx.tenantId).staff.findMany({
                    where: {
                        role: {
                            in: ['admin', 'supervisor', 'tenant-admin'],
                        },
                        status: 'active'
                    },
                    select: {
                        id: true,
                        fullName: true,
                        username: true,
                    }
                });
                // Mapping username/phone. Thường staff username là số điện thoại hoặc ta lấy Tenant contactPhone.
                const tenantInfo = await pgDb.system().tenant.findUnique({
                    where: { id: ctx.tenantId },
                    select: { contactPhone: true }
                });
                const notifyPhones = new Set();
                // Ưu tiên username của admin (nếu là số điện thoại)
                managers.forEach((m) => {
                    if (/^(\+84|0)[0-9]{9,10}$/.test(m.username)) {
                        notifyPhones.add(m.username);
                    }
                });
                // Nếu không tìm được sđt trong username, dùng số hotline của Tenant
                if (notifyPhones.size === 0 && tenantInfo?.contactPhone) {
                    notifyPhones.add(tenantInfo.contactPhone);
                }
                const message = `🚨 BÁO ĐỘNG KHẨN CẤP [SCMD Pro] 🚨\n- Loại sự cố: ${type}\n- Người báo cáo (ID): ${ctx.userId}\n- Chi tiết: ${description}\n- Thời gian: ${new Date().toLocaleString('vi-VN')}\nVui lòng truy cập hệ thống ngay lập tức!`;
                const getAdminsFn = async () => Array.from(notifyPhones).map(phone => ({ phone }));
                // Chạy ngầm Zalo, không block response
                ZaloService.notifyAdmins(ctx.tenantId, message, getAdminsFn)
                    .then(results => logger.info({ results }, 'Gửi Zalo thành công'))
                    .catch(err => logger.error({ err }, 'Gửi Zalo thất bại'));
            }
            return res.json({
                id: incident.id,
                message: 'Ghi nhận sự cố thành công',
                zaloTriggered: isCritical
            });
        }
        catch (err) {
            logger.error({ err }, 'Failed to create incident');
            return res.status(500).json({ error: err.message });
        }
    }
}
