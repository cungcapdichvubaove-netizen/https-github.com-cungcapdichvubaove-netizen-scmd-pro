import { z } from 'zod';
export const onboardTenantSchema = z.object({
    name: z.string().min(2),
    subdomain: z.string().regex(/^[a-z0-9-]{3,30}$/, "Subdomain chỉ được chứa chữ thường, số và dấu gạch ngang (3-30 ký tự)"),
    plan: z.enum(['TRIAL', 'BASIC', 'PRO', 'ENTERPRISE', 'LITE']),
    contactEmail: z.string().email(),
    contactPhone: z.string().min(10),
    ownerName: z.string().min(2),
    max_employees: z.number().int().positive().optional(),
    status: z.enum(['active', 'suspended', 'pending']).default('active'),
});
export const updateSubscriptionSchema = z.object({
    plan: z.enum(['FREE', 'PRO']),
});
