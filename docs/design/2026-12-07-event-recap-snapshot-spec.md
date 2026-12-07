# 活动回顾 Snapshot 规格 (2026-12-07)

**决定来源：** 用户 2026-12-07 决议 2 —— 回顾「应该存在的」，且在活动完成时**快照**为独立产物，不依赖冰场会话生命周期。

## 1. 要解决的问题（事实，非猜测）

`翻翻这场回顾` 目前是一个**无法兑现的承诺**：

| 事实 | 位置 | 后果 |
|---|---|---|
| 回顾文案形如 `{headline, moments[], closingLine}`，在冰场 recap 阶段生成并只存在于 `stateJson` | `apps/server/src/socialIcebreakerAI/recap.ts:14` | 无独立持久化 |
| 会话 TTL = 6 小时，到期 tombstone 为 `{expired:true}` | `socialIcebreakerStore.ts:49`, `:1079-1085` | T+6h 后回顾数据被销毁 |
| 反馈窗口 T+3h 开启 | `feedbackStateResolver.ts:64` | 回顾只有 3 小时可见窗口，且正是没人回看的时段 |
| 卡片链接落在 `eventDetail` | `eventCardNavigation.ts:60,110` | 点「回顾」到的是详情页，不是回顾 |

## 2. 方案：在既有 tombstone 接缝处快照

**不新增调度器、不新增触发点。** `sweepExpiredSessions()`（`socialIcebreakerStore.ts:1057`）已经有一条经过验证的「tombstone 前最后一次机会」接缝：

```
:1061-1079  recordRecapDwellForExpiringSessions(now)   ← 已有，写 phase metric
:1081-      tx: tombstone 所有过期 live session        ← 数据在此后不可恢复
```

在该接缝**追加**一次回顾快照写入，与 metric 写入同一批会话、同一事务语义（fail-open：快照失败只记日志，绝不阻断 housekeeping —— 与现有 metric 处理一致）。

**为什么不是 sweep 完成时（T+3h）快照：** `poolCompletionSweep` 在 T+3h 跑，而冰场会议可能仍在进行（TTL 6h），此时 recap 尚未生成。快照必须发生在 recap 已经存在之后、tombstone 之前 —— 即 T+6h 接缝。

## 3. 快照契约

新表 `event_recap_snapshots`，一局一行（`pool_group_id` 或 `event_id` 唯一）：

| 字段 | 类型 | 来源 |
|---|---|---|
| `id` | uuid pk | — |
| `pool_group_id` | uuid unique | `social_icebreaker_sessions.pool_group_id` |
| `event_id` | uuid nullable | 同会话 |
| `recap_headline` | text | `state.recap.headline` |
| `recap_moments` | jsonb `string[]` | `state.recap.moments` |
| `recap_closing_line` | text | `state.recap.closingLine` |
| `recap_aigc` | jsonb nullable | 既有 AIGC 角标 meta（fail-closed：缺失则不渲染角标） |
| `highlights` | text nullable | `state.highlights`（Wave 3 aggregate body） |
| `captured_at` | timestamptz | sweep 执行时刻 |
| `session_id` | text | 溯源，不暴露给客户端 |

**诚实的边界：** 若会话从未进入 `recap` 阶段，则**不写行**。回顾是「那晚走完了冰场」的产物，不是每局的保证。卡片文案因此必须由服务端状态驱动（见 §5）。

## 4. 读取面

`GET /api/pool-groups/:groupId/recap` → `{ recap: {...} | null }`

- `requireAuth` + 组员校验（复用 `userEventPools.ts:1586` `/api/pool-groups/:groupId` 的 member gate 逻辑，不新写一套）。
- `null` 是**正常返回**（未走完冰场），不是 404 —— 客户端据此决定是否展示入口。

## 5. 入口治理（关键）

回顾入口的出现必须由服务端事实决定，否则又会产生一个「点进去是空的」的链接：

- `JoinedEventSummary` 增加 `hasRecap?: boolean`（`packages/shared/src/api/user.ts` 的 joined-events 投影里由 `event_recap_snapshots` 反查）。
- 卡片 `翻翻这场回顾`（`FootprintOracleCard.tsx:314-320`）**仅当 `hasRecap` 为真时渲染**。
- `eventCardNavigation.ts`：terminal 分支从返回 `eventDetail` 改为 `hasRecap ? eventRecap : eventDetail`。
- 无回顾时不渲染该入口，而不是渲染后跳详情页 —— 这是本次修复的核心教训。

## 6. 展示面

`pages/event-recap`（新页面，subpackage 或主包由包体预算决定）：

- **继承** 已结束详情页的 L1 视觉语言：暖色 hero、右侧日期、Alimama 700 标题、类型 vignette @0.26。
- 内容：`headline` → `moments[]`（逐条，最多 3 条）→ `closingLine` → 这桌人（复用 L2 face row）。
- 单一动作：`回到这桌` → pool-group-detail。无分享（分享是独立决策，不在本期）。
- 文案总量受 copy charter 约束：新增页面需在 `docs/design/2026-12-04-copy-compression-4x5-baseline.md` §1/§3 登记状态行（与 2026-12-07 已结束行的先例一致）。

## 7. 迁移与部署

- 迁移文件 `0112_event_recap_snapshots.sql`（`0111_payment_ritual_events.sql` 是当前最大编号），**手写**并经 `npm run db:rebuild-journal` 注册（journal 同步是 CI 门禁）。
- **staging 必须先手工应用**再推部署：staging 不自动跑迁移，启动期 `validateDbSchema()` 会 fail-fast，漏应用等于 502 崩溃循环。
- 回填：无法回填（数据已随 tombstone 销毁）。表从部署时刻起生效 —— 发布前已结束的局永远没有回顾，这是可接受的、诚实的缺口。

## 8. 验收标准

- [ ] 会话走完 recap 并在 T+6h 过期后，`event_recap_snapshots` 有且仅有一行（幂等：重复 sweep 不产生第二行）。
- [ ] 会话从未进入 recap → 无行；`GET /recap` 返回 `{recap: null}`；卡片不渲染 `翻翻这场回顾`。
- [ ] 非组员请求 `/recap` → 403；未登录 → 401。
- [ ] 快照写入失败不阻断 tombstone（fail-open，有 WARN 日志）。
- [ ] 卡片入口点击后落回顾页且内容非空，落地页与已结束详情页视觉连续（同日 hero 语言）。
- [ ] `AIGC` 角标仅在 `recap_aigc` 存在时渲染（fail-closed）。

## 9. 明确不做

- 不做「重进冰场」式的回顾回放（那需要延长 TTL，已被否决）。
- 不做分享海报（`recapSharePoster.ts` 已存在，但分享入口是独立产品决策）。
- 不为已结束的旧局虚构回顾。
