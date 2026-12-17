-- ACTION: CREATE
-- FILE: database/schema.sql

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enum for roles
CREATE TYPE user_role AS ENUM ('EMPLOYEE', 'EMPLOYER', 'ADMIN');

-- Users table
CREATE TABLE users (
  id                         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email                      VARCHAR(255) UNIQUE NOT NULL,
  photo                      TEXT,
  password                   VARCHAR(255) NOT NULL,
  role                       user_role NOT NULL DEFAULT 'EMPLOYEE',
  is_email_verified          BOOLEAN NOT NULL DEFAULT FALSE,
  email_verification_code    VARCHAR(10),
  email_verification_expires TIMESTAMPTZ,
  created_at                 TIMESTAMP DEFAULT NOW(),
  updated_at                 TIMESTAMP DEFAULT NOW()
);

-- Employee profiles
CREATE TABLE employee_profiles (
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
  verification_status   VARCHAR(20) NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
  license_number        VARCHAR(100),
  license_expiry_date   DATE,
  license_document_url  TEXT,
  degree_document_url   TEXT,
  verification_notes    TEXT,
  verified_at           TIMESTAMPTZ,
  created_at            TIMESTAMP DEFAULT NOW(),
  updated_at            TIMESTAMP DEFAULT NOW()
);

-- Employer profiles
CREATE TABLE employer_profiles (
  id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                 UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name            VARCHAR(255),
  location                VARCHAR(255),
  institution_type        VARCHAR(100),
  verification_status     VARCHAR(20) NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
  facility_license_number VARCHAR(100),
  tin_number              VARCHAR(50),
  license_document_url    TEXT,
  verification_notes      TEXT,
  verified_at             TIMESTAMPTZ,
  created_at              TIMESTAMP DEFAULT NOW(),
  updated_at              TIMESTAMP DEFAULT NOW()
);

-- Jobs table
CREATE TABLE jobs (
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

-- Saved jobs
CREATE TABLE saved_jobs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  professional_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id          UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_saved_job UNIQUE (professional_id, job_id)
);

CREATE INDEX idx_saved_jobs_prof_id ON saved_jobs(professional_id);
