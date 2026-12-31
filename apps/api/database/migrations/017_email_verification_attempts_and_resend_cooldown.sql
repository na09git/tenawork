ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verification_attempts SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS email_verification_sent_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_users_email_verification_attempts'
      AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT chk_users_email_verification_attempts
      CHECK (email_verification_attempts BETWEEN 0 AND 5);
  END IF;
END $$;
