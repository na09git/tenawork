-- Migration: Add email verification, credential verification, and onboarding status columns
-- Safe to re-run (idempotent) without altering existing rows.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_verification_code VARCHAR(10),
  ADD COLUMN IF NOT EXISTS email_verification_expires TIMESTAMPTZ;

ALTER TABLE employee_profiles
  ADD COLUMN IF NOT EXISTS verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS license_number VARCHAR(100),
  ADD COLUMN IF NOT EXISTS license_expiry_date DATE,
  ADD COLUMN IF NOT EXISTS license_document_url TEXT,
  ADD COLUMN IF NOT EXISTS degree_document_url TEXT,
  ADD COLUMN IF NOT EXISTS verification_notes TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_employee_verification_status'
  ) THEN
    ALTER TABLE employee_profiles
      ADD CONSTRAINT chk_employee_verification_status
      CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected'));
  END IF;
END $$;

ALTER TABLE employer_profiles
  ADD COLUMN IF NOT EXISTS verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS facility_license_number VARCHAR(100),
  ADD COLUMN IF NOT EXISTS tin_number VARCHAR(50),
  ADD COLUMN IF NOT EXISTS license_document_url TEXT,
  ADD COLUMN IF NOT EXISTS verification_notes TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_employer_verification_status'
  ) THEN
    ALTER TABLE employer_profiles
      ADD CONSTRAINT chk_employer_verification_status
      CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_employee_profiles_verification_status
  ON employee_profiles(verification_status);

CREATE INDEX IF NOT EXISTS idx_employer_profiles_verification_status
  ON employer_profiles(verification_status);
