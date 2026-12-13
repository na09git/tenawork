-- Migration: Extend employee_profiles with Preference Wizard fields
-- Review before executing against your PostgreSQL database.

ALTER TABLE employee_profiles
  ADD COLUMN IF NOT EXISTS profession VARCHAR(120),
  ADD COLUMN IF NOT EXISTS highest_qualification VARCHAR(120),
  ADD COLUMN IF NOT EXISTS clinical_specialty VARCHAR(120),
  ADD COLUMN IF NOT EXISTS years_experience NUMERIC(4,1) CHECK (years_experience >= 0),
  ADD COLUMN IF NOT EXISTS professional_license VARCHAR(150),
  ADD COLUMN IF NOT EXISTS certifications TEXT[],
  ADD COLUMN IF NOT EXISTS preferred_shifts VARCHAR(100),
  ADD COLUMN IF NOT EXISTS work_mode VARCHAR(100),
  ADD COLUMN IF NOT EXISTS willing_to_relocate BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_complete BOOLEAN NOT NULL DEFAULT FALSE;
