-- 终端步骤分布：覆盖索引（2026-12-01）
-- 服务对象：repositories/onboardingTerminalRepo.ts 的 terminalCte()
--
-- 该 CTE 的做法是「先按时间窗取一批事件，再按 (session_id, step) 分组」，
-- 读取列只有 session_id / step / event_type / timestamp 四列（user_id 已从
-- windowed 里移除：它从未被任何下游 CTE 使用，只让索引变宽）。
-- 现有索引只有单列 timestamp、(event_type, timestamp) 等，命中时间窗后仍要为
-- 每个事件回表取 step，30/90 天窗口下这是主要成本。
--
-- 列序：timestamp 在最左（范围扫描），随后三列仅为覆盖查询列，不参与过滤。
-- 因此它不会替代 0088 的 (event_type, timestamp)——后者仍服务漏斗聚合的
-- 「等值 event_type + 范围 timestamp」；两者并存，不做删除。
--
-- 部署：本文件为纯新增索引，可重复执行。新索引在旧代码上同样安全（旧代码
-- 只是用不到它），所以不需要遵循「先迁移后发版」的强顺序，但发版后才会受益。
-- Note: plain CREATE INDEX (not CONCURRENTLY) because the migration runner may
-- wrap statements in a transaction, where CONCURRENTLY is illegal. If this ever
-- needs to run against a high-volume table, apply manually with CONCURRENTLY.
CREATE INDEX IF NOT EXISTS "idx_onboarding_analytics_terminal_window"
  ON "onboarding_analytics" USING btree ("timestamp", "session_id", "step", "event_type");
