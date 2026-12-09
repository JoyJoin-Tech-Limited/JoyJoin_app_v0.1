# 用户管理分类与排序（2026-12-08）

## 1. 问题

运营在「用户管理」页只能按账号状态（全部 / 新注册 / 已封禁 / 卡壳）看人，无法回答四个日常问题：

1. 谁做完了性格测试但还没报过名？
2. 谁刚注册？谁很久没来了？
3. 谁真的成过局？
4. 谁成局了多次（复购）？

原始需求把「人群」和「排序」混在一起。本方案把它们拆成两条轴：**分类 tab 决定看哪群人，排序控件决定这群人怎么排**。分类是视图，不是互斥分区——复购是参加过活动的子集，所以 tab 人数不能相加等于全部。

## 2. 页面信息架构

- 一个 `h1`：用户管理。副标题：查看和管理所有用户账户。
- 搜索行：搜索框 + 筛选按钮。
- 分类行：`[全部] [新注册] [测完未报名] [参加过活动] [复购]` 在左；`卡壳用户 →` 作为右侧独立文字入口，不使用 tab 样式。
- 筛选面板：城市 / 资料完整度 / 账号状态（全部 / 仅已封禁）。卡壳视图只显示时间窗口与停在哪一步。
- 结果栏：当前分类 · 共 N 人 · 当前排序；新注册额外显示时间窗口选择；已封禁/搜索以可清除 chip 呈现；右侧常驻排序下拉。
- 列表：3 列卡片，每张卡片最多一个强调事实行。分页 20/页。

`卡壳用户` 保留 `?status=stuck` 深链与仪表盘/行动队列跳转，但它的数据来自 `GET /api/admin/users/stalled`（独立 CTE 与分母），所以不能伪装成同级 tab。

## 3. 分类定义

默认排除 `is_test_bot` 与 `is_admin`，页面披露「已隐藏 N 个测试号 · M 个管理员」。

| Tab | 判定 | 默认排序 | 卡片事实 |
|---|---|---|---|
| 全部 | 无额外谓词 | 注册时间 · 最新在前 | 有 成局 时显示「成局 N 场」，否则不显示 |
| 新注册 | `users.created_at >= now - N 天`（N = 7/30/90） | 注册时间 · 最新在前 | 注册第 N 天 · 尚未报名/已报名 |
| 测完未报名 | `has_completed_personality_test = true` 且不存在任何报名/到场记录 | 注册时间 · 最新在前 | 测评完成 {date} · 未报名 |
| 参加过活动 | 存在 `event_pool_registrations.match_status = 'completed'` | 最近成局 · 最新在前 | 成局 N 场 · 最近 {date} |
| 复购 | `count(distinct event_pool_registrations.pool_id) where match_status='completed' >= 2` | 成局次数 · 最多在前 | 成局 N 场 · 最近 {date} |

### 3.1 「注册」的口径

「测完未报名」的「报名」指**活动报名/到场**，不是 `users.has_completed_registration`（那是 onboarding 资料完成标记）。判定使用 `event_pool_registrations` 或 `event_attendance` 的任意记录（含 cancelled），避免把取消过报名的人误判成从未报名。

### 3.2 成局与复购

成局唯一权威是 `event_pool_registrations.match_status = 'completed'`，由活动池完成清扫写入。**不复用**财务页的 `getAdminUserCommercialSnapshot().isRepeat`——后者按签到（`attendance_status IN ('confirmed','late')`）或付款次数定义，含义不同。页面文案标注「复购口径：成局 ≥2 场」，不与财务的 30 天付费复购率混用。

### 3.3 最近登录

当前没有可信的登录时间：`users` 无 `last_login_at`；`user_engagement_metrics.last_active_date` 只在拉取测评结果时写入；session 表的 `expire` 是滑动 TTL。因此 Phase 1 不提供「最近登录」排序，Phase 2 再补。

## 4. 服务端契约

`GET /api/admin/users`：

- 新参数：`status`（all/new/tested_no_booking/attended/repeat/banned/stuck）、`accountStatus`（all/banned）、`sort`（created_desc/created_asc/last_attended_desc/events_desc）。
- 兼容旧参数：`filter=new|banned|stuck|subscribed`；`?status=banned` 视为「全部 + 仅已封禁」。
- 排序在分页前完成，并使用确定性 tie-breaker：注册时间 → `created_at desc, id desc`；最近成局 → `last_event_at desc, created_at desc, id desc`；成局次数 → `completed_count desc, last_event_at desc, created_at desc, id desc`。
- 返回 `meta.segmentCounts`：`all/new/tested_no_booking/attended/repeat`，在搜索/城市/账号状态/完整度之后、分类谓词之前计算；tab 人数、结果栏总数、CSV 行数共用这一分母。
- 返回 `meta.hiddenTestBots` / `meta.hiddenAdmins`。
- 批量读取 segment facts（一次查询一组，不做每用户 N+1）：成局次数/最近成局、任意报名、测评完成时间。

## 5. 客户端行为

- URL：`status`（含旧值 stuck/banned）、`sort`、`accountStatus`、`within`；旧深链 `?status=new`、`?status=stuck`、`?maxCompleteness=50` 均保留。
- 切换分类会清空排序与停点，并重置到第 1 页；任何筛选/排序/搜索变化都重置页码。
- 空态按分类给出动作（放宽到 90 天 / 查看全部 / 去活动池管理 / 查看参加过活动的用户）；错误态保留页头、分类与搜索，只在内容区渲染 `AdminQueryError`。
- 导出按钮改名「导出当前结果」；文件名形如 `用户管理-复购-全部3人-20261208.csv`。
- `0` 是事实（成局 0 场），`null` 是未知，渲染「未知」，不得显示 0。

## 6. 分阶段

**Phase 1（本次）**：服务端分类/排序/counts/meta；DTO `segmentFacts`；客户端 tab/结果栏/排序/卡片事实/空态/错误态/导出；URL 扩展；测试。

**Phase 2**：新增 `users.last_login_at timestamptz NULL` 与索引，只在成功登录时写入（不在 `requireAuth` 轮询路径写）；历史用户为 `NULL`，排序 `NULLS LAST`，卡片显示「未知」；30 天覆盖率 ≥60% 后才开放「最近登录」排序；可选「沉默用户」分类。

## 7. 验收

- 同一查询重复请求顺序稳定，翻页无重复/漏人。
- 每个 tab 的 `pagination.total` = SQL 计数 = CSV 导出行数。
- 6 组组合手工矩阵：tab × 搜索 × 筛选 × 排序 × 分页 × 导出。
- 生产「测完未报名」人数 <20 时，与卡壳合并为「待召回」入口，不保留空 tab。

## 8. 与用户端的数据一致性审计（2026-12-08）

这些分类不是后台自造字段，全部落在用户端真实写入路径上。上线前已逐条核对：

| 事实 | 用户端写入路径 | 审计结论 |
|------|----------------|----------|
| 性格测试完成 | `markPersonalityTestComplete` ← `assessment.ts` / `assessmentV4.ts`；legacy `auth.ts` 兼容路径 | 本地 0 个真实用户「有测评 session、无完成 flag」；106 个有 flag 无 session 的记录全部是测试号，已被默认排除 |
| 报名 | 付费履约 `paymentFulfillmentRepo` / 免费或权益报名 `userEventPools` / 盲盒报名 `blindBoxEvents` | 盲盒邀请报名同样写 `event_pool_registrations`，不会被误判为「测完未报名」 |
| 成局 | `poolCompletionSweep` 每小时扫描 `event_pools`（active / matching / matched，活动后 3 小时），只把 `matched` 翻成 `completed` | 取消池不参与扫描，不会虚增成局；测试池被排除 |
| 出席 | `matchPersistence` / `blindBoxEventsRepo` / `poolGroupAdmin` | 只服务详情页「消费与出席」，不进入「复购」口径 |

### 8.1 成局口径的历史数据检查

`sweep` 只处理上线后 3 小时内的活动，没有对「早已 completed 的池」做回填。上线前在生产执行一次只读检查：

```sql
SELECT count(*) AS legacy_completed_matched_regs
FROM event_pool_registrations r
JOIN event_pools p ON p.id = r.pool_id
WHERE p.status = 'completed'
  AND r.match_status = 'matched';
```

- 结果为 0：无需处理。
- 结果 > 0：先确认这些池确实已办完（而不是被人工改状态），再执行一次性回填；回填会同时影响用户端「足迹 / 已结束」的展示，必须先备份并告知运营。

```sql
UPDATE event_pool_registrations r
SET match_status = 'completed', updated_at = now()
FROM event_pools p
WHERE p.id = r.pool_id
  AND p.status = 'completed'
  AND r.match_status = 'matched';
```

### 8.2 不要混淆的两个「复购」

- 用户管理「复购」= `completed` 报名 ≥2 场（成局口径，覆盖权益 / 积分报名）。
- 详情页「高频参与」= 签到 ≥2 次 **或** 付费订单 ≥2 笔（`commercial.isRepeat`，财务口径）。

两者可以同时出现但含义不同，页面文案已分别命名，禁止互相替代。

### 8.3 其它已固化的边界

- CSV 追加「成局次数 / 最近成局 / 测评完成时间」三列；空单元格表示未返回该事实，不能当成 0。
- 匹配实验室显式请求 `includeTestBots=1`，用户管理默认隐藏测试号与管理员；通知页保持默认隐藏。
- 生产「测完未报名」人数 <20 时，按第 7 节合并为「待召回」，不保留薄 tab。

## 9. Phase 2：最近登录（2026-12-08）

### 9.1 数据与写入

- `users.last_login_at timestamptz NULL`，迁移 `0113_users_last_login_at.sql`，索引
  `idx_users_last_login_at (last_login_at DESC NULLS LAST)`。
- 历史用户为 `NULL`：没有可信时间，UI 显示「未知 / 数据积累中」，不得用
  `updated_at` 回填，也不得把 `NULL` 当成 0。
- 写入只发生在成功登录：微信登录
  （`regenerateAuthenticatedWechatSession`，覆盖 OAuth / `login-with-test` /
  `login`）、手机号 `/api/auth/login` 与 `/api/auth/register`、
  `LocalAuthStrategy` / `WeChatAuthStrategy`。全部 fail-open，且只写
  `last_login_at`，不触碰 `updated_at`。

### 9.2 排序与 60% 门槛

- 新增排序 `last_login_desc`（最近登录 · 最新在前），空值排在最后。
- 30 天覆盖率 = 过滤后人口中 `last_login_at >= now() - 30d` 的占比。
- 覆盖率 < 60% 时：服务端把 `last_login_desc` 回退为该分类默认排序，并通过
  `meta.sort` 返回实际排序；客户端隐藏该选项。覆盖率 ≥ 60% 才展示。
- 按最近登录排序时，卡片事实行显示「最近登录 {date|未知} · 成局 N 场」。

### 9.3 验收

- 登录成功后 `last_login_at` 更新；`updated_at` 不变。
- 老用户为 `NULL` 且排序时排在最后；覆盖率不足时服务端与客户端都不呈现该排序。
- 迁移需在部署前手动应用到 staging / production（`0113`），并已在
  `_journal.json` 注册。
