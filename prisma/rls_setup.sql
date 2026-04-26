-- 1. Enable RLS on all tables and FORCE them for Owners/Superusers
-- FIX 3.4: Sử dụng FORCE ROW LEVEL SECURITY để đảm bảo ngay cả DB Owner cũng bị giới hạn bởi policy
ALTER TABLE "checkpoints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "checkpoints" FORCE ROW LEVEL SECURITY;

ALTER TABLE "staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff" FORCE ROW LEVEL SECURITY;

ALTER TABLE "patrol_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "patrol_logs" FORCE ROW LEVEL SECURITY;

-- 2. Create Policies for Multi-tenancy
-- Note: We use a session variable 'app.current_tenant_id' to store the tenant context
-- Quan trọng: 'app.current_tenant_id' được inject từ Prisma middleware

-- Policies for Checkpoints
CREATE POLICY checkpoint_tenant_isolation ON "checkpoints"
FOR ALL
USING (
  tenant_id = current_setting('app.current_tenant_id', true) OR 
  current_setting('app.current_tenant_id', true) = 'SYSTEM'
)
WITH CHECK (
  tenant_id = current_setting('app.current_tenant_id', true) OR 
  current_setting('app.current_tenant_id', true) = 'SYSTEM'
);

-- Policies for Staff
CREATE POLICY staff_tenant_isolation ON "staff"
FOR ALL
USING (
  tenant_id = current_setting('app.current_tenant_id', true) OR 
  current_setting('app.current_tenant_id', true) = 'SYSTEM'
)
WITH CHECK (
  tenant_id = current_setting('app.current_tenant_id', true) OR 
  current_setting('app.current_tenant_id', true) = 'SYSTEM'
);

-- Policies for Patrol Logs
CREATE POLICY patrol_log_tenant_isolation ON "patrol_logs"
FOR ALL
USING (
  tenant_id = current_setting('app.current_tenant_id', true) OR 
  current_setting('app.current_tenant_id', true) = 'SYSTEM'
)
WITH CHECK (
  tenant_id = current_setting('app.current_tenant_id', true) OR 
  current_setting('app.current_tenant_id', true) = 'SYSTEM'
);

-- 3. Exception for System/Admin roles if necessary
-- By default, the database owner and superusers bypass RLS.
-- We can add specific policies for global dashboards if needed.
