-- 0112_event_recap_snapshots.sql
-- 活动回顾 snapshot (2026-12-07).
--
-- Why: the finished-table recap only lived in
-- social_icebreaker_sessions.state_json -> 'recapSnapshot' -> 'recapSummary'.
-- Sessions are tombstoned at their 6h TTL and hard-deleted 24h later, so
-- 我的足迹's 翻翻这场回顾 entry advertised an artifact that no longer existed
-- by the time anyone read the card. The snapshot is written once, at the TTL
-- sweep seam immediately before the tombstone (the same "last chance" seam
-- that already records the terminal recap phase metric).
--
-- One row per table: pool_group_id is unique. Absence is the normal case —
-- a table that never reached the recap phase has no row, and the read path
-- answers { recap: null } rather than 404.
--
-- Idempotent: safe to re-run against staging/production before deploy, and
-- the writer uses ON CONFLICT (pool_group_id) DO NOTHING so a repeated sweep
-- can never duplicate or rewrite a captured recap.

CREATE TABLE IF NOT EXISTS event_recap_snapshots (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_group_id VARCHAR NOT NULL REFERENCES event_pool_groups(id) ON DELETE CASCADE,
  event_id VARCHAR REFERENCES events(id) ON DELETE SET NULL,
  recap_headline TEXT NOT NULL,
  recap_moments JSONB NOT NULL DEFAULT '[]'::jsonb,
  recap_closing_line TEXT NOT NULL,
  -- AIGC badge payload only (AIResponseMeta.aigc). NULL means no badge: the
  -- label is fail-closed, never inferred.
  recap_aigc JSONB,
  -- Wave 3 aggregate highlights body (state.highlights), nullable.
  highlights TEXT,
  -- social_icebreaker_sessions.id the recap came from. Provenance only; never
  -- returned to clients.
  session_id VARCHAR NOT NULL,
  captured_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- Idempotency target for the writer's ON CONFLICT clause.
CREATE UNIQUE INDEX IF NOT EXISTS event_recap_snapshots_pool_group_id_uidx
  ON event_recap_snapshots (pool_group_id);

CREATE INDEX IF NOT EXISTS idx_event_recap_snapshots_event_id
  ON event_recap_snapshots (event_id);
