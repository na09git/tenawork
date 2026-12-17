-- Store profile photo URLs returned by the auth photo upload flow.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS photo TEXT;
