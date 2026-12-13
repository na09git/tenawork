-- Migration: Create saved_jobs table for Employee bookmarks
-- Uses uuid_generate_v4() matching users and jobs tables.

CREATE TABLE IF NOT EXISTS saved_jobs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  professional_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id          UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_saved_job UNIQUE (professional_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_jobs_prof_id ON saved_jobs(professional_id);
