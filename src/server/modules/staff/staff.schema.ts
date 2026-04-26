import { z } from 'zod';

export const staffRoleSchema = z.enum(['super-admin', 'tenant-admin', 'supervisor', 'guard', 'technician']);

export const staffSchema = z.object({
  username: z.string().min(3).max(20),
  password: z.string().min(6),
  fullName: z.string().min(2),
  phone: z.string().optional().nullable(),
  role: staffRoleSchema,
  tenantId: z.string(),
  qualifications: z.array(z.string()).optional(),
  credentials: z.object({
    idNumber: z.string().optional(),
    licenseNumber: z.string().optional(),
    expiryDate: z.string().optional(),
  }).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).default('active'),
  tokenVersion: z.number().default(1),
});

export const createStaffSchema = staffSchema;
export const updateStaffSchema = staffSchema.partial().omit({ tenantId: true });

export type Staff = z.infer<typeof staffSchema> & { id: string, createdAt?: Date, updatedAt?: Date };
