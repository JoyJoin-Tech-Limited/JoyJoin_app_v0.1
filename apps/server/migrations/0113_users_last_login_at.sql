-- Phase 2 最近登录 (2026-12-08)
--
-- Nullable on purpose: there is no trustworthy historical login timestamp for
-- existing users, so legacy rows stay NULL and the admin UI renders 未知.
-- The writer (`usersRepo.recordUserLastLogin`) updates only this column on a
-- successful login; `updated_at` remains a profile-write timestamp.

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at timestamp;

CREATE INDEX IF NOT EXISTS idx_users_last_login_at
  ON users (last_login_at DESC NULLS LAST);
