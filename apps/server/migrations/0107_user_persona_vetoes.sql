-- Profession persona vetoes (P4, 2026-12-01)
-- 设计：docs/design/profession-persona-system-20261201.md §8
--
-- One row = "这不是我" on one persona claim. The grain is (user, persona_key)
-- where persona_key is the trait+band behind the sentence (`extraversion:high`),
-- not the pool and not the wording — rewording the copy must not resurrect a
-- rejected claim, and a pool-scoped key would let the same sentence return in
-- the next event.
--
-- occupation_key records what the prior matched on at veto time (canonical
-- occupation id, or `category:<id>`); it is the denominator for the operational
-- veto-rate review. It is never read by matching.
--
-- Deploy order (hard): apply before deploying code that reads/writes this table.
-- Server startup validateDbSchema() only probes the critical tables; it does NOT
-- probe this one, so a missing table here fails the first veto request (500),
-- not startup. Apply first regardless.
-- Rollback: revert application code first; the table is additive and harmless.
-- Idempotent: safe to re-run.

BEGIN;

CREATE TABLE IF NOT EXISTS user_persona_vetoes (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  user_id varchar NOT NULL,
  persona_key varchar(64) NOT NULL,
  occupation_key varchar(64),
  created_at timestamp DEFAULT now() NOT NULL
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_persona_vetoes_user_id_users_id_fk'
  ) THEN
    ALTER TABLE user_persona_vetoes
      ADD CONSTRAINT user_persona_vetoes_user_id_users_id_fk
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS user_persona_vetoes_user_persona_uidx
  ON user_persona_vetoes (user_id, persona_key);

CREATE INDEX IF NOT EXISTS idx_user_persona_vetoes_occupation
  ON user_persona_vetoes (occupation_key);

COMMIT;
