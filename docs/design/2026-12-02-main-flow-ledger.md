# 2026-12-02 主流程账本（Wave D · D1）

> 只读分析产物。本文件不含代码改动，也不代表任何改动已经实施。
>
> **基线**：分析时 HEAD = `caf2d0e11`（Wave D 三个 refactor 提交之后）。成文时 HEAD 已推进到 `4c2a197b8`，
> 10 个关键引用已在该 commit 上逐条复核仍成立（`命格卡` / `确认，去挑一场合拍的局` / `确认加入这场局` /
> `确认订座` / `还差 N 位成桌` / `确认出席 · 锁定座位` / `请提前 10 分钟到场` / `建议提前 15 分钟到` /
> `生成我的入场卡预览` / `MINI_PROGRAM_ROUTES.profileReview`）。
> 行号若再次漂移，请按文中给出的**字符串**重新定位，不要按行号硬找。
> 每条结论都带 `文件:行号`。没有出处的一律不写。

---

## 0. 方法与边界

**任务**：把小程序真实上线路径走一遍，按屏记账：路由、进出方式、主 CTA 及其调用、前进点击数、等待态、确认动作、与相邻屏重复的事实。

**主流程定义**（本账本的范围）：

```
启动 → onboarding（nextStep 驱动）→ 发现 → 报名 → 收银台 → 支付成功
     → 排桌中 → 组局揭晓 → 小队详情 → 活动页 → 活动反馈 → 足迹
```

**不在范围内**（不记账、不评价）：街头盲盒 `pages/alang*`、连接 tab、破冰会话内部（`pages/icebreaker-session`）、集结房间内部、权益购买收银台 `pages/payments/blind-box-payment`（仅从「我的/设置」进入，见 §1.9 注）。

**五步算法怎么落**（不单列审计章节）：

- 第 1 步（质疑需求）落在每屏「确认动作」与 §6「需要产品拍板」——每个争议项都给出具名来源 + 可核对证据，或明确标 `待证伪`。
- 第 2 步（删除）落在 §5「低风险删除候选」——每项写清删掉什么、谁在用、损失、回滚。
- 第 3 步（简化）只在 §5 末尾出现，作为删除之后才允许的合并项。
- 第 4、5 步（提速 / 自动化）本账本不产出：主流程的瓶颈是屏数与确认数，不是等待时长；没有基线的提速数字一律标 `待验证`。

---

## 1. 主流程逐屏账本

### 1.1 启动与路由分流 · `pages/index/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/index/index.tsx` |
| 入口 | 冷启动 / `reLaunch` |
| 出口 | `navigateToMiniProgramNextStep(user.nextStep, { mode: 'root' })` → `reLaunch`（`:173`）；`shouldShowWelcomeBack` 命中时先 `reLaunch` 到 welcome-back（`:144-163`） |
| 主 CTA | 无。已登录用户在落地页不可见时自动跳转 |
| 前进点击 | 0（自动） |
| 等待态 | `BoxLogoEntryScreen`（`:268`）+ `statusText='正在检查网络…'`（`:215`） |
| 确认 | 无 |

**nextStep 的唯一真相在服务端**：`apps/server/src/lib/computeOnboardingNextStep.ts:43-55` 按 `hasCompletedPersonalityTest → profileEssentialComplete → hasCompletedInterestsCarousel → hasSeenProfileReview` 顺序落 `onboarding / essential-data / extended-data / profile-review / discover`。
客户端映射 `apps/mini-program/src/lib/onboarding/onboardingRoutes.ts:373-397`，未知 step 返回 `null`（fail closed，`:396`）而不是落到 discover。

**同一屏的重复事实**：无（此屏只做分流）。

---

### 1.2 onboarding 入口中转 · `pages/onboarding/onboarding/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/onboarding/onboarding/index.tsx` |
| 入口 | 上面 `nextStep='onboarding'` |
| 出口 | `navigateToMiniProgramNextStep('personality-test', { mode: 'replace' })`（`:26-31`） |
| 主 CTA | 无 |
| 前进点击 | 0 |
| 等待态 | `OnboardingLoadingShell`：`正在接上你的进度`（`:33-40`） |
| 确认 | 无 |

**负债**：这是一个纯中转屏，但因为 `lazyCodeLoading + subPackages` 的加载壳而存在（`:33`）。它不承担任何用户决策。

---

### 1.3 氛围测试 · `pages/onboarding/personality-test/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/onboarding/personality-test/index.tsx`（1460 行）+ `PersonalityTestIntro.tsx` |
| 入口 | `nextStep` 为 `personality-test`，或落地页 CTA，或访客恢复（`index.tsx:131`） |
| 出口 | `redirectTo(personalityTestResults)`（`index.tsx:460`） |
| 主 CTA | intro：`继续测试` / `开始测试`（`PersonalityTestIntro.tsx:102-103`，按钮 `:207`）；每答一题自动前进 |
| 前进点击 | **1（intro） + 10~16（每题 1 次）**。题量 = `DEFAULT_ASSESSMENT_CONFIG`：`minQuestions: 10`、`softMaxQuestions: 12`、`hardMaxQuestions: 16`（`packages/shared/src/personality/types.ts:206-208`）；单次点击后自动前进（`autoAdvance.ts:3-23`，`max(commentary+minDisplay, typing+400ms)`） |
| 等待态 | intro 强制停留；`phase==='completing'` 时 `OnboardingLoadingShell`：`悦仔在整理你的命格卡`（`index.tsx:1388-1389`），`celebrate` 庆祝层 |
| 确认 | 无（退出/重测有 modal，但不是主流程确认） |

**同一屏重复事实**：`命格卡`（`:1388-1389`，2 处）与后续所有屏的 `入场卡` 指同一个产物 —— 见 §2 A1。

---

### 1.4 结果与登录交接 · `pages/onboarding/personality-test/results/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/onboarding/personality-test/results/index.tsx` + `hooks/useResultsRevealSequence.ts` + `hooks/useResultsLoginHandoff.ts` |
| 入口 | 上面 `redirectTo` |
| 出口 | 已登录：`navigateToMiniProgramNextStep(auth.nextStep, { mode: 'root' })`（`useResultsLoginHandoff.ts:353-357`） |
| 主 CTA | 未登录 `微信登录，查看谁和你最搭`；已登录 `去看看你的局`（`useResultsLoginHandoff.ts:157-158`） |
| 前进点击 | 1（已登录）/ 2（未登录：CTA + `确认登录` modal，`useResultsLoginHandoff.ts:365`） |
| 等待态 | 4 段流水：`slot` → `reveal` → `bridge` → `result`（`useResultsRevealSequence.ts:444 / 707 / 738 / 762`）。文案依次为 `准备揭晓...`(`:340`)、`正在比对你的选择…`(`:462`)、`就快锁定了...`(`:618`)、`锁定成功`(`:664`)、`先看轮廓...`(`:709`)、`颜色回来了...`(`:717`)、`灵感点亮...`(`:727`)、`我在把这份结果装进一张更好分享的 JoyJoin 卡面。`(`:739`) |
| 确认 | 未登录时的微信登录 modal（`确认登录`，`useResultsLoginHandoff.ts:365`）；这是全流程第 1 个强制确认 |
| 下一步预告 | `handoffCopy.ts:49-57`：`下一步：补全资料 / 确认资料 / 去看看你的局`，只承诺服务端真返回的 step |

**同一屏重复事实**：本屏只给原型卡（`FinalStage.tsx:613` `你的聚会气场`），**不含** `displayName`、性别、年龄、城市 —— 见 §2 A1 的判定依据。

---

### 1.5 基础资料（5 步）· `pages/onboarding/essential-data/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/onboarding/essential-data/index.tsx` + `stepIds.ts` |
| 入口 | `nextStep='essential-data'`，或资料确认页「修改资料」（`profile-review/index.tsx:286`，`?from=review&step=`） |
| 出口 | `navigateToMiniProgramNextStep(nextStep, { mode: 'replace' })`（`:564`；force-skip 走 `:657`） |
| 主 CTA | 中间步 `下一步 · {STEP_PREVIEW_LABELS[id]}`（`:1249`）；末步 `继续完善兴趣`（`:1259`）；从 review 进来是 `保存修改`（`:1240`） |
| 前进点击 | **5**（5 个步骤各 1 次；`ESSENTIAL_DATA_STEP_IDS` = displayName / intent / aboutYou / professionalProfile / location，`stepIds.ts:8-14`，`TOTAL_STEPS` 由 `STEP_CONFIG.length` 得出，`index.tsx:141`） |
| 等待态 | `提交中…` / `已保存`（`:1259`）；首次进入的 loading shell |
| 确认 | 无。`跳过` 需二次 modal（`:547-552`，文案 `确定要跳过这一步吗？`） |

**同一屏重复事实**：`intent` 步的字段 label 已按 `2026-12-02-text-layer-inventory.md` §基础资料页 删除，无新增重复。

---

### 1.6 兴趣（1 屏）· `pages/onboarding/extended-data/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/onboarding/extended-data/index.tsx` |
| 入口 | `nextStep='extended-data'` |
| 出口 | `navigateToMiniProgramNextStep(nextStep, { mode: 'replace', transition })`（`:765-768`） |
| 主 CTA | `生成我的入场卡预览`（`:557`，`ctaLabel` 由选择数派生） |
| 前进点击 | 1（提交）+ ≥3（`MIN_INTERESTS = 3`，`:47`；`canSubmit` 在 `:531`） |
| 等待态 | 提交中；milestone toast `可以生成入场卡预览了`（`:934`）；退出壳 `:807` |
| 确认 | 无（`nextStep` 缺失时 fail closed 并留在本页，`:740-750`） |

**承诺偏差**：CTA 说「**生成**我的入场卡预览」，下一屏打开即「入场卡**已就绪**」（`profile-review/index.tsx:950`），没有任何生成过程。属于文案承诺与行为不一致，见 §2 A1。

---

### 1.7 资料确认 / 入场卡 · `pages/onboarding/profile-review/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/onboarding/profile-review/index.tsx`（+ `useProfileReviewCompletion.ts`） |
| 入口 | `nextStep='profile-review'`；**以及「我的」页「查看完整入场卡」**（`pages/profile/index.tsx:455-459`） |
| 出口 | `navigateToMiniProgramNextStep(nextStep, { mode: 'replace' })`（`:199`）→ `discover` 时 `switchTab` |
| 主 CTA | `确认，去挑一场合拍的局`（`:1364`）；提交中 `正在完成…`，退出中 `正在前往…` |
| 前进点击 | 1 |
| 等待态 | 进入：`OnboardingLoadingShell` `最后一步 · 入场卡预览` / `悦仔在翻开你的入场卡`（`:894-896`）；提交后 720ms 成功驻留 `入场卡已生效` + 进度条（`:1227-1229`，`PROFILE_REVIEW_SUCCESS_DWELL_MS = 720`） |
| 确认 | 本屏 CTA 就是全流程第 2 个强制确认（资料确认） |

**同一屏重复事实**：身份行 `entryCardFace.identityLine`（`:977-979`）与「我的」页 hero 是**同一个 builder 的同一段字符串**（`pages/profile/index.tsx:623`）——见 §2 A1。

---

### 1.8 发现 · `pages/discover/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/discover/index.tsx`（1106 行） |
| 入口 | `nextStep='discover'`（`switchTab`）、底部 tab |
| 出口 | 卡点击 → `navigateTo('/pages/pool-registration/index?id=<poolId>')`（`:656`） |
| 主 CTA | `OracleCard` 整卡点击（`:726-733`）；Hero banner CTA 同目标（`:666`） |
| 前进点击 | 1 |
| 等待态 | 骨架 pill（`__status-pill` / `__status-chip`）；空/错状态各自整屏 |
| 确认 | 无 |

**关键路径事实**：发现页**不经过**活动详情页。`handlePoolTap` 直接进报名（`:656`）。活动详情只从足迹、排桌中、报名成功、支付成功、通知深链进入（见 §1.15）。

**同一屏重复事实**：卡面已有 `N 人入座中 · N 天后截止` 单 pill（`AGENTS.md` §14）；不在本账本重复计入。

---

### 1.9 报名（3 步 + 确认弹层）· `pages/pool-registration/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/pool-registration/index.tsx`（1408 行）+ `components/RegistrationConfirmModal.tsx` + `components/PoolRegistrationFooterBar.tsx` |
| 入口 | 发现卡（`:656`）、Duo 邀请码、通知/分享 |
| 出口 | ①权益已知：成功仪式（`:1130`）；②`ENTITLEMENT_*`：`navigateTo(eventTicketPayment?poolId=)`（`:982-984`）；③已报名：`AlreadyJoined` 终态（`:1101`）；④BlindBoxFlow（flag）：`:1118-1127` → `onViewActivity` = `redirectTo(eventDetail?id=poolId)`（`:871-880`、挂载 `:1125`） |
| 主 CTA | step0 `入座这场{eventType}`（`FooterBar:34`）→ step1 `下一步：选择期待`（`:672`）→ step2 `确认加入这场局`（`:679`）→ 弹层 `确认无误，锁定席位`（`Modal:206`） |
| 前进点击 | **6**（进场 1 + 选预算 1 + 下一步 1 + 选期待 1 + 确认加入 1 + 弹层确认 1）；末步 CTA 打开弹层而不直接提交（注释 `:1045-1047`，`handleConfirmCta:1048`） |
| 等待态 | `报名中…`（`:677`）、弹层 `锁定中…`（`Modal:206`）、成功仪式、BlindBoxFlow |
| 确认 | 弹层 `请确认订座信息`（`Modal:142`）＝ 全流程第 3 个强制确认 |

**同一屏重复事实（本屏内）**：弹层重复了 `地点 / 时间`（`Modal:148-152`）与 `报名费 ¥X`（`Modal:169`）。页面上没有第二个价格入口，因此这是价格在本屏的**唯一**一次出现（注释里说的 hero meta pill 已不存在，`Modal:22-26` 是过期注释）。

**注（范围外）**：`pages/payments/blind-box-payment` 只从「我的/设置」（`lib/payment/paymentEntry.ts:54`）进入，报名主流程**不经过**它；`event-ticket-payment` 也不跳它（全页仅 `:1519` 一次 `navigateTo`，目标是条款页）。

---

### 1.10 收银台 · `pages/payments/event-ticket-payment/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/payments/event-ticket-payment/index.tsx`（1663 行）+ `components/XiaoyuePaymentReceipt.tsx` |
| 入口 | 报名返回 `ENTITLEMENT_*`（`pool-registration:981-984`） |
| 出口 | 成功：`RegistrationSuccessCeremony`（`:1094-1143`），CTA 由 `handleBackToEvents` 回「足迹」 |
| 主 CTA | `确认订座`（`:1581`）；失败态 `重试支付` / `补上这次报名`（`:1562-1571`） |
| 前进点击 | 1（`确认订座`）+ 微信支付面板 1 |
| 等待态 | `creating` → `TicketOrderSkeleton`；`paying` → `支付中…` / `请稍候…`（`components/payments/TicketOrderSkeleton.tsx:47-49`）；`verifying` → `悦仔正在确认你的支付…`（`:1158`）；轮询 8 次 / ~23.5s（`:594-600`） |
| 确认 | 微信支付面板 ＝ 全流程第 4 个强制确认（平台侧） |

**状态机**：`'idle' | 'creating' | 'paying' | 'verifying' | 'success' | 'failed'`（`:94`）。
**注**：`:1580` 只在 `isPaying` 为真时调 `getTicketCtaLabel`，因此 helper 的 `立即锁定席位 · ¥X` 分支（`TicketOrderSkeleton.tsx:48`）在本页不可达 —— 死文案。

---

### 1.11 支付返回落地 · `pages/payment-verification/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/payment-verification/index.tsx` |
| 入口 | 微信 H5 支付回跳带 `outTradeNo`（`:110-112`） |
| 出口 | `navigateAfterPaid()`（`:180`）→ 回报名页 `navigateBack({delta:2})` 或 `reLaunch`（`:56-71`）；未付款 `先回报名页/先回我的页`（`:187`） |
| 主 CTA | `回到报名页完成报名` / `进入我的权益`（`:181`） |
| 前进点击 | 1 |
| 等待态 | `订单确认中` / `权益确认中`（`:136`）+ `已查询 {attemptCount} / 10 次`（`:175`）+ 遮罩 spinner（`:172-176`） |
| 确认 | 无 |

**这是第 3 个「支付确认中」表面**（另两个：收银台 `verifying`（`:1158`）；权益收银台 `支付结果待确认，请继续查询订单`（`payments/blind-box-payment/index.tsx:79`，CTA `继续查询订单` `:1092`））。见 §2 事实矩阵 F2。

---

### 1.12 排桌中 / 排桌完成 · `pages/matching-status/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/matching-status/index.tsx`（561 行）+ `MatchingStatusSections.tsx` + `useMatchingStatusController.ts` |
| 入口 | 足迹卡（`eventCardNavigation.ts:108` `?registrationId=`）、通知深链 |
| 出口 | matched：`查看活动详情` → `navigateTo(eventDetail?id=poolId)`（`controller:650-669`）；直播揭晓结束：`replaceWithSquadUnboxing` / `replaceWithPoolGroupDetail`（`controller:567-573`）；completed：`查看更多活动`（`:515`） |
| 主 CTA | pending：`刷新排桌进度`（`:477`）+ `取消报名`（`:495`）；matched：`查看活动详情`（`:467`）+ `取消报名`（`:509`） |
| 前进点击 | 0（自动轮询 / WS 推送），1 次进入下一屏 |
| 等待态 | 状态标题 `排桌中`（`packages/shared/src/features/matching-status/viewModels.ts:308-323`，默认分支 `:321`）+ 等待卡（`MatchingStatusSections.tsx:72-130`）；直播层 3 段 `match → members → theme`（`controller:804/834/840`），非首次用户 950ms 自动推进（`controller:88-89`），首次用户必须点 `准备开始揭晓`（`controller:825-827`） |
| 确认 | `取消报名` 有 modal（`controller:605-616`），但取消不是主流程动作 |

**同一屏重复事实（未收敛）**：同一个「还差 N 位」在三处出现 ——
`waitingCopy.headline` = `再来 {seatsNeeded} 位，这一桌就开了`（`viewModels.ts:425`）、表心 `{currentFill}/{maxGroupSize}`（`MatchingStatusSections.tsx:101`）、表下 `还差 ${seatsNeeded} 位成桌`（`:104`）。
`2026-12-02-text-layer-inventory.md` §排桌中页 已删掉 `成桌进度` / `fillStatusText` / `nextStepHint`，但上述两处**仍然并存**，属于该轮之后的残留。

---

### 1.13 组局揭晓 · `pages/squad-unboxing/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/squad-unboxing/index.tsx`（1226 行）+ `useSquadUnboxingController.ts` |
| 入口 | 排桌中直播层（`controller:667-678` 直跳 / `:567-573` 直播结束）、足迹封签卡（`eventCardNavigation.ts:100-102` `&from=card`） |
| 出口 | 确认出席成功 900ms 后：`replaceWithGatheringRoom`（flag）→ `redirectTo(eventDetail?id=blindBoxEventId)` → `openPoolGroupDetail`（`controller:311-325`）；`先离开这桌` → `switchToEventsTab`（`controller:925`） |
| 主 CTA | `确认出席` / `确认出席 · 锁定座位`（`:1194-1196`）；辅助 `全部翻开`、`收起卡牌`（`:1141-1155` / `:1160-1172`） |
| 前进点击 | 1（确认出席）+ N（翻牌，`全部翻开` 可 1 次完成） |
| 等待态 | `揭晓小队中…`（`:810`）；`shake → open → deal → fan` 物理时序；确认中 `锁定中` 芯片（`:1191`）；成功遮罩 900ms |
| 确认 | `确认出席 · 锁定座位` ＝ 全流程第 5 个强制确认（出席承诺） |

**同一屏重复事实**：桌友（`TeammateCard` 牌面）与桌面主题（`SquadUnboxingTonightsPanel.tsx:162` `主题` 行）在排桌中直播层已经出现过一次 —— 见 §2 A3。

---

### 1.14 小队详情 · `pages/pool-group-detail/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/pool-group-detail/index.tsx`（791 行） |
| 入口 | 足迹已揭晓卡（`eventCardNavigation.ts:103-105`）、`match_success` / `venue_tbd` 通知（`notificationNavigation.ts:70-81`）、揭晓确认后的兜底（`controller:324`） |
| 出口 | `进入集结房间`（`:740`，flag）、`分享小分队`（`:754`）、`返回活动`（`:766` → `switchTab(events)`）、凭证页（`:528`） |
| 主 CTA | 三个并列 secondary：`进入集结房间` / `分享小分队` / `返回活动`（`:730-768`） |
| 前进点击 | 1（任一），无主次 |
| 等待态 | `正在揭晓小队阵容…`（`:302`）；`正在加载悦仔解析…`（`:390`）；场地待定卡 `场地安排中` / `活动开始前 24 小时确认场地`（`:490-516`） |
| 确认 | 无 |

**同一屏重复事实**：`活动介绍`（`:464`，内容 `pool.description`）与活动详情页的 `活动介绍`（`event-detail/index.tsx:266`，同样来自 `pool.description`，`eventDetailData.ts:30`）是**同一段字符串**；`活动信息` 四行（时间/地点/类型/人数，`:427-455`）与活动详情信息卡四行（`event-detail/index.tsx:194-238`）同一批事实 —— 见 §2 A4。

---

### 1.15 活动页 · `pages/event-detail/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/event-detail/index.tsx`（351 行）+ `eventDetailData.ts` |
| 入口 | 足迹历史/兜底卡（`eventCardNavigation.ts:110`）、排桌完成 `查看活动详情`（`controller:650-669`）、报名成功 `handleViewRegisteredActivity`（`pool-registration:871-880`）、揭晓后 `redirectTo`（`squad-unboxing/useSquadUnboxingController.ts:321`）、`event_reminder` / `pool_full` / `feedback_invite` 通知（`notificationNavigation.ts:99-101, 90`） |
| 出口 | `进入破冰` → `tier-selector` 或 `icebreaker-session`（`:129-135`、`:156-160`）；`去评价` → `event-feedback?id=&from=event_detail`（`:174-176`） |
| 主 CTA | 同一时刻最多一个实心主按钮：`进入破冰`（`:307`）或 `去评价`（`:319`）；`已评价` 为 disabled（`:322-331`） |
| 前进点击 | 1 |
| 等待态 | `JoyJoinLoadingScreen` `活动详情加载中…`（`:97-101`） |
| 确认 | 无 |

**破冰窗口**：`[开始−1h, 开始+3h]`，`cancelled/archived` 永不开窗（`lib/utils/eventLiveWindow.ts:6-30`、`:33-45`）。

---

### 1.16 活动反馈 · `pages/event-feedback/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/event-feedback/index.tsx`（1862 行）+ `steps/*` |
| 入口 | 活动页 `去评价`、`feedback_invite` 通知（仅在服务端 state==='open' 时，`notificationNavigation.ts:90-94`）、回顾推送 `&from=recap_push` |
| 出口 | 结束后 `去连接看看` → `switchTab(connections)`（`:1392-1396`）；`返回` → `navigateBack`（`:1437`） |
| 主 CTA | `下一步`（`:1598-1607`，experience）→ `已选 N 位，进入下一步` / `进入下一步`（`steps/ConnectionsStep.tsx:86-87`）→ [`保存并继续`（`index.tsx:1794`，条件步）] → `提交反馈`（`steps/WrapupStep.tsx:291`） |
| 前进点击 | **3 或 4** + 选择动作（`FEEDBACK_STEP_ORDER` = experience/connections/wrapup，`index.tsx:101`；微信号步条件插入为 4 步顺序，`:104`、`:455-456`） |
| 等待态 | `已提交` 乐观翻转（`WrapupStep:291`）；终态庆祝 `revealed` |
| 确认 | 无强制确认；`提交反馈` 即最终动作 |

**同一屏重复事实**：`N/3` 计数与 `已选满，再点已选标签可取消` 属操作反馈，保留（`text-layer-inventory.md` §活动反馈页 已判定）。

---

### 1.17 足迹 · `pages/events/index`

| 项 | 内容 |
|---|---|
| 文件 | `apps/mini-program/src/pages/events/index.tsx`（363 行）+ `components/events/FootprintOracleCard.tsx` |
| 入口 | 底部 tab「足迹」、报名成功 CTA（`PoolRegistrationSuccessCeremony.tsx:87`）、收银台成功 `handleBackToEvents` |
| 出口 | 整卡点击 → `navigateToEventCard`（`:267`），目的地由 `lib/utils/eventCardNavigation.ts:93-111` 决定：<br>封签桌 → `squad-unboxing?groupId&from=card`（`:101`）<br>已揭晓 → `pool-group-detail?groupId`（`:104`）<br>未终态且有 registrationId → `matching-status?registrationId`（`:108`）<br>其余 → `event-detail?id`（`:110`） |
| 主 CTA | 整卡点击；空态 `去发现`（`:352`） |
| 前进点击 | 1 |
| 等待态 | 骨架卡（`:65-73`）；空态 `XiaoyueEmptyState`；错态 `StatusCard` |
| 确认 | 无 |

**这一屏是回访的主入口**，也是四条下游路径的唯一分流点（`:93-111`）。

---

## 2. 四组重复审计

> 判定口径：**真重复** = 同一事实/同一决策在两个相邻屏各出现一次，且第二处不带来新信息、不改变行为。
> **形似重复** = 同一名词/同一布局，但承载不同事实。

### A1 `profile-review` vs 「入场卡预览」：同一次身份确认做了两次？

**结论：是，但方向与直觉相反 —— 重复的是「卡」这个名词与「卡的确认动作」，不是身份事实。**

**证据链**

1. 测试产物在 4 处叫 `入场卡`：
   - `PersonalityTestIntro.tsx:124` `答完这几题，悦仔会为你攒一张入场卡。`
   - `PersonalityTestIntro.tsx:170` `完成后，你会拿到自己的入场卡`
   - `results/index.tsx:688` `loginPromptLabel='微信登录，保存这张入场卡'`
   - `results/RevealStage.tsx:70` 同句兜底
2. 同一个产物在完成壳上叫 `命格卡`：`personality-test/index.tsx:1388-1389`（`在整理你的命格卡` / `整理成专属命格卡`）。**同一次流程内换了名字。**
3. 资料卡（另一件东西）也叫 `入场卡`：`profile-review/index.tsx:894`（`最后一步 · 入场卡预览`）、`:950`（`你的 JoyJoin 入场卡已就绪`）、`:1227`（`入场卡已生效`）、`:1364`（`确认，去挑一场合拍的局`）。
4. 结果页**不展示**身份事实：`FinalStage.tsx:613` 只有 `你的聚会气场` + 原型名，`FinalStageProps` 里没有 `displayName`（`:102-140`）。所以「身份被确认两次」在强意义上不成立。
5. 但**同一个页面被复用成两个岗位**：「我的」页 `查看完整入场卡` 直接 `navigateTo(profileReview)`（`pages/profile/index.tsx:455-459`、CTA `:632-643`），而该页没有任何 viewer 分支 —— `useRouter()` 只用于 reduced-motion（`profile-review/index.tsx:152-153`），CTA 无条件渲染（`:1338-1367`）。于是已完成的用户从「我的」进来，看到的是 onboarding 的最后一步与它的「确认」按钮。
6. 且「我的」hero 用的是**同一段字符串**：`entryCardFace.identityLine`（`profile-review:977-979` ↔ `profile:623`），事实行 `thesis.facts` 同理（`profile:629-634`）。

**判定**：名词重复（`入场卡` ×2 指代）+ 岗位重复（onboarding 确认闸门 vs 永久卡查看器）。身份事实本身**没有**被重复确认。

**建议的低风险删除**（按风险从低到高）

| 序 | 删除对象 | 谁在用 | 损失 | 回滚 |
|---|---|---|---|---|
| A1-1 | `personality-test/index.tsx:1388-1389` 的 `命格卡` → `入场卡` | 全量新用户（一次） | 无。只消除同流程内的第二个名词 | 改回 2 个字符串 |
| A1-2 | `pages/profile/index.tsx:632-643` 的 `查看完整入场卡` CTA + `:455-463` 的跳转 | 已完 onboarding 用户 | 失去从「我的」进 `profile-review` 的入口；`家乡 / 学历 / 关系状态`（`profile-review:845-856` 的 `ProfileArchiveSheet` 字段）在「我的」不再可达，仍在设置→编辑资料里可改 | revert 单文件；无需 flag |
| A1-3 | `extended-data/index.tsx:557` 的 `生成我的入场卡预览` → `查看我的入场卡` | 全量新用户 | 无。消除「生成」这个不存在的动作 | 改回 1 个字符串 |

> A1-2 是唯一需要产品点头的：它删掉一个已存在的入口。若产品要保留入口，正确做法是给 `profile-review` 加 `?from=profile` 只读分支 —— 但那是**新增**，不属于本账本的删除建议。

---

### A2 收银台 vs 支付成功：同一份费用明细出现两次？

**结论：不是。费用明细在结构上不会重复；重复的是 `地点 / 时间 / 类型 / 标题`。**

**证据链**

1. 收银台的费用结构：`CostBreakdown`（`index.tsx:1444`）三行 —— 票价（`COST_ROW_TICKET`）、现场人均（`COST_ROW_ONSITE`）、今晚合计（`COST_TOTAL_LABEL`）；页脚再钉一次 `本次票价 ¥X`（`:1548-1560`）。
2. 成功页的费用结构：`XiaoyuePaymentReceipt`（`XiaoyuePaymentReceipt.tsx`）三行 —— `入场方案`、`订单金额`、`订单优惠`（`:120-140`），**全部**受 `showReceiptDetails` 门控（`:97-101`）。
3. 该门控要求「同一订单的金额出处」：`captureSameOrderReceipt` 只在响应里出现与请求相同的 `orderId` 时返回金额（`:44-79`）；而轮询调用的是 `/api/payments/status/:orderId`，前端类型只声明 `{ status: string }`（`index.tsx:711-713`），响应里没有金额字段 → 返回 `{ orderId }` → `showReceiptDetails` 恒为 false → **金额行今天根本不渲染**（只剩 `支付已确认` + guidance）。
4. 真正重复的是：成功页 `meta` 的 `地点 / 时间`（`:1118-1131`）与收银台 `ReservationTicket` 的 `地点 / 时间`（`:1400-1413`），以及 `banner.title + badgeText`（`:1108-1112`）与收银台 banner（`:1392-1399`）—— 中间只隔 1 次点击，且这些事实都没有变化。

**判定**：形似重复。费用明细**不是**重复，且这种「出处不足就不显示金额」的设计应保留（它防的是把可变结账选择写成已付金额）。

**建议的低风险删除**：删成功页 `meta` 的 `地点 / 时间` 两行（`:1118-1131`）。损失：成功页失去「在哪、什么时候」的复述；但 `地点` 此时只有区级（`successAreaLabel = district || city`，`:1104`），精确场地按规则 T-24h 才公布，因此这两行信息量极低。
回滚：恢复 `meta` 数组即可，无数据依赖、无 flag。
**不建议**删收银台的 meta —— 那是付款前的决策信息。

---

### A3 排桌中 vs 组局揭晓：两个揭晓表面？

**结论：是。但这两阶段是有意设计的（直播预览 → 开箱仪式）；真正的缺陷是三处：文案承诺的目的地不实、`准备开始揭晓` 绕过 `hasRevealed` 门、同一批桌友/主题印三遍。**

**证据链**

1. 排桌中的直播层有 3 个阶段与 3 个出口 CTA：
   - `match` 阶段：`准备开始揭晓`（`MatchingStatusSections.tsx:415`）→ `onStartSquadUnboxing` → **无条件** `replaceWithSquadUnboxing`（`controller:667-678`）
   - `members` 阶段（碎片拼图 / 桌友 carousel）：`揭晓我的桌友`（`:501`）/ `查看活动详情`（`:540`）→ `onContinueFromMembers` → `finishLiveJourney` → **按 `hasRevealed` 分流**（`controller:567-573`）
   - `theme` 阶段：`查看活动详情`（`:582`）→ 同一个 `finishLiveJourney`
2. `!hasRevealed && resolvedGroupId` 时 match 阶段**不会自动推进**（`controller:825-827` 直接 `return`），所以 `准备开始揭晓` 是首次用户的唯一路径，删不得。
3. 已揭晓用户（`hasRevealed`）不渲染拼图前奏（`MatchingStatusSections.tsx:355` `showPuzzlePrelude = puzzlePreludeEnabled && !hasRevealed`），match 阶段 950ms 自动推进（`controller:88`、`:821-845`）。
4. 桌友与主题在 `squad-unboxing` 再出现一次：牌面 `TeammateCard`（`SquadDeckStage.tsx:468`）、主题行 `SquadUnboxingTonightsPanel.tsx:162-180`；足迹卡再出现第三次（`FootprintOracleCard.tsx:184` 合拍度、`:224-236` theme/themeSubtitle/themeHighlights）。
5. 两个相邻的「揭晓」加载句：`揭晓小队中…`（`squad-unboxing/index.tsx:810`）与 `正在揭晓小队阵容…`（`pool-group-detail/index.tsx:302`）—— 同一件事两种说法，用户在小队详情再等一次「揭晓」。
6. **文案与目的地不一致**：`members`/`theme` 阶段的按钮写 `查看活动详情`（`:540`、`:582`），但 `!hasRevealed` 时 `finishLiveJourney` 会落到 `squad-unboxing`（`controller:567-573`），不是活动详情。

**判定**：真重复（两阶段内容重叠），但**不建议整屏删除** —— 直播层承担「刚刚排好桌」的即时情绪，开箱承担仪式。可删的是内容预演：

**建议的低风险删除**

| 序 | 删除对象 | 谁在用 | 损失 | 回滚 |
|---|---|---|---|---|
| A3-1 | `MatchingStatusSections.tsx:516-545` 的 `先看桌友` carousel（非拼图分支的桌友预览），改为在 `!hasRevealed` 时只保留标题 + 一句引导 | 首次用户 | 失去开箱前的桌友预览；「这桌安不安全」的判断被推迟到揭晓仪式（仪式本身也是逐张翻牌确认，判定力不降） | 单文件 revert |
| A3-2 | `pool-group-detail/index.tsx:302` 的 `正在揭晓小队阵容…` → `正在打开小队…`（或与 `squad-unboxing:810` 统一） | 从通知/足迹直达的用户 | 无。只消掉第二次「揭晓」 | 改回 1 个字符串 |
| A3-3 | 两个 `查看活动详情` 标签改为按目的地生成（`!hasRevealed ? '开始揭晓' : '查看活动详情'`） | 全部 matched 用户 | 无。修的是承诺 | 改回字符串 / 抽一个 `ctaLabel` |

> A3-1 触碰「揭晓前的知情权」，是本组唯一需要产品确认的一项。

---

### A4 活动页 vs 小队详情：两个出席/入场动作？

**结论：不是出席动作的重复 —— 出席只在 `squad-unboxing` 出现一次。重复的是四行活动信息、一段活动介绍，以及一个互相矛盾的到场时间。**

**证据链**

1. 出席确认只有一个所有者：`squad-unboxing/index.tsx:1176-1200`（`确认出席 · 锁定座位`）。
2. 小队详情 **没有**出席动作：三个并列动作是 `进入集结房间`（`:740`，flag）、`分享小分队`（`:754`）、`返回活动`（`:766`）。
3. 活动页 **也没有**出席动作：动作条只有 `进入破冰`（`:307`）与 `去评价`（`:319`）。
4. 两个「房间」入口相邻而不同窗：`进入集结房间`（活动前，flag `gatheringRoomEnabled`，`pool-group-detail:109`）vs `进入破冰`（`[开始−1h, 开始+3h]`，`eventLiveWindow.ts:33-45`）。
5. 四行事实重复：小队详情 `时间 / 地点 / 类型 / 人数`（`:427-455`）↔ 活动页 `时间 / 地点 / 人数 / 状态`（`event-detail/index.tsx:194-238`）。
6. `活动介绍` 是同一段字符串：`pool-group-detail:464` 与 `event-detail:266` 都取 `pool.description`（`eventDetailData.ts:30`）。
7. **事实冲突**：活动页写 `建议提前 15 分钟到`（`event-detail/index.tsx:204`），小队详情写 `请提前 10 分钟到场`（`pool-group-detail/index.tsx:712`）。
8. **同一事实两个精度**：活动页 `地点` 恒为 `城市 · 区`（`eventDetailData.ts:7-20` 把 `city · district` 拼成 `location`），永远拿不到场地名；小队详情 `地点` 在场地确定后给 `venueName`（`:445-447`）。场地确定后，活动页的地点行是过时的低精度版本。

**判定**：形似重复。出席不重复；重复的是信息卡 + 活动介绍 + 到场时间（且冲突）。

**建议的低风险删除**

| 序 | 删除对象 | 谁在用 | 损失 | 回滚 |
|---|---|---|---|---|
| A4-1 | `pool-group-detail/index.tsx:712` 的 `请提前 10 分钟到场`（保留活动页 `:204` 的 15 分钟，把到场时间收敛到单一所有者） | 全部已成局用户 | 无 —— 但必须先定谁是唯一真相（见 §6） | 改回 1 行 |
| A4-2 | `pool-group-detail/index.tsx:461-466` 的 `活动介绍` 卡（内容与活动页同名同源） | 已成局用户 | 少一次「我报名的是什么」的复述；详情入口就在「返回活动」一行外 | 单卡 revert |
| A4-3 | 活动页 `地点` 行的 `城市 · 区` 拼接（`eventDetailData.ts:7-20`），改为在场地已确定时读 `venueName` | 全部活动页读者 | 无 —— 这是**提升精度**而非删除；若不动数据源，至少不要在两个页面显示两个地点 | 改 `joinLocation` |

---

## 3. 重复事实矩阵

同一事实出现在 ≥2 个相邻屏的位置。「判定 / 处理」列说明这次重复是保留、收敛还是删除。

| # | 事实 | 出现位置 | 判定 | 处理 |
|---|---|---|---|---|
| F1 | `地点`（区级） | 发现卡 → 报名弹层 `Modal:147` → 收银台 `:1401` → 成功页 `:1119` → 活动页 `:214` → 小队详情 `:445` | 付款前必要；成功页冗余 | §2 A2 删成功页一行 |
| F2 | 「支付确认中」 | 收银台 `:1158` / `payment-verification:136` / `:175` | 三个表面同一等待 | **保留**（三个入口互斥：页内轮询 / H5 回跳），但要统一措辞，`待验证` 是否可合并 |
| F3 | `门票价 / 报名费` | 报名弹层 `Modal:169` → 收银台 `:1560` | 付款前必要，且分属两个决策 | 保留 |
| F4 | `合拍度 N 分` | 足迹 `FootprintOracleCard.tsx:184` → 排桌中 `index.tsx:406` → 小队详情 `:421` | 同一数字三次；且来源字段不同（`event.matchScore` vs `registration.matchScore` vs `group.matchScore`） | 保留展示，`待验证` 三字段是否恒等 |
| F5 | `桌面主题` | 排桌中直播层 `:549-575` → 开箱 `TonightsPanel:162` → 足迹 `FootprintOracleCard.tsx:224` | A3 的主体 | §2 A3 |
| F6 | `桌友名单` | 排桌中直播层 carousel `:516-537` → 开箱牌面 → 小队详情 `:560-630`（桌友卡 + 完整名单） | A3 | §2 A3-1 |
| F7 | `提前到场分钟数` | 活动页 `:204`（15 分钟）↔ 小队详情 `:712`（10 分钟） | **冲突** | §2 A4-1 + §6 Q2 |
| F8 | `还差 N 位` | 同一屏三处（`viewModels.ts:425`、`MatchingStatusSections.tsx:101`、`:104`） | 同屏重复 | §5 #3 |
| F9 | 入场卡身份行 | `profile-review:977-979` ↔ `profile/index.tsx:623` | 同一 builder 同一字符串 | §2 A1-2 |
| F10 | `活动介绍` | 活动页 `:266` ↔ 小队详情 `:464`（同为 `pool.description`） | 同源同标题 | §2 A4-2 |
| F11 | `退款保证` | 报名弹层 `Modal:112-118`（flag）→ 收银台 `RefundGuaranteeLine`（`:1592`）→ 条款页 | 合规链路的一贯承诺 | **不删**（硬禁区：退款链路） |

---

## 4. 页面 / 点击 / 确认 总表

点击数只统计「推进流程」的点击，不含输入、滚动、选择外的浏览。总数为**估算**，逐段来源见 §1。

| # | 屏（路由） | 前进点击 | 主 CTA → 调用 | 强制确认 | 主要等待态 |
|---|---|---|---|---|---|
| 1 | `pages/index/index` | 0 | — （自动 `reLaunch` nextStep） | — | `正在检查网络…` |
| 2 | `pages/onboarding/onboarding/index` | 0 | — （自动 replace） | — | `正在接上你的进度` |
| 3 | `pages/onboarding/personality-test/index` | 1 + **10~16** | `开始测试` / 每题自动前进 | — | `在整理你的命格卡` |
| 4 | `.../personality-test/results/index` | 1（已登录）/ 2（未登录） | `去看看你的局` / `微信登录，查看谁和你最搭` | ① 微信登录 modal | slot→reveal→bridge 8 段文案 |
| 5 | `pages/onboarding/essential-data/index` | **5** | `下一步 · …` / `继续完善兴趣` | — | `提交中…` |
| 6 | `pages/onboarding/extended-data/index` | 1 + ≥3 | `生成我的入场卡预览` | — | 提交中 / milestone toast |
| 7 | `pages/onboarding/profile-review/index` | 1 | `确认，去挑一场合拍的局` | ② 资料确认 | `入场卡已生效` 720ms |
| 8 | `pages/discover/index` | 1 | 整卡 `OracleCard` | — | 骨架 pill |
| 9 | `pages/pool-registration/index` | **6** | `入座这场X` → `下一步：选择期待` → `确认加入这场局` → `确认无误，锁定席位` | ③ 订座确认弹层 | `报名中…` / `锁定中…` |
| 10 | `pages/payments/event-ticket-payment/index` | 1 + 平台面板 | `确认订座` | ④ 微信支付面板 | `支付中…` / `悦仔正在确认你的支付…` |
| 11 | `pages/payment-verification/index` | 1（仅 H5 回跳路径） | `回到报名页完成报名` | — | `订单确认中` + `已查询 N/10 次` |
| 12 | `pages/matching-status/index` | 0 → 1 | `刷新排桌进度` / `准备开始揭晓` / `查看活动详情` | — （取消报名有 modal） | `排桌中` + 等待卡 |
| 13 | `pages/squad-unboxing/index` | 1 + 翻牌 N | `确认出席 · 锁定座位` | ⑤ 出席确认 | `揭晓小队中…` / `锁定中` |
| 14 | `pages/pool-group-detail/index` | 1 | `进入集结房间` / `分享小分队` / `返回活动` | — | `正在揭晓小队阵容…` |
| 15 | `pages/event-detail/index` | 1 | `进入破冰` / `去评价` | — | `活动详情加载中…` |
| 16 | `pages/event-feedback/index` | **3~4** | `下一步` → `提交反馈` | — | `已提交` 乐观翻转 |
| 17 | `pages/events/index`（足迹） | 1 | 整卡 | — | 骨架卡 |

**首单主路径合计（估算）**

```
1 + (10~16) + 2 + 5 + (1+3) + 1 + 1 + 6 + 1 + 1(支付面板) ≈ 32~38 次点击
强制确认 5 次：微信登录 → 资料确认 → 订座确认 → 微信支付 → 出席确认
```

> 点击数的瓶颈不在任何单屏，而在**屏数（17）与确认数（5）**。第 4 步（提速）因此不适用：没有可对照的时长基线，任何「更快」都是形容词。若要做，先采 `interactionLatency`（已有埋点：`registration_submit`、`seat_lock_confirm`）作为基线，标 `待验证`。

---

## 5. 低风险删除候选（排序）

排序依据：**消除的重复量 ÷ 触碰的用户决策数**。每项都写清「谁在用 / 损失 / 回滚」。

| # | 删除 / 改动 | 位置 | 消除什么 | 谁在用 | 损失 | 回滚 |
|---|---|---|---|---|---|---|
| 1 | `命格卡` → `入场卡` | `personality-test/index.tsx:1388-1389` | 同一次流程内的第二个名词 | 全量新用户 | 无 | 改回 2 个字符串 |
| 2 | 成功页 `meta` 的 `地点 / 时间` | `event-ticket-payment/index.tsx:1118-1131` | 与收银台 ticket 完全重复、且只有区级精度 | 全部付费用户 | 成功页不再复述地点时间 | 恢复 `meta` 数组 |
| 3 | 等待卡的表下 `还差 N 位成桌` | `matching-status/MatchingStatusSections.tsx:104` | 与 headline（`viewModels.ts:425`）同一事实 | 全部待排桌用户 | 无 —— headline 与 `N/M` 已表达 | 改回 1 行 |
| 4 | `正在揭晓小队阵容…` 措辞统一 | `pool-group-detail/index.tsx:302` | 第二次「揭晓」的说法 | 从通知/足迹直达用户 | 无 | 改回 1 个字符串 |
| 5 | `查看活动详情` 标签按目的地生成 | `MatchingStatusSections.tsx:540`、`:582` | 承诺与目的地不一致 | 全部 matched 用户 | 无 | 抽 `ctaLabel` 后回退 |
| 6 | `活动介绍` 卡（小队详情） | `pool-group-detail/index.tsx:461-466` | 与活动页同源同标题 | 已成局用户 | 少一次活动复述 | 单卡 revert |
| 7 | `生成我的入场卡预览` → `查看我的入场卡` | `extended-data/index.tsx:557` | 不存在的「生成」动作 | 全量新用户 | 无 | 改回 1 个字符串 |
| 8 | 到场时间收敛为一处 | `pool-group-detail/index.tsx:712`（或 `event-detail:204`） | 15 vs 10 分钟冲突 | 全部已成局用户 | 无（前提是先定唯一真相） | 改回 1 行 |
| 9 | 「我的」→ `profile-review` 入口 | `pages/profile/index.tsx:455-463`、`:632-643` | 1 个岗位复用 + 1 个残留 onboarding CTA | 已完 onboarding 用户 | 家乡/学历/关系状态在「我的」不再可达 | 单文件 revert |

**第 3 步（简化）—— 删除之后才允许的合并**（不计入上表，因为需要新增而非删除）：

- S1：把 `squad-unboxing` 与 `pool-group-detail` 的两个「揭晓」加载句收敛成一个共享常量（同一件事一次说法）。
- S2：「支付确认中」三个表面（F2）共用一套状态词表，避免用户在 30 秒内读到三种说法。
- S3：`profile-review` 的 `入场卡` 与其 `ProfileArchiveSheet` 的 `完整小档案` 是同一份料的正面/背面 —— 名词可统一为 `入场卡 / 卡片背面`，减少一个概念（`profile-review:1202-1209`、`ProfileArchiveSheet.tsx:221`）。

**明确不删（硬禁区，只可改小）**：退款与取消链路（`RefundGuaranteeLine`、`Modal:112-118`、条款页，F11）、AIGC 角标（`AIContentReportButton` / `AIGCLabel`）、微信审核措辞（`findReviewBlockedVocab` 过滤，`useSquadUnboxingController.ts:819-830`）、鉴权与会话（`useAuthGuard` / 登录 modal）、数据保留。任何涉及它们的「减法」都必须走对应 governance skill 的评审路径，不在本账本的执行范围内。

---

## 6. 需要产品拍板

只列真正两者皆可、且不是我能用证据裁决的项。

**Q1 · 收入场卡 / 身份卡，从「我的」删还是改成只读？**
来源：`pages/profile/index.tsx:455-459` + `profile-review/index.tsx:1338-1367`（无 viewer 分支）。
证据：hero 已用同一段 `entryCardFace` 字符串；`ProfileArchiveSheet` 的 5 个字段（`profile-review:845-856`）里有 2 个（家乡/学历）只在 sheet 内出现。
两条路都成立：删 CTA（少一个岗位，损失 2 个字段入口）或加 `?from=profile` 只读分支（多一个状态，保住字段）。
**这一条不定，A1-2 就不能动。**

**Q2 · 到场时间是 10 分钟还是 15 分钟？**
来源：`event-detail/index.tsx:204`（15）vs `pool-group-detail/index.tsx:712`（10）。
证据：两处都无出处注释、无运营依据。场地方真实要求未知 → `待证伪`。
在拿到场地运营的书面口径之前，两条都不该再写进新文案；收敛动作（A4-1 / #8）等口径确定后执行。

**Q3 · 揭晓前的桌友预览是否保留？**
来源：`MatchingStatusSections.tsx:516-545`（`先看桌友` carousel）。
证据：首次用户在 match 阶段无法自动推进（`controller:825-827`），必须点 `准备开始揭晓`；拼图完成后可先看桌友再进仪式。开箱仪式本身也是逐张翻牌（`TeammateCard`），预览并非唯一知情路径。
支持删：同一批人像印两遍。反对删：「这桌安不安全」的判断可能发生在点开箱子之前。
**两条都有理，属产品判断。** 建议先截图对比两种路径的完成率，再决定。

**Q4 · 支付成功页是否保留「在哪、什么时候」？**
来源：`event-ticket-payment/index.tsx:1118-1131`。
证据：地点此刻只有区级精度（`:1104`），精确场地按 24h 规则未公布；用户在上一屏刚确认过同一组值。
意见：删更干净（#2），但成功页是「截图分享」的高发屏 —— 若分享意图需要这两行，则应保留。`待验证`：查 `pay_success` 之后的分享/截图行为。

---

## 7. 复现方式

```bash
cd /Users/vincentlai/GitHub/JoyJoin_app_v0.1
git rev-parse --short HEAD          # 分析基线 caf2d0e11 / 成文时 4c2a197b8
grep -n "命格卡" apps/mini-program/src/pages/onboarding/personality-test/index.tsx
grep -n "确认，去挑一场合拍的局" apps/mini-program/src/pages/onboarding/profile-review/index.tsx
grep -n "MINI_PROGRAM_ROUTES.profileReview" apps/mini-program/src/pages/profile/index.tsx
grep -n "buildEventCardUrl" -A 18 apps/mini-program/src/lib/utils/eventCardNavigation.ts
grep -n "建议提前 15 分钟到" apps/mini-program/src/pages/event-detail/index.tsx
grep -n "请提前 10 分钟到场" apps/mini-program/src/pages/pool-group-detail/index.tsx
grep -n "showReceiptDetails" -A 4 apps/mini-program/src/pages/payments/event-ticket-payment/components/XiaoyuePaymentReceipt.tsx
grep -n "LIVE_STAGE_DELAY_MS\|setLiveStage('match')" apps/mini-program/src/pages/matching-status/useMatchingStatusController.ts
```
