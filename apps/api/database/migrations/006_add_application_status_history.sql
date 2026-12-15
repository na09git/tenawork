-- Migration: Track status change timestamps/history on applications
-- Safe to re-run (idempotent) without breaking existing rows.

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS status_history JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE applications
SET status_history = jsonb_build_array(
  jsonb_build_object(
    'status', status,
    'changedAt', COALESCE(updated_at, applied_at, NOW())
  )
)
WHERE status_history = '[]'::jsonb;
