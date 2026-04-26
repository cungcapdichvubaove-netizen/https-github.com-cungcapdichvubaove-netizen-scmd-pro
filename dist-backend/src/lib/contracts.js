import { z } from 'zod';
/**
 * Shared Auth Contracts (Single Source of Truth)
 */
// 1. Login Contract
export const LoginRequestSchema = z.object({
    tenantCode: z.string().optional(),
    username: z.string().min(3, 'Tài khoản phải ít nhất 3 ký tự'),
    password: z.string().min(6, 'Mật khẩu phải ít nhất 6 ký tự'),
    captchaId: z.string().optional(),
    captchaAnswer: z.string().optional(),
});
// 3. Trial Registration Contract
// FIX: Zod v3 - z.literal() errorMap type đã thay đổi, dùng .refine() cho custom message
export const TrialRegisterSchema = z.object({
    email: z.string().email('Email không hợp lệ'),
    phoneNumber: z.string().min(10, 'Số điện thoại không hợp lệ'),
    subdomain: z
        .string()
        .regex(/^[a-z0-9-]{3,30}$/, 'Subdomain chỉ được chứa chữ thường, số và dấu gạch ngang (3-30 ký tự)'),
    companyName: z.string().min(2, 'Tên công ty quá ngắn'),
    fullName: z.string().min(2, 'Họ tên quá ngắn'),
    termsAccepted: z.boolean().refine((val) => val === true, { message: 'Bạn phải đồng ý với Điều khoản dịch vụ và EULA của SCMD Pro' }),
});
