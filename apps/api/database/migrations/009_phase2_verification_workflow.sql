-- Migration: Phase 2 Credential Verification State Machine, Locking, SLA, Expiry & Notifications

-- 1. Drop legacy status check constraints before normalizing status values
ALTER TABLE employee_profiles
  DROP CONSTRAINT IF EXISTS chk_employee_verification_status;

ALTER TABLE employer_profiles
  DROP CONSTRAINT IF EXISTS chk_employer_verification_status;

-- 2. Migrate legacy statuses to canonical Phase 2 state machine values
UPDATE employee_profiles
SET verification_status = CASE verification_status
  WHEN 'pending' THEN 'submitted'
  WHEN 'verified' THEN 'approved'
  ELSE verification_status
END
WHERE verification_status IN ('pending', 'verified');

UPDATE employer_profiles
SET verification_status = CASE verification_status
  WHEN 'pending' THEN 'submitted'
  WHEN 'verified' THEN 'approved'
  ELSE verification_status
END
WHERE verification_status IN ('pending', 'verified');

-- 3. Add workflow, locking, SLA, structured rejection reason code & expiry tracking columns
ALTER TABLE employee_profiles
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS claimed_by_admin_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS claim_expires_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS rejection_reason_code VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS expiry_notified_at TIMESTAMPTZ NULL;

ALTER TABLE employer_profiles
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS claimed_by_admin_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS claim_expires_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS rejection_reason_code VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS expiry_notified_at TIMESTAMPTZ NULL;

-- Backfill submitted_at for previously submitted/reviewed profiles
UPDATE employee_profiles
SET submitted_at = COALESCE(updated_at, created_at, NOW())
WHERE submitted_at IS NULL
  AND verification_status <> 'unverified';

UPDATE employer_profiles
SET submitted_at = COALESCE(updated_at, created_at, NOW())
WHERE submitted_at IS NULL
  AND verification_status <> 'unverified';

-- 4. Enforce Phase 2 verification state machine values
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_employee_verification_status'
      AND conrelid = 'employee_profiles'::regclass
  ) THEN
    ALTER TABLE employee_profiles
      ADD CONSTRAINT chk_employee_verification_status
      CHECK (
        verification_status IN (
          'unverified', 'submitted', 'in_review', 'approved', 'rejected',
          'needs_more_info', 'expired'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_employer_verification_status'
      AND conrelid = 'employer_profiles'::regclass
  ) THEN
    ALTER TABLE employer_profiles
      ADD CONSTRAINT chk_employer_verification_status
      CHECK (
        verification_status IN (
          'unverified', 'submitted', 'in_review', 'approved', 'rejected',
          'needs_more_info', 'expired'
        )
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_employee_verif_status_submitted
  ON employee_profiles(verification_status, submitted_at ASC);

CREATE INDEX IF NOT EXISTS idx_employer_verif_status_submitted
  ON employer_profiles(verification_status, submitted_at ASC);

CREATE INDEX IF NOT EXISTS idx_employee_claim_expires
  ON employee_profiles(claim_expires_at)
  WHERE claimed_by_admin_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_employer_claim_expires
  ON employer_profiles(claim_expires_at)
  WHERE claimed_by_admin_id IS NOT NULL;

-- 5. Notifications table for clinician/facility verification status updates & expiry alerts
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(64) NOT NULL DEFAULT 'system',
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  link TEXT NULL,
  metadata JSONB NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications(user_id, created_at DESC);
