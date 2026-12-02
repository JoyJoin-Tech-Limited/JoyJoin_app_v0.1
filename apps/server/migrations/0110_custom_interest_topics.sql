-- 0110_custom_interest_topics.sql
-- Wave C: user-authored interests outside the fixed taxonomy.
-- Idempotent: safe to re-run against staging/production before deploy.

CREATE TABLE IF NOT EXISTS custom_interest_topics (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(200) NOT NULL,
  label VARCHAR(32) NOT NULL,
  category VARCHAR(16) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  merged_into_topic_id VARCHAR REFERENCES custom_interest_topics(id) ON DELETE SET NULL,
  use_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_interest_topics_slug
  ON custom_interest_topics (slug);
CREATE INDEX IF NOT EXISTS idx_custom_interest_topics_status
  ON custom_interest_topics (status);
CREATE INDEX IF NOT EXISTS idx_custom_interest_topics_category
  ON custom_interest_topics (category);
CREATE INDEX IF NOT EXISTS idx_custom_interest_topics_merged_into
  ON custom_interest_topics (merged_into_topic_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'custom_interest_topics_status_check'
  ) THEN
    ALTER TABLE custom_interest_topics
      ADD CONSTRAINT custom_interest_topics_status_check
      CHECK (status IN ('pending', 'approved', 'merged', 'blacklisted'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'custom_interest_topics_category_check'
  ) THEN
    ALTER TABLE custom_interest_topics
      ADD CONSTRAINT custom_interest_topics_category_check
      CHECK (category IN ('food', 'play', 'sports', 'culture', 'life', 'growth'));
  END IF;
END $$;
