-- 0111_payment_ritual_events.sql
-- Payment Ritual V2 analytics ledger. The client gate stays off until this
-- table exists in the target environment: analytics inserts are non-fatal, so
-- a missing table would silently drop ritual events instead of failing loudly.
-- Idempotent: safe to re-run against staging/production before deploy.

CREATE TABLE IF NOT EXISTS payment_ritual_events (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR REFERENCES users(id) ON DELETE SET NULL,
  session_id VARCHAR,
  event_type VARCHAR(80) NOT NULL,
  metadata JSONB,
  timestamp TIMESTAMP DEFAULT NOW() NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- Environments that predate this migration may already have the table from
-- db:push without the FK, in which case CREATE TABLE IF NOT EXISTS skips it.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'payment_ritual_events'::regclass
      AND conname = 'payment_ritual_events_user_id_users_id_fk'
  ) THEN
    ALTER TABLE payment_ritual_events
      ADD CONSTRAINT payment_ritual_events_user_id_users_id_fk
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_pre_user_id
  ON payment_ritual_events (user_id);
CREATE INDEX IF NOT EXISTS idx_pre_event_type
  ON payment_ritual_events (event_type);
CREATE INDEX IF NOT EXISTS idx_pre_timestamp
  ON payment_ritual_events (timestamp);
