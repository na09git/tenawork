-- Migration: Phase 3 User Directory, Suspension, Read-Only Billing & Support Preview Sessions

-- 1. Account suspension & read-only subscription metadata on users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS suspended_reason TEXT NULL,
  ADD COLUMN IF NOT EXISTS suspended_by_admin_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subscription_tier VARCHAR(40) NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(30) NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS subscription_current_period_end TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_users_is_suspended
  ON users(is_suspended);

-- 2. Read-only Support Preview ("View As") session log
CREATE TABLE IF NOT EXISTS admin_impersonation_sessions (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_role    VARCHAR(30) NOT NULL,
  mode           VARCHAR(20) NOT NULL DEFAULT 'read_only',
  reason         TEXT NOT NULL,
  started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at     TIMESTAMPTZ NOT NULL,
  ended_at       TIMESTAMPTZ NULL,
  ended_reason   VARCHAR(60) NULL
);

CREATE INDEX IF NOT EXISTS idx_impersonation_admin_expires
  ON admin_impersonation_sessions(admin_user_id, expires_at);
