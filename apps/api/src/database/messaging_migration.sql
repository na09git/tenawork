-- TenaWork Messaging Migration
-- ============================================================
-- STEP 1 (run this first to clean up any broken previous attempt):
--
--   DROP TABLE IF EXISTS messages CASCADE;
--   DROP TABLE IF EXISTS conversations CASCADE;
--
-- STEP 2 — then run the rest of this file.
-- ============================================================

-- ==========================================
-- CONVERSATIONS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS conversations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    candidate_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id          UUID REFERENCES jobs(id) ON DELETE SET NULL,
    last_message_at TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- MESSAGES TABLE
-- ==========================================
-- IMPORTANT: sender_role must be TEXT (not the existing user_role enum).
-- Using VARCHAR or a CHECK constraint with the same name as an enum type
-- can cause PostgreSQL to coerce the column to the wrong type.
CREATE TABLE IF NOT EXISTS messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender_role     TEXT NOT NULL CHECK (sender_role IN ('employer', 'candidate')),
    body            TEXT NOT NULL CHECK (char_length(body) > 0),
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- INDEXES
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_conversations_employer_id  ON conversations(employer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_candidate_id ON conversations(candidate_id);
CREATE INDEX IF NOT EXISTS idx_conversations_last_msg_at  ON conversations(last_message_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id       ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_unread
    ON messages(conversation_id, sender_id) WHERE read_at IS NULL;

