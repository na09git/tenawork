-- Migration: Phase 5 AI Governance (Versioned Scoring Configs & Append-Only Simulations)

CREATE TABLE IF NOT EXISTS ai_engine_configs (
  id                           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  version_number               INTEGER NOT NULL UNIQUE,
  name                         VARCHAR(150) NOT NULL,
  status                       VARCHAR(20) NOT NULL DEFAULT 'draft'
                               CHECK (status IN ('draft', 'simulated', 'published', 'archived')),
  model_key                    VARCHAR(40) NOT NULL DEFAULT 'weighted_rule_v1'
                               CHECK (model_key IN ('weighted_rule_v1', 'strict_location_v1')),
  weights                      JSONB NOT NULL,
  base_total                   INTEGER NOT NULL CHECK (base_total = 100),
  bonus_weight                 INTEGER NOT NULL CHECK (bonus_weight >= 0 AND bonus_weight <= 15),
  config_hash                  VARCHAR(64) NOT NULL,
  simulation_hash              VARCHAR(64) NULL,
  last_simulated_at            TIMESTAMPTZ NULL,
  last_simulation_summary      JSONB NULL,
  created_by_admin_id          UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  created_by_email             VARCHAR(255) NULL,
  approved_by_admin_id         UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  approved_by_email            VARCHAR(255) NULL,
  approved_at                  TIMESTAMPTZ NULL,
  published_by_admin_id        UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  published_by_email           VARCHAR(255) NULL,
  published_at                 TIMESTAMPTZ NULL,
  rolled_back_from_version_id  UUID NULL REFERENCES ai_engine_configs(id),
  reason                       TEXT NOT NULL,
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ai_config_required_weights CHECK (
    weights ?& ARRAY[
      'location',
      'salary',
      'work_type',
      'work_mode',
      'institution_type',
      'languages',
      'health_priorities',
      'culture',
      'free_text_bonus'
    ]
  ),
  CONSTRAINT chk_ai_config_no_protected_attributes CHECK (
    NOT (
      weights ?| ARRAY[
        'gender',
        'sex',
        'age',
        'date_of_birth',
        'dob',
        'birth_date',
        'ethnicity',
        'race',
        'religion',
        'marital_status',
        'disability',
        'nationality',
        'national_id',
        'tin_number',
        'license_number',
        'religion_preference'
      ]
    )
  )
);

-- Enforce at most one published config row at any point in time
CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_engine_single_published
  ON ai_engine_configs ((status))
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_ai_engine_configs_status_version
  ON ai_engine_configs(status, version_number DESC);

-- Append-only simulation run history
CREATE TABLE IF NOT EXISTS ai_simulation_runs (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  config_id           UUID NOT NULL REFERENCES ai_engine_configs(id),
  config_version      INTEGER NOT NULL,
  config_hash         VARCHAR(64) NOT NULL,
  model_key           VARCHAR(40) NOT NULL,
  sample_size         INTEGER NOT NULL,
  metrics             JSONB NOT NULL,
  results_preview     JSONB NOT NULL,
  created_by_admin_id UUID NULL,
  created_by_email    VARCHAR(255) NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_simulation_runs_config
  ON ai_simulation_runs(config_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_ai_simulation_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'ai_simulation_runs is append-only; UPDATE, DELETE, and TRUNCATE are forbidden';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ai_simulation_runs_no_update_delete ON ai_simulation_runs;
CREATE TRIGGER trg_ai_simulation_runs_no_update_delete
  BEFORE UPDATE OR DELETE ON ai_simulation_runs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_ai_simulation_mutation();

DROP TRIGGER IF EXISTS trg_ai_simulation_runs_no_truncate ON ai_simulation_runs;
CREATE TRIGGER trg_ai_simulation_runs_no_truncate
  BEFORE TRUNCATE ON ai_simulation_runs
  FOR EACH STATEMENT
  EXECUTE FUNCTION prevent_ai_simulation_mutation();

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE ai_simulation_runs FROM PUBLIC;
DO $$
BEGIN
  EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE ai_simulation_runs FROM %I', current_user);
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Idempotent seed of v1 matching baseline scorer.py weights (8 base factors = 100 + bonus 5).
-- Never overwrites admin edits or versions created later.
INSERT INTO ai_engine_configs (
  version_number,
  name,
  status,
  model_key,
  weights,
  base_total,
  bonus_weight,
  config_hash,
  published_at,
  reason
)
SELECT
  1,
  'Baseline Rule Scorer v1',
  'published',
  'weighted_rule_v1',
  '{
    "location": 25,
    "salary": 20,
    "work_type": 10,
    "work_mode": 10,
    "institution_type": 10,
    "languages": 10,
    "health_priorities": 10,
    "culture": 5,
    "free_text_bonus": 5
  }'::jsonb,
  100,
  5,
  'efe2cc771f6dcc4d94a7bcf8a7abf3a35793941df6d04ab04ed95c96032c5d94',
  NOW(),
  'Initial seeded baseline scoring configuration matching scorer.py defaults'
WHERE NOT EXISTS (
  SELECT 1 FROM ai_engine_configs WHERE version_number = 1
);
