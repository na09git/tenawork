ALTER TYPE application_status ADD VALUE IF NOT EXISTS 'HIRED';

CREATE INDEX IF NOT EXISTS idx_applications_professional_status
  ON applications (professional_id, status);
