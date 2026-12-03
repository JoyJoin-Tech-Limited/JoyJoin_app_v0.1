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

CREATE INDEX IF NOT EXISTS idx_pre_user_id
  ON payment_ritual_events (user_id);
CREATE INDEX IF NOT EXISTS idx_pre_event_type
  ON payment_ritual_events (event_type);
CREATE INDEX IF NOT EXISTS idx_pre_timestamp
  ON payment_ritual_events (timestamp);
