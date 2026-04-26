import { db } from '../../core/db/prisma.js';
import bcrypt from 'bcryptjs';
async function seed() {
    console.log('🌱 Starting database synchronization and seeding...');
    const DEFAULT_TENANT_ID = 'tenant_1';
    const SUPER_ADMIN_TENANT_ID = 'tenant_system';
    const SALT_ROUNDS = 10;
    // Bọc toàn bộ trong withTenant('SYSTEM') để vượt qua FORCE RLS
    await db.withTenant('SYSTEM', async (sys) => {
        // ============================================================
        // 1. TENANTS
        // ============================================================
        await sys.tenant.upsert({
            where: { subdomain: 'admin' },
            update: {},
            create: {
                id: SUPER_ADMIN_TENANT_ID,
                name: 'SCMD Platform Admin',
                subdomain: 'admin',
                plan: 'ENTERPRISE',
                contactEmail: 'admin@scmd.pro',
                contactPhone: '0900000000',
                ownerName: 'Super Admin',
                maxEmployees: 999,
                status: 'active',
            },
        });
        console.log('✅ Tenant seeded: admin (Super Admin Platform)');
        await sys.tenant.upsert({
            where: { subdomain: 'demo' },
            update: {},
            create: {
                id: DEFAULT_TENANT_ID,
                name: 'Demo Security Company',
                subdomain: 'demo',
                plan: 'TRIAL',
                contactEmail: 'demo@example.com',
                contactPhone: '0901234567',
                ownerName: 'Nguyễn Văn A',
                maxEmployees: 10,
                status: 'active',
            },
        });
        console.log('✅ Tenant seeded: demo (Demo Security Company)');
        // ============================================================
        // 2. STAFF WITH PASSWORDS
        // ============================================================
        const superAdminHash = await bcrypt.hash('Admin@2026!', SALT_ROUNDS);
        const tenantAdminHash = await bcrypt.hash('Demo@2026!', SALT_ROUNDS);
        const guardHash = await bcrypt.hash('Guard@2026!', SALT_ROUNDS);
        await sys.staff.upsert({
            where: { username: 'admin' },
            update: { password: superAdminHash },
            create: {
                id: 'staff-super-admin',
                tenantId: SUPER_ADMIN_TENANT_ID,
                username: 'admin',
                password: superAdminHash,
                fullName: 'Super Administrator',
                role: 'super-admin',
                status: 'active',
            },
        });
        console.log('✅ Staff seeded: admin (super-admin)');
        await sys.staff.upsert({
            where: { username: 'demo_admin' },
            update: { password: tenantAdminHash },
            create: {
                id: 'staff-demo-admin',
                tenantId: DEFAULT_TENANT_ID,
                username: 'demo_admin',
                password: tenantAdminHash,
                fullName: 'Nguyễn Văn A (Quản lý)',
                role: 'tenant-admin',
                status: 'active',
            },
        });
        console.log('✅ Staff seeded: demo_admin (tenant-admin)');
        // Guard — giữ nguyên id/username từ seed gốc, bổ sung password
        const staffA = await sys.staff.upsert({
            where: { username: 'test_guard_1' },
            update: {
                fullName: 'Nguyễn Văn An',
                role: 'guard',
                password: guardHash,
            },
            create: {
                id: 'staff-an-uuid',
                tenantId: DEFAULT_TENANT_ID,
                username: 'test_guard_1',
                password: guardHash,
                fullName: 'Nguyễn Văn An',
                role: 'guard',
                status: 'active',
            },
        });
        console.log(`✅ Staff seeded: ${staffA.username} (guard)`);
        // ============================================================
        // 3. CHECKPOINTS (PostGIS Geography — giữ nguyên từ seed gốc)
        // ============================================================
        const checkpoints = [
            { id: 'checkpoint-alpha', name: 'Alpha Gate', lat: 10.762622, lng: 106.660172 },
            { id: 'checkpoint-beta', name: 'Beta Parking', lat: 10.763000, lng: 106.661000 },
        ];
        for (const cp of checkpoints) {
            await sys.$executeRawUnsafe(`
        INSERT INTO "checkpoints" (id, tenant_id, name, location, created_at, updated_at)
        VALUES (
          $1,
          $2,
          $3,
          ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
          NOW(),
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          name       = EXCLUDED.name,
          location   = EXCLUDED.location,
          updated_at = NOW();
      `, cp.id, DEFAULT_TENANT_ID, cp.name, cp.lng, // ST_MakePoint(X=Longitude, Y=Latitude)
            cp.lat);
        }
        console.log('✅ Checkpoints synchronized with PostGIS geography.');
        // ============================================================
        // 4. PATROL LOGS (giữ nguyên từ seed gốc)
        // ============================================================
        await sys.patrolLog.upsert({
            where: { id: 'sample-log-1' },
            update: {},
            create: {
                id: 'sample-log-1',
                tenantId: DEFAULT_TENANT_ID,
                staffId: staffA.id,
                checkpointId: checkpoints[0]?.id || '',
            },
        });
        console.log('✅ Initial patrol logs seeded.');
        // ============================================================
        // 5. SYSTEM CONFIG
        // ============================================================
        await sys.systemConfig.upsert({
            where: { key: 'STORAGE_CONFIG' },
            update: {},
            create: {
                key: 'STORAGE_CONFIG',
                value: {
                    provider: 'local',
                    cloudinary: { cloudName: '', apiKey: '', apiSecret: '' },
                },
            },
        });
        console.log('✅ System config initialized.');
    });
    console.log(`
╔══════════════════════════════════════════════════════╗
║        🎉 SEED HOÀN THÀNH - THÔNG TIN ĐĂNG NHẬP     ║
╠══════════════════════════════════════════════════════╣
║  SUPER ADMIN   tenantCode: admin                     ║
║    username : admin          password: Admin@2026!   ║
╠══════════════════════════════════════════════════════╣
║  TENANT ADMIN  tenantCode: demo                      ║
║    username : demo_admin     password: Demo@2026!    ║
╠══════════════════════════════════════════════════════╣
║  GUARD         tenantCode: demo                      ║
║    username : test_guard_1   password: Guard@2026!   ║
╚══════════════════════════════════════════════════════╝
`);
}
seed()
    .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await db.system().$disconnect();
});
