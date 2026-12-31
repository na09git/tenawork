-- Baseline schema for a fresh TenaWork database.
-- This file only creates missing objects or adds nullable/defaulted columns;
-- it can also be used to bootstrap an existing database without dropping data.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'user_role' AND n.nspname = current_schema()
  ) THEN
    CREATE TYPE user_role AS ENUM ('EMPLOYEE', 'EMPLOYER', 'ADMIN');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS users (
  id                         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email                      VARCHAR(255) UNIQUE NOT NULL,
  full_name                  VARCHAR(255),
  photo                      TEXT,
  password                   VARCHAR(255) NOT NULL,
  password_reset_token       TEXT,
  password_reset_token_expiry TIMESTAMPTZ,
  role                       user_role NOT NULL DEFAULT 'EMPLOYEE',
  is_email_verified          BOOLEAN NOT NULL DEFAULT FALSE,
  email_verification_code    VARCHAR(10),
  email_verification_expires TIMESTAMPTZ,
  created_at                 TIMESTAMP DEFAULT NOW(),
  updated_at                 TIMESTAMP DEFAULT NOW()
);

-- Existing installations predate full_name; adding it is safe and preserves rows.
ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_token_expiry TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS employee_profiles (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id               UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profession            VARCHAR(120),
  highest_qualification VARCHAR(120),
  clinical_specialty    VARCHAR(120),
  years_experience      NUMERIC(4,1) CHECK (years_experience >= 0),
  professional_license  VARCHAR(150),
  certifications        TEXT[],
  location              VARCHAR(255),
  willing_to_relocate   BOOLEAN NOT NULL DEFAULT FALSE,
  work_type             VARCHAR(100),
  preferred_shifts      VARCHAR(100),
  work_mode             VARCHAR(100),
  salary_min            NUMERIC,
  salary_max            NUMERIC,
  institution_type      VARCHAR(100),
  languages             TEXT[],
  culture               VARCHAR(100),
  health_priorities     TEXT[],
  free_text             TEXT,
  is_complete           BOOLEAN NOT NULL DEFAULT FALSE,
  created_at            TIMESTAMP DEFAULT NOW(),
  updated_at            TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employer_profiles (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name      VARCHAR(255),
  location          VARCHAR(255),
  institution_type  VARCHAR(100),
  created_at        TIMESTAMP DEFAULT NOW(),
  updated_at        TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jobs (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employer_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title             VARCHAR(255) NOT NULL,
  location          VARCHAR(255) NOT NULL,
  city              VARCHAR(100),
  lng               DOUBLE PRECISION,
  lat               DOUBLE PRECISION,
  work_type         VARCHAR(100) NOT NULL,
  work_mode         VARCHAR(100),
  salary_min        NUMERIC NOT NULL,
  salary_max        NUMERIC NOT NULL,
  institution_type  VARCHAR(100) NOT NULL,
  languages         TEXT[],
  culture           VARCHAR(100),
  health_priorities TEXT[],
  description       TEXT,
  is_active         BOOLEAN DEFAULT TRUE,
  created_at        TIMESTAMP DEFAULT NOW(),
  updated_at        TIMESTAMP DEFAULT NOW()
);

-- Applications use VARCHAR status in the current API. This supports HIRED
-- without relying on a legacy enum that is absent from supported schemas.
CREATE TABLE IF NOT EXISTS applications (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id          UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  professional_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cover_letter    TEXT,
  status          VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  applied_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_application_per_job UNIQUE (job_id, professional_id)
);

CREATE TABLE IF NOT EXISTS dismissed_matches (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id     UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_dismissed_match UNIQUE (user_id, job_id)
);

CREATE TABLE IF NOT EXISTS conversations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  candidate_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id          UUID REFERENCES jobs(id) ON DELETE SET NULL,
  last_message_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role     TEXT NOT NULL CHECK (sender_role IN ('employer', 'candidate')),
  body            TEXT NOT NULL CHECK (char_length(body) > 0),
  read_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_prof_id ON applications(professional_id);
CREATE INDEX IF NOT EXISTS idx_dismissed_matches_user_id ON dismissed_matches(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_employer_id ON conversations(employer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_candidate_id ON conversations(candidate_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
