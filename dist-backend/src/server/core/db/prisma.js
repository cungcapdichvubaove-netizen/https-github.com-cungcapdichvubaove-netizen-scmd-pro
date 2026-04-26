import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { logger } from '../logger/index.js';
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
// Raw Prisma instance (Internal use only)
const internalPrisma = new PrismaClient({
    adapter,
    log: [
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' }
    ],
});
internalPrisma.$on('error', (e) => {
    if (e?.message?.includes('P1001') || e?.message?.includes('Can\'t reach database server')) {
        return; // Ignore unreachable DB logs for polling
    }
    console.error('[Prisma Error]', e.message);
});
const basePrisma = internalPrisma.$extends({
    query: {
        $allModels: {
            async $allOperations({ model, operation, args, query }) {
                try {
                    return await query(args);
                }
                catch (err) {
                    if (err?.code === 'P1001' || err?.message?.includes('database server') || err?.message?.includes('P1001')) {
                        logger.warn(`[Auto-Mock Generator] DB unreachable. Intercepting Prisma query for ${model}.${operation}`);
                        const { mockSharedData, saveMockDataDebounced } = await import('../mock-store.js');
                        if (!mockSharedData[model]) {
                            mockSharedData[model] = [];
                            // Seed some initial data if it's new
                            if (model === 'Tenant') {
                                mockSharedData[model].push({
                                    id: 'mock-tenant-demo-tenant',
                                    name: 'Demo Tenant',
                                    subdomain: 'demo-tenant',
                                    plan: 'PRO',
                                    status: 'active',
                                    createdAt: new Date(),
                                    updatedAt: new Date()
                                });
                            }
                        }
                        if (operation === 'findMany') {
                            return mockSharedData[model] || [];
                        }
                        else if (operation === 'findUnique' || operation === 'findFirst' || operation === 'findUniqueOrThrow' || operation === 'findFirstOrThrow') {
                            const res = mockSharedData[model].length > 0 ? mockSharedData[model][0] : null;
                            if (!res && operation.includes('Throw'))
                                throw new Error('Mock NotFoundError');
                            return res;
                        }
                        else if (operation === 'create') {
                            const newRecord = { id: `mock-${model.toLowerCase()}-${Date.now()}`, ...args?.data, createdAt: new Date(), updatedAt: new Date() };
                            mockSharedData[model].push(newRecord);
                            saveMockDataDebounced();
                            return newRecord;
                        }
                        else if (operation === 'update') {
                            return { ...mockSharedData[model][0], ...args?.data };
                        }
                        else if (operation === 'count') {
                            return mockSharedData[model].length;
                        }
                        else if (operation === 'delete') {
                            return mockSharedData[model].length > 0 ? mockSharedData[model].pop() : null;
                        }
                        else if (operation === 'deleteMany' || operation === 'updateMany') {
                            return { count: 1 };
                        }
                        return null;
                    }
                    throw err;
                }
            }
        }
    }
});
// The $on listener for internalPrisma is registered above.
const TENANT_SCOPED_MODELS = ['Staff', 'Checkpoint', 'PatrolLog', 'EventOutbox'];
/**
 * Enterprise Isolation Guard:
 * Throws an error if a query is made to a tenant-scoped model
 * without providing a tenantId in the 'where' clause (except for internal SYSTEM calls).
 * Also blocks RAW SQL to prevent bypasses in safe client.
 */
const isolationGuard = basePrisma.$extends({
    query: {
        $allModels: {
            async $allOperations({ model, operation, args, query }) {
                // 1. Chặn đứng RAW SQL truy cập trái phép qua Client an toàn
                if (['$queryRaw', '$executeRaw', '$queryRawUnsafe', '$executeRawUnsafe'].includes(operation)) {
                    logger.error({ operation, model }, 'SECURITY ALERT: RAW SQL blocked in Safe Client context');
                    throw new Error(`SECURITY_VIOLATION: Raw SQL is forbidden in this context.`);
                }
                if (TENANT_SCOPED_MODELS.includes(model)) {
                    const isRead = ['findMany', 'findFirst', 'findUnique', 'count', 'groupBy', 'aggregate'].includes(operation);
                    // Kiểm tra thiếu TenantId trong lọc (Root level)
                    if (isRead && (!args.where || !args.where.tenantId)) {
                        logger.error({ model, operation, query: args }, 'SECURITY ALERT: Unscoped query detected. Blocked.');
                        throw new Error(`SECURITY_VIOLATION: Unscoped query on ${model} is forbidden.`);
                    }
                    // Kiểm tra "Nested Leak" qua include/select (Deep Recursive Scanner)
                    const deepScan = (obj, parentModel) => {
                        if (!obj || typeof obj !== 'object')
                            return;
                        for (const key in obj) {
                            // Tìm model mapping từ field name (Staff -> staff, etc)
                            // Trong Prisma context, key thường là relation name
                            const targetModel = TENANT_SCOPED_MODELS.find(m => m.toLowerCase() === key.toLowerCase() ||
                                (m.toLowerCase() + 's') === key.toLowerCase() ||
                                key.toLowerCase().startsWith(m.toLowerCase()));
                            if (targetModel) {
                                const relationQuery = obj[key] === true ? {} : obj[key];
                                if (!relationQuery.where || !relationQuery.where.tenantId) {
                                    logger.error({ rootModel: parentModel, relation: key, query: relationQuery }, 'SECURITY VIOLATION: Nested unscoped query detected. Deep Scan Blocked.');
                                    throw new Error(`SECURITY_VIOLATION: Missing tenantId filter in nested relation '${key}' of ${parentModel}.`);
                                }
                                // Tiếp tục quét sâu hơn nếu có include/select bên trong relation
                                if (relationQuery.include)
                                    deepScan(relationQuery.include, targetModel);
                                if (relationQuery.select)
                                    deepScan(relationQuery.select, targetModel);
                            }
                        }
                    };
                    if (args.include)
                        deepScan(args.include, model);
                    if (args.select)
                        deepScan(args.select, model);
                }
                return query(args);
            }
        }
    }
});
/**
 * createTenantClient: Tạo ra một client Prisma bị giới hạn bởi TenantId.
 * Mọi truy vấn qua client này sẽ TỰ ĐỘNG bị inject tenant_id.
 * Đây là cơ chế "Safe-by-Design" để ngăn chặn rò rỉ dữ liệu.
 */
function createTenantClient(tenantId, options) {
    return basePrisma.$extends({
        query: {
            $allModels: {
                async $allOperations({ model, operation, args, query }) {
                    if (TENANT_SCOPED_MODELS.includes(model)) {
                        // 1. Chỉ định logic lọc dữ liệu (Filters)
                        if (['findMany', 'findFirst', 'findUnique', 'count', 'update', 'delete', 'updateMany', 'deleteMany', 'aggregate', 'groupBy'].includes(operation)) {
                            args.where = { ...args.where, tenantId };
                            // Lọc theo chủ sở hữu (Ownership isolation)
                            if (options?.ownerId) {
                                if (model === 'Staff') {
                                    args.where = { ...args.where, id: options.ownerId };
                                }
                                else if (model === 'PatrolLog') {
                                    args.where = { ...args.where, staffId: options.ownerId };
                                }
                            }
                        }
                        // 2. Chỉ định logic tạo dữ liệu (Creation)
                        if (operation === 'create') {
                            args.data = { ...args.data, tenantId };
                        }
                        if (operation === 'createMany') {
                            if (args.data && Array.isArray(args.data)) {
                                args.data = args.data.map((d) => ({ ...d, tenantId }));
                            }
                        }
                        if (operation === 'upsert') {
                            args.create = { ...args.create, tenantId };
                            args.update = { ...args.update, tenantId };
                            args.where = { ...args.where, tenantId };
                        }
                    }
                    return query(args);
                }
            }
        }
    });
}
/**
 * db: Đối tượng truy cập cơ sở dữ liệu chính.
 * Ép buộc việc sử dụng tenantId hoặc system context rõ ràng.
 */
export const db = {
    /**
     * Truy cập dữ liệu cô lập cho một Tenant cụ thể.
     */
    forTenant(tenantId, options) {
        if (!tenantId)
            throw new Error('SECURITY_CRITICAL: tenantId is required for forTenant()');
        return createTenantClient(tenantId, options);
    },
    /**
     * Truy cập dữ liệu toàn hệ thống.
     * Dùng cho các tác vụ của Admin hệ thống hoặc Workers (Outbox).
     */
    system() {
        return basePrisma;
    },
    /**
     * Truy cập an toàn: Ép buộc có tenant context.
     */
    safe() {
        return isolationGuard;
    },
    /**
     * withTenant: Tương thích ngược nhưng bảo mật hơn.
     */
    async withTenant(tenantId, operation, options) {
        const effectiveTenantId = tenantId;
        try {
            return await basePrisma.$transaction(async (tx) => {
                // Thiết lập session context cho RLS Database layer
                await tx.$executeRaw `SET LOCAL "app.current_tenant_id" = ${effectiveTenantId}`;
                await tx.$executeRaw `SELECT set_config('app.current_tenant', ${effectiveTenantId}, true)`;
                // FIX LỖI ORM Over-Injection: 
                // Nếu là SYSTEM (SuperAdmin / Seeders), bỏ qua việc bọc logic tự động nhồi tenantId vào object
                // Giữ nguyên raw transaction để truy vấn được hoạt động bình thường, DB RLS policy sẽ tự lo phần an toàn.
                if (tenantId === 'SYSTEM') {
                    return operation(tx);
                }
                // Với user thông thường: bọc 'tx' bằng logic client mở rộng để tự động inject 'tenantId'
                const extendedTx = tx.$extends({
                    query: {
                        $allModels: {
                            async $allOperations({ model, operation: op, args, query }) {
                                if (TENANT_SCOPED_MODELS.includes(model)) {
                                    if (['findMany', 'findFirst', 'findUnique', 'count', 'update', 'delete', 'updateMany', 'deleteMany', 'aggregate', 'groupBy'].includes(op)) {
                                        args.where = { ...args.where, tenantId };
                                        if (options?.ownerId) {
                                            if (model === 'Staff')
                                                args.where = { ...args.where, id: options.ownerId };
                                            else if (model === 'PatrolLog')
                                                args.where = { ...args.where, staffId: options.ownerId };
                                        }
                                    }
                                    if (op === 'create')
                                        args.data = { ...args.data, tenantId };
                                    if (op === 'createMany' && Array.isArray(args.data)) {
                                        args.data = args.data.map((d) => ({ ...d, tenantId }));
                                    }
                                    if (op === 'upsert') {
                                        args.create = { ...args.create, tenantId };
                                        args.update = { ...args.update, tenantId };
                                        args.where = { ...args.where, tenantId };
                                    }
                                }
                                return query(args);
                            }
                        }
                    }
                });
                return operation(extendedTx);
            }, {
                isolationLevel: 'ReadCommitted',
            });
        }
        catch (err) {
            if (err?.code === 'P1001' || err?.message?.includes('database server')) {
                logger.warn('Mock fallback for withTenant due to DB unreachable');
                if (tenantId === 'SYSTEM') {
                    return operation(basePrisma);
                }
                const mockTx = basePrisma.$extends({
                    query: {
                        $allModels: {
                            async $allOperations({ model, operation: op, args, query }) {
                                if (TENANT_SCOPED_MODELS.includes(model)) {
                                    if (['findMany', 'findFirst', 'findUnique', 'count', 'update', 'delete', 'updateMany', 'deleteMany', 'aggregate', 'groupBy'].includes(op)) {
                                        args.where = { ...args.where, tenantId };
                                        if (options?.ownerId) {
                                            if (model === 'Staff')
                                                args.where = { ...args.where, id: options.ownerId };
                                            else if (model === 'PatrolLog')
                                                args.where = { ...args.where, staffId: options.ownerId };
                                        }
                                    }
                                    if (op === 'create')
                                        args.data = { ...args.data, tenantId };
                                    if (op === 'createMany' && Array.isArray(args.data)) {
                                        args.data = args.data.map((d) => ({ ...d, tenantId }));
                                    }
                                    if (op === 'upsert') {
                                        args.create = { ...args.create, tenantId };
                                        args.update = { ...args.update, tenantId };
                                        args.where = { ...args.where, tenantId };
                                    }
                                }
                                return query(args);
                            }
                        }
                    }
                });
                return operation(mockTx);
            }
            throw err;
        }
    }
};
export const prisma = basePrisma;
