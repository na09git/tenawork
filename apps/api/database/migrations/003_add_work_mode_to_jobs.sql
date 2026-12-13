-- Migration: Separate work_mode (On-site, Hybrid, Remote) from work_type on jobs
-- Review before executing against production.

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS work_mode VARCHAR(100);
