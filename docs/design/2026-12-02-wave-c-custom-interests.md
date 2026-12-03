# Wave C — 兴趣「其他」实现记录（2026-12-02）

> 合同：`.git/.orchestration/sprints/sprint-contract.20261202_custom_interests.md`（status `accepted`，gate `ok:true`，18 条 AC）。
> 目标：让用户写出分类法之外的真实兴趣，并让它以可审核、可回滚、可解释的方式参与排桌；不新增匹配维度、不改 6D 权重。

## 1. 分层

| 层 | 位置 | 责任 |
|---|---|---|
| 归一化 | `packages/shared/src/interests.ts` | NFKC、trim、折叠空白、去首尾标点、1–8 code points、`custom:<encodeURIComponent(key)>` |
| 共享契约 | `packages/shared/src/api/profile.ts` | `InterestSelectionDraft.customLabel/customCategoryId`；`buildStructuredInterestsPayload` taxonomy 优先，custom 保留 |
| 表 | `custom_interest_topics` + `0110_custom_interest_topics.sql` | slug 唯一、category、status、merged_into、use_count |
| 写权威 | `apps/server/src/services/customInterestService.ts` | 服务端重算 label/category/heat/totals；批量 upsert；distinct-user use_count |
| 匹配解析 | `apps/server/src/matching/customInterestMatching.ts` | 独立 batch preload；flag-off 排除所有非 taxonomy；merged 重定向；blacklisted 排除 |
| 影子 | `apps/server/src/matching/customInterestShadow.ts` | 测试池双跑；全新 pairScoreCache + alternate interestsCache；写 `matching_shadow_experiments` |
| 审核 | `apps/server/src/routes/domains/adminCustomInterests.ts` + `AdminInterestsPage.tsx` | 列表/通过/合并/拉黑；operator+；audit |
| 语义 | `apps/server/src/userSemanticProfileService.ts` | 仅 approved 进 profile document；`customTopicVersion` 进入版本向量 |
| 客户端 | `extended-data/index.tsx`、`profile-linked/edit-profile/index.tsx` | 每类「+ 其他」；草稿带 label/category；编辑资料显示自定义 chip |

## 2. 关键不变量

- 分类法永远优先：`涮锅` / `Hotpot` → `hotpot`，不建 custom 行。
- `user_interest_signals` 永不进入确定性打分；custom 解析在 `interestScoring.ts` 之外。
- 锁定 6D 权重：chemistry 28 / interest 28 / socialAffinity 20 / backgroundDiversity 15 / preference 5 / language 4；`interestWeight` 仍为 28。
- flag `customInterestsMatchingEnabled` 默认 `false`；关闭时 custom 只展示不参与排桌，且 live scoring 不读表。
- 合并是读取时重定向，不改写 `user_interests.selections`；用户已选内容保留。
- `use_count` = 当前 selections 含该 topic 的 distinct users；同一用户重存不加，移除才减。
- 语义画像只认 `approved`；pending/merged/blacklisted 不进入 embedding。

## 3. 命令

```bash
# 本地迁移（staging/production 需手动 psql）
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/server/migrations/0110_custom_interest_topics.sql

# 影子审计（当前 dev 数据为 INSUFFICIENT_DATA）
npm run audit:custom-interest-shadow -- --min-pools=10

# 聚焦测试
npx vitest run src/__tests__/customInterestValidation.test.ts \
  src/__tests__/customInterestMatching.test.ts \
  src/__tests__/customInterestShadow.test.ts \
  src/__tests__/userSemanticProfileService.test.ts \
  src/__tests__/interestSignalBoundary.test.ts -w @joyjoin/server
```

## 4. 未完成

- 10 个测试池的真实影子证据（`membershipDelta = 0`）尚未积累；在补齐前不得开启 flag。
- 真实设备/DevTools 截图与 UIUX 签字待补。
- staging/production 迁移未 apply。
- 合同 AC-13 只列 merge/blacklist；实现额外提供 approve 与 `CUSTOM_INTEREST_TOPIC_APPROVED`，用于满足 AC-15。

## 5. Shadow evidence（2026-12-03）

10 个 `is_test_pool` 池（`[Wave C Shadow] 01`–`10`，每池 5 bots + 1 tester，6 人）跑完整 `matchEventPool`；两个 bot 共享自定义兴趣「飞盘」。审计结果：

- `eligiblePools: 10`
- `poolsWithMembershipDelta: 0`
- `status: PASS`
- 每池 `customSelectionCount: 1`（同 slug 去重后的主题数）

命令：`npm run audit:custom-interest-shadow -- --min-pools=10 --verbose`。
正控制由 `customInterestShadow.test.ts` 的 deliberate-divergence fixture 锁定（必须 `>0`），因此零 delta 不是空缓存造成的假通过；实现使用全新 `pairScoreCache` + alternate interests cache。

## 6. Q1/Q2/Q3 拍板（2026-12-03）

- **Q1**：移除「我的」页 `查看完整入场卡` CTA；`profile-review` 不再作为查看器入口。理由：它是 onboarding 确认页，没有只读分支，保留入口会把完成状态和查看状态混在一起。
- **Q2**：统一为「提前 15 分钟」；`event-detail` 与 `pool-group-detail` 一致。
- **Q3**：移除 matching-status 揭晓前的桌友轮播；`squad-unboxing` 是唯一发牌/揭晓面，matching-status 只保留「去揭晓小队」。
