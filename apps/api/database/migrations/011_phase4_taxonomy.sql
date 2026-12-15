-- Migration: Phase 4 Taxonomy Terms, Synonyms, Usage Rewrites & Append-Only Version History

-- 1. Canonical taxonomy terms (never hard-deleted; use deprecated / merged)
CREATE TABLE IF NOT EXISTS taxonomy_terms (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category            VARCHAR(30) NOT NULL CHECK (category IN ('specialty', 'license_type', 'language')),
  slug                VARCHAR(140) NOT NULL,
  name                VARCHAR(150) NOT NULL,
  synonyms            TEXT[] NOT NULL DEFAULT '{}',
  status              VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deprecated', 'merged')),
  merged_into_id      UUID NULL REFERENCES taxonomy_terms(id),
  version             INTEGER NOT NULL DEFAULT 1,
  created_by_admin_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  updated_by_admin_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_taxonomy_category_slug UNIQUE (category, slug)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_taxonomy_category_lower_name
  ON taxonomy_terms(category, LOWER(TRIM(name)));

CREATE INDEX IF NOT EXISTS idx_taxonomy_category_status
  ON taxonomy_terms(category, status);

-- 2. Append-only version history for diff views & auditability
CREATE TABLE IF NOT EXISTS taxonomy_versions (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  term_id             UUID NOT NULL REFERENCES taxonomy_terms(id),
  version             INTEGER NOT NULL,
  action              VARCHAR(40) NOT NULL CHECK (action IN ('created', 'updated', 'deprecated', 'reactivated', 'merged')),
  before_value        JSONB NULL,
  after_value         JSONB NOT NULL,
  reason              TEXT NOT NULL,
  changed_by_admin_id UUID NULL,
  changed_by_email    VARCHAR(255) NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_taxonomy_versions_term_version
  ON taxonomy_versions(term_id, version DESC);

-- Enforce append-only immutability on taxonomy_versions
CREATE OR REPLACE FUNCTION prevent_taxonomy_version_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'taxonomy_versions is append-only; UPDATE, DELETE, and TRUNCATE are forbidden';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_taxonomy_versions_no_update_delete ON taxonomy_versions;
CREATE TRIGGER trg_taxonomy_versions_no_update_delete
  BEFORE UPDATE OR DELETE ON taxonomy_versions
  FOR EACH ROW
  EXECUTE FUNCTION prevent_taxonomy_version_mutation();

DROP TRIGGER IF EXISTS trg_taxonomy_versions_no_truncate ON taxonomy_versions;
CREATE TRIGGER trg_taxonomy_versions_no_truncate
  BEFORE TRUNCATE ON taxonomy_versions
  FOR EACH STATEMENT
  EXECUTE FUNCTION prevent_taxonomy_version_mutation();

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE taxonomy_versions FROM PUBLIC;
DO $$
BEGIN
  EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE taxonomy_versions FROM %I', current_user);
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 3. Idempotent seed from existing preferenceOptions.js values (never overwrites admin edits)
WITH seeded_source(category, slug, name, synonyms) AS (
  VALUES
    -- Specialties (CLINICAL_SPECIALTY_OPTIONS)
    ('specialty', 'adult-intensive-care', 'Adult intensive care', ARRAY['ICU', 'Adult ICU']::text[]),
    ('specialty', 'primary-care', 'Primary care', ARRAY['OPD', 'General Practice']::text[]),
    ('specialty', 'pediatrics', 'Pediatrics', ARRAY['Paediatrics', 'Child Health']::text[]),
    ('specialty', 'maternal-health', 'Maternal health', ARRAY['OB/GYN', 'Maternity']::text[]),
    ('specialty', 'surgery', 'Surgery', ARRAY['Surgical']::text[]),
    ('specialty', 'emergency-medicine', 'Emergency medicine', ARRAY['ER', 'Emergency']::text[]),
    ('specialty', 'cardiology', 'Cardiology', ARRAY['Cardiac Care']::text[]),
    ('specialty', 'infectious-diseases', 'Infectious diseases', ARRAY['ID']::text[]),
    ('specialty', 'laboratory-diagnostics', 'Laboratory & diagnostics', ARRAY['Lab', 'Diagnostics']::text[]),
    ('specialty', 'pharmacy', 'Pharmacy', ARRAY['Clinical Pharmacy']::text[]),

    -- License Types (LICENSE_OPTIONS -> mapped to employee_profiles.professional_license)
    ('license_type', 'ethiopia-rn-license-current', 'Ethiopia RN license · Current', ARRAY['RN', 'Registered Nurse License']::text[]),
    ('license_type', 'ethiopia-medical-license-current', 'Ethiopia Medical license · Current', ARRAY['MD License', 'Medical Practitioner License']::text[]),
    ('license_type', 'ethiopia-midwifery-license-current', 'Ethiopia Midwifery license · Current', ARRAY['RM', 'Midwife License']::text[]),
    ('license_type', 'ethiopia-pharmacy-license-current', 'Ethiopia Pharmacy license · Current', ARRAY['RPh', 'Pharmacist License']::text[]),
    ('license_type', 'ethiopia-allied-health-license-current', 'Ethiopia Allied Health license · Current', ARRAY['Allied Health']::text[]),
    ('license_type', 'pending-renewal', 'Pending renewal', ARRAY[]::text[]),
    ('license_type', 'in-progress', 'In progress', ARRAY[]::text[]),

    -- Languages (LANGUAGE_OPTIONS)
    ('language', 'amharic', 'Amharic', ARRAY['am']::text[]),
    ('language', 'english', 'English', ARRAY['en']::text[]),
    ('language', 'oromo', 'Oromo', ARRAY['Afaan Oromo', 'Oromiffa', 'om']::text[]),
    ('language', 'tigrinya', 'Tigrinya', ARRAY['ti']::text[]),
    ('language', 'somali', 'Somali', ARRAY['so']::text[])
),
inserted_terms AS (
  INSERT INTO taxonomy_terms (category, slug, name, synonyms, status, version)
  SELECT s.category, s.slug, s.name, s.synonyms, 'active', 1
  FROM seeded_source s
  WHERE NOT EXISTS (
    SELECT 1 FROM taxonomy_terms t
    WHERE t.category = s.category
      AND (t.slug = s.slug OR LOWER(TRIM(t.name)) = LOWER(TRIM(s.name)))
  )
  ON CONFLICT (category, slug) DO NOTHING
  RETURNING id, category, slug, name, synonyms, status, version
)
INSERT INTO taxonomy_versions (
  term_id, version, action, before_value, after_value, reason, changed_by_email
)
SELECT
  it.id,
  1,
  'created',
  NULL,
  jsonb_build_object(
    'category', it.category,
    'slug', it.slug,
    'name', it.name,
    'synonyms', to_jsonb(it.synonyms),
    'status', it.status,
    'version', it.version
  ),
  'Initial taxonomy baseline seeded from preferenceOptions',
  'system-seed'
FROM inserted_terms it;
