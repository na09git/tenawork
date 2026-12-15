-- Migration: Phase 1 Admin Roles & Append-Only Audit Logs

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS admin_role VARCHAR(40) NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_admin_role'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT chk_users_admin_role CHECK (
        admin_role IS NULL
        OR (
          role = 'ADMIN'
          AND admin_role IN (
            'credentialing_reviewer',
            'support',
            'ai_governance',
            'super_admin'
          )
        )
      );
  END IF;
END $$;

-- Backfill existing ADMIN accounts to 'super_admin' so existing admins retain access;
-- newly created ADMIN accounts leave admin_role NULL (fail closed).
UPDATE users
SET admin_role = 'super_admin'
WHERE role = 'ADMIN' AND admin_role IS NULL;

CREATE TABLE IF NOT EXISTS audit_logs (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id     UUID NULL,
  actor_email  VARCHAR(255) NULL,
  actor_role   VARCHAR(30) NOT NULL,
  admin_role   VARCHAR(40) NULL,
  action       VARCHAR(120) NOT NULL,
  target_type  VARCHAR(80) NOT NULL,
  target_id    VARCHAR(120) NOT NULL,
  before_value JSONB NULL,
  after_value  JSONB NULL,
  reason       TEXT NULL,
  ip_address   VARCHAR(64) NULL,
  session_id   VARCHAR(120) NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Keep audit_logs.actor_id immutable (ON DELETE SET NULL would clash with append-only trigger)
ALTER TABLE audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_actor_id_fkey;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id
  ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action
  ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target
  ON audit_logs(target_type, target_id);

-- Enforce append-only immutability at DB level (trigger + privilege revocation)
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only; UPDATE, DELETE, and TRUNCATE are forbidden';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_no_update_delete ON audit_logs;
CREATE TRIGGER trg_audit_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_audit_logs_no_truncate ON audit_logs;
CREATE TRIGGER trg_audit_logs_no_truncate
  BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT
  EXECUTE FUNCTION prevent_audit_log_mutation();

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs FROM PUBLIC;
DO $$
BEGIN
  EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs FROM %I', current_user);
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
