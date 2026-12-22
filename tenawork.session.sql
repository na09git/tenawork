-- ALTER TABLE jobs
--   ADD COLUMN IF NOT EXISTS city VARCHAR(100),
--   ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION,
--   ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;

-- -- Backfill city from existing location values if needed
-- UPDATE jobs SET city = TRIM(location) WHERE city IS NULL AND location IS NOT NULL;

-- CREATE INDEX IF NOT EXISTS idx_jobs_city_lower ON jobs (LOWER(TRIM(city))) WHERE is_active = true;
-- CREATE INDEX IF NOT EXISTS idx_jobs_lat_lng ON jobs (lat, lng) WHERE is_active = true;


-- UPDATE users
-- SET email = 'tests@example.com',
--     password = '$2b$10$7H2tLZvmTe.0tCnf6rrt8OfjBndwEqeaBsl26PCLptDabUBkdUzK.'
-- WHERE id = '2fec841c-5695-4bc6-beb0-91e7ea5f299d';




-- ALTER TABLE users
--   ADD COLUMN photo TEXT,
--   ADD COLUMN password_reset_token TEXT,
--   ADD COLUMN password_reset_token_expiry TIMESTAMPTZ;


-- SELECT * FROM users
-- SELECT id, email, role, LEFT(password, 10) AS hash_prefix
-- FROM users
-- WHERE id = '2fec841c-5695-4bc6-beb0-91e7ea5f299d';

DELETE FROM users
WHERE LOWER(TRIM(email)) = LOWER('learner3230@gmail.com');
