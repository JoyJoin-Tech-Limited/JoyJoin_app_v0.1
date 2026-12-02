-- 0109: make event-linked XP awards idempotent.
--
-- awardXPAndCoins() is now wired into the completion sweep, which retries on
-- every hourly tick. Without a uniqueness guard, a retried sweep would pay the
-- same user twice for the same event. The index covers only rows that carry a
-- related_event_id, so registrations / streaks / feedback (which may legitimately
-- repeat without an event) are unaffected.
--
-- Code path: apps/server/src/gamificationService.ts (ON CONFLICT DO NOTHING).

CREATE UNIQUE INDEX IF NOT EXISTS xp_transactions_user_type_event_uidx
  ON xp_transactions (user_id, transaction_type, related_event_id)
  WHERE related_event_id IS NOT NULL;
