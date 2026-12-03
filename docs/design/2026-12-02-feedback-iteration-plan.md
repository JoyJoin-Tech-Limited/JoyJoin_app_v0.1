# 测试反馈收尾迭代计划（2026-12-02）

> 范围：测试反馈中尚未动工的 5 组 —— 文案四站（原 4/5/3/2）、原 6、信息减法（原 11/16/18）、主链路（原 17）、兴趣页（原 10/图 3）。
> 不在本计划：Station 0（vivo 组局揭晓页卡死，P0，另行修复）、Station 7（形象栈已删）、Station 10a（fail-closed 导航已在工作区）。
> 状态：**执行中（2026-12-02 深夜）**。Wave A 文案四站、Wave B 信息减法、Wave D 主链路、Wave C 兴趣「其他」代码已落地；统一文案闸门已接入 `npm run guardrails`；UIUX signoff 的 3 个 blocking P1 与 P3-B / E4-A / E4-B 已修。Wave C 合同已由 verifier ACK，18 条 AC 生效；迁移 `0110_custom_interest_topics.sql` 已在本地 apply，staging/production 仍需手动 apply。
> 剩余：真实设备/DevTools 截图、staging/production 迁移 apply、PR。Wave C 10 池影子证据已 PASS；Q1/Q2/Q3 已拍板并落地。工作区实际状态与账本差异在 §5.0 修正。

## 0. 现状账本

| 组 | 站 | 状态 | 已有证据 |
|---|---|---|---|
| 精读 | 1 | 完成（2026-12-02） | 八拍 + 确定性总纲条（标题 + 可拍摄签名；六维数字留在条下 `最高/最低` 标注）+ 主语/标点闸门；`readingBeatsGolden` 快照已更新 |
| 被动天赋 | 2 | 完成（2026-12-02） | 12 条 passive `shortEffect` 改为可拍摄签名（例：`你一坐下，旁边就聊开了。`）；标签改 `自带效果`；`archetypeSkills.test.ts` 锁 12 条 ≤15 字/含你/可观测；并完成 24 条主动/被动归类审计，修正 6 对（spider/rooster/turtle/octopus/cat/dolphin），其余 6 对不动 |
| 氛围卡 | 3 | 完成（2026-12-02） | 12 条 `hiddenStrength` 改为可拍摄场景（例：`没人接话时，你会先开个玩笑垫一下。`）；兜底句改 `先坐下，聊几句，你的气场会自己出来。`；`archetypeAtmosphereCopy.test.ts` 锁 8 类旧句式；`xiaoyueFallback` 仅 `stateLabel` 有消费，其余字段不动 |
| 整套题语法 | 4 | 基本完成（2026-12-02） | 8 个题库文件已做口语化压缩；`scripts/check/check-personality-copy.mjs` 覆盖题干 ≤40 字 / 选项 ≤18 字 / 黑名单 / 微信词 / emoji，HARD 0 并接入 guardrails；Pure 题保留刻意 `[2,1,0,-3]` 梯度 |
| 题干/选项 | 5 | 完成（2026-12-02） | Q51_PureX 中间档改为 `行，一起逛，但别太久`（X 仍 +1）；Q150 复核后保持（分差 2/2/2、四个不同反应、无近义撞车）；全库近义扫描与 `simulate:gate` 仍待补签 |
| 全息卡 label | 6 | 完成（2026-12-02） | 卡身移除 `全息卡面`，海报保留印刷标记；技能标签去胶囊（无底色/圆角/内边距）；`holoCardCtaContract.test.ts` 锁卡身无印章、海报保留 |
| 信息减法 | 8 | 完成（2026-12-02） | 兴趣页、结果页、排桌中、活动详情、基础资料、资料确认、活动反馈已按「一屏一任务 / 最多三层」逐屏删减；`essentialDataLayerContract` / `profileReviewLayerContract` / `eventFeedbackFlow` 锁定关键删除 |
| 文案逐句压缩 | — | Batch 1+2+3 完成（2026-12-03） | Batch 1：兴趣页 4 条、排桌中 6 条、结果页/发现页 2 条，12 条 304→199 字（约 -34.5%）；Batch 2：活动详情/基础资料/资料确认/活动反馈 + `onboardingVoice` / `eventFaq` / `errorBaselines` / `emptyStates`，16 行 before/after 已入 charter §14；Batch 3：`check-copy-length.mjs` TS AST 扫描 1327 条，28 字硬上限 + 49 条基线，0 新增，已接入 guardrails；`batchOneCopyContract` + `resultsCopySync` 契约测试 |
| 主链路 | 9 | 完成（2026-12-02） | `docs/design/2026-12-02-main-flow-ledger.md` 555 行（17 屏 / 约 32–38 taps / 5 次强制确认）；D2 入场卡收口、D3 单一揭晓面接线修复、D4 成功页去重已提交 `0e8ad467a`；Q1/Q3 仍待产品拍板 |
| 兴趣页 | 11 | 完成（Wave C，2026-12-02） | 每类「+ 其他」+ 行内输入 + custom chip；服务端权威归一化/审核表/审核台/语义画像；匹配走 `custom:` 命名空间且 flag 默认关；影子 10 池证据待积累 |

---

## 1. 根因诊断（只写能指到文件的）

### 1.1 原 4 精读：不是"再润色一遍"，是缺一个总纲

- 八拍从 `name` 开始，首拍要求以原型名开头，但**没有一句把"原型名 → 日常语言"翻译出来**。读者读完八拍仍要自己归纳"我到底是什么属性"。
- "没有主语/标点乱"不是模型偶发：`buildTraitReading` 的旧模板大量以"是/会/让"开头，且用破折号、分号串句；`writingCraftValidator` 只查落点，不查主语与标点。
- **修法（两层）**：
  1. **确定性总纲条**（不经过模型）：第一行 `你是典型[原型名]。`，第二行一条可拍摄的签名句（`READING_SIGNATURES`，按 archetype id）；六维最高/最低只作为条下数据标注（`最高：… · 最低：…`，差值 <10 时说 `六维比较均衡`），不再写成人物句。标题数据来自 `displayArchetypeName` / `typicalityLabel`，签名与六维来自静态映射和 `traitEntries`，模型挂了也不会消失。这一条直接回答"我是什么属性"。
  2. **文案闸门加三条**：每一拍必须出现"你"（第二人称主语）；禁止 `；`、连续破折号、括号补充；每拍必须以句号收尾。落在 `scripts/check/check-reading-copy.mjs` + `readingBeats.test.ts`。

### 1.2 原 5 被动天赋：主动是"动作+可见结果"，被动是"形容词+游戏机制"

- 例：主动「三句话内让冷场变暖场」；被动「热闹会自然围着你转」。前者可观测，后者是评价。
- `fullEffect` 是"社交能量恢复速度 +1/分钟"这类游戏数值，页面虽没渲染，但写的时候它就是文案的底层思路。
- **修法**：12 条 passive `shortEffect` 统一改成"你在场时会发生的具体现象"（≤15 字，第二人称可观测），例：`你一坐下，旁边就聊开了。`。标签 `被动天赋` 改为 `自带效果`；被动卡不再显示能量/类型装饰。

### 1.3 原 3 氛围卡：页面读的是 `hiddenStrength`，那是旧声音

- `FinalStage.tsx:738` 直接渲染 `visual.hiddenStrength`，旧兜底句 `你的氛围感不是靠用力营业，而是靠稳定地把气氛带到对的位置。` 正是 tester 说的 AI 句式。
- 12 条 `hiddenStrength` 里高频出现 `你比想象中更…` / `你的X其实是…` / `不是…而是…`，和精读新声音不是同一套。
- **修法**：重写 12 条 `hiddenStrength` + 兜底句；一条只写"一个镜头 + 一个别人能感觉到的结果"，禁止 `不是A而是B`、`你比想象中更`、`其实`、`往往`。`xiaoyueFallback` 只剩 `stateLabel` 被服务端读取，其余字段是死代码，不动。新增 `archetypeAtmosphereCopy.test.ts` 锁住 8 类旧句式。

### 1.4 原 2 整套题语法：题库没有文案闸门，只有内容闸门

- `contentExperienceGuardrail.test.ts` 查的是体验边界，不查句式。8 个题库文件各自生长，选项有的写动作、有的写态度、有的写场景。
- **修法**：新增 `questionCopyLint`（静态、无 LLM）：
  - 题干 ≤40 字，且只能有一个中心（禁止"并且/同时也/以及"式双问）；
  - 选项 ≤18 字，同一题四个选项必须同一语法形态（全是动词短语，或全是场景名词）；
  - 黑名单句式：`不是…而是`、`其实`、`往往`、`某种程度上`、`你会发现`、`真正的…是`；
  - 相邻档位分值差 ≥2（防 1.5 的语义撞车）。

### 1.5 原 1/7/8 题干与选项：Q51/Q150 是模板撞车，不是错字

- 四档模板相邻档只差 1 分，Q51/Q150 的两档在中文里几乎同义。只改字没用，必须改**档位距离**或换一条取舍轴。
- **修法**：Q51/Q150 重写为"两种不同代价"的取舍（不是同一种态度的强弱）；全库跑一次近义扫描（静态同义词表 + 人工复核），把"同义不同档"的题列出来逐题处理；题干统一"你更愿意…"或"哪种更像你"二选一，不混用。

### 1.6 原 6 全息卡 label：它长得就是按钮

- `index.scss:1850` `__pokemon-holo-stamp`：整行、渐变金、圆角 999rpx、阴影、0.6s 后 pop 动画，下面紧跟 `__pokemon-actions` 的真 CTA。视觉上它就是主按钮。
- `__pokemon-skill-label`（1675）也是白底圆角胶囊，和 chip/button 同构。
- **修法**：
  - `全息卡面` 从卡身移除（海报上保留，作为印刷标记）；若必须留，改成右上角小角度水印，无底色、无阴影、无动画、不占整行。
  - 技能标签去胶囊化：无背景、无圆角、小号字距，读作 eyebrow，不读作 chip。
  - 加一条样式契约测试：卡身内只有 `.joy-button` 允许同时具备填充+圆角+阴影。
- **已落地（2026-12-02）**：卡身移除 `全息卡面` 印章；技能标签改为无底色/无圆角/无内边距的 eyebrow；`holoCardCtaContract.test.ts` 锁卡身无印章、海报保留印刷标记。

### 1.7 原 11/16/18 信息减法：不是字多，是"每屏都在解释自己"

- 以兴趣页为例：标题 + 副标题（点按口诀）+ 小悦气泡 + 分类描述 + 卡片元提示 + 底部统计，六层。
- 每层单看都有用，叠在一起就没有重点。
- **修法（先盘点再删）**：
  1. 产出 `docs/design/2026-12-02-text-layer-inventory.md`：逐屏列出文本层、信息归属、能否合并。
  2. 硬规则：**一屏一个任务，最多三层**（主张/标题、一句支撑、一个 CTA）；小悦气泡只能**替换**支撑句，不能新增一层。
  3. 优先删除：兴趣页副标题（移入气泡）、六个分类描述（重复解释"这是什么"）、结果页 `悦仔说` 标签、`你的专属氛围技能` 与 `你的氛围技能卡` 二选一、`聚会续航力` 提示、`全息卡面` 印章。
- **首屏已落地（2026-12-02）**：兴趣页删除副标题、六个分类描述、前四张卡元提示；tap ladder 移入小悦气泡；`extended-data__interest-meta` 只在已选等级时出现。清单见 `docs/design/2026-12-02-text-layer-inventory.md`。

### 1.8 原 17 主链路：不是页多，是重复确认 + 没有进度感

- 现有链路：onboarding（人格题 → 基础资料 → 兴趣 → 资料确认）→ discover → 局详情 → 报名/支付 → 排桌等待 → 组局揭晓 → 群详情 → 活动 → 反馈 → 足迹。
- 已知重复点：
  - `profile-review` 与入场卡预览是两次"确认我是谁"；
  - 支付收银台与报名成功页各说一次费用；
  - `matching-status` 与 `squad-unboxing` 两个揭晓面；
  - 活动详情与群详情各有一个"到场/进群"动作。
- **修法**：先出全链路账本（页数、点击、等待、确认），再做三件低风险删除：确认页合一、揭晓面唯一、费用只说一次。跨页合并（profile-review 并入入场卡预览）单独立项，不混在这一轮。

### 1.9 原 10/图 3 兴趣页

- **图 3（快赢）**：`点一次感兴趣 · 点两次喜欢 · 点三次热衷` 从标题下移进 `coachCopy` 气泡；标题区只留一行。纯文案移动，不动结构。
- **原 10（契约变更，匹配感知）**：每个分类加"其他"写入，且自定义兴趣要参与排桌。
  - 现状：`buildStructuredInterestsPayload` 用 `validateInterestIds` 过滤，封闭分类法外的 id 会被**静默丢弃**；`InterestSelectionDraft` 只有 `topicId + level`；`poolMatchingService` 的兴趣重叠只认分类法 id。
  - **提交时归并，而不是把自由文本直接丢进排桌**：
    1. 归一化（trim / NFKC / 小写 / 去空格与标点）。
    2. 先匹配 `INTEREST_TAXONOMY` 的 `label` 与 `synonyms`：命中则挂到既有 `topicId`，保留 `customLabel` 仅用于展示（例：写"涮锅"→ `hotpot`）。
    3. 未命中则 upsert 到新表 `custom_interest_topics`（`slug` 唯一、`label`、`category_id`、`status: pending|approved|merged`、`merged_into_topic_id`、`use_count`），用户选择记为 `topicId: 'custom:<slug>'`、`custom: true`、`reviewStatus: 'pending'`。
  - **排桌规则**：未审核的 custom 只做**完全相同 slug** 的精确匹配，计分权重与普通共同兴趣一致；不做模糊/近义扩展，避免两个近义写法互相不认。审核通过（approved）后与分类法条目同权；合并（merged）后统一指向目标 id。排桌仍是确定性权威，不新增维度，只扩充兴趣重叠的 id 空间。
  - **审核台**：`/admin/interests` 列出 pending、合并到分类法或另一 custom、拉黑；全部 audit-logged。合并后回填 `user_interests.selections` 的 `topicId`。
  - **语义画像**：pending 标签不进入 embedding（防噪声），approved 才进入；排桌的精确匹配不受此限制。
  - **开关**：`customInterestsMatchingEnabled` 默认关闭，先影子跑（只记录会匹配到谁、不改分组），确认无异常后开启。

---

## 2. 执行波次

### Wave A — 文案真相（Tier 1/2，预计 2–3 天）

先做，因为 tester 的 6 条里 4 条是文案，且都有现成闸门。

| 单元 | 内容 | 主要文件 | 验收 |
|---|---|---|---|
| A0 | 收尾工作区已有 reading-humanization 契约（去三句模板），单独提交 | `readingBeats.ts`、`check-reading-copy.mjs` | 现有测试 + guardrails 绿 |
| A1 | 精读总纲条 + 主语/标点闸门 | `FinalStage.tsx`、`index.scss`、`readingBeats.ts`、`check-reading-copy.mjs` | 12 原型每拍含"你"、无分号/破折号串、总纲条在模型失败时仍渲染 |
| A2 | 12 条被动天赋重写 + 标签改 `自带效果` + 24 条主动/被动归类审计 | `archetypeSkills.ts`、`FinalStage.tsx`、`index.scss`、`archetypeSkills.test.ts` | 每条 ≤15 字、可观测、无游戏数值词；类别/命名/文案三者一致 |
| A3 | 氛围卡 12 条 `hiddenStrength` + 兜底句重写 | `archetypeRegistry.ts`、`FinalStage.tsx`、`archetypeAtmosphereCopy.test.ts` | 禁句式 0 命中；每条含一个具体场景 |
| A4 | 题库语法/长度/黑名单闸门 | `questionsV4*.ts`（8 个）、新 `questionCopyLint` | 全库通过；题干 ≤40 字、选项 ≤18 字、同题同形态 |
| A5 | Q51/Q150 重写 + 近义撞车清单 | 对应题库文件、`questionCopyLint` | 两题四档语义可区分；清单逐题签字 |
| A6 | 全息卡印章/技能标签去 CTA 化 | `FinalStage.tsx`、`results/index.scss`、`holoCardCtaContract.test.ts` | 卡身无 `全息卡面` 印章；技能标签无填充/圆角；海报保留印刷标记；截图复核 |

**顺序**：A0 → A1/A2/A3 并行 → A4 → A5 → A6。A1/A2/A3 都改结果页，A2/A3 先合，A1 的总纲条最后加，避免三次改同一段 JSX。

**跨文案标准（2026-12-02 起）**：A2–A6 的每条文案都要过「拍照测试」——能不能在脑子里拍到场合 + 动作 + 结果。需要读者在分数条上找刻度的程度词（`收得最紧` / `用得少` / `留得少`）直接打回；数字留在数据标注里，不塞进人物句。规则与例子见 `docs/design/2026-12-01-personality-reading-voice.md` 的「可拍摄的签名句」和 `docs/copy/brand-copy-strategy.md` §7。

**技能卡排版（2026-12-02）**：2 列卡片内容宽约 303rpx，22rpx 字号一行约 13.7 字；14–15 字的被动效果会留下 1–2 字孤行。`splitSkillEffect` 在首个 `，` 断成两行，`__pokemon-skill-copy` 用 `white-space: pre-line` + `min-height: 3.2em` 让两张卡等高；不删文案、不改布局。`skillCardLayout.test.ts` 锁行为。

### Wave B — 信息减法（Tier 2，预计 2 天）

依赖 Wave A 定稿，否则删了又要加回来。

1. 盘点 6 个 onboarding 屏 + 结果页 + 3 个活动屏的文本层。
2. 按"最多三层"删：兴趣页副标题/分类描述、结果页重复标签、资料确认页重复摘要。
3. 每条删除必须在盘点表里写"信息去哪了"（合并/移入气泡/删除且不影响决策）。
4. 验收：逐屏 before/after 文本层数；真机截图；无信息缺口投诉项。

**已落地（2026-12-02）**：兴趣页（删副标题、六个分类描述、前四张卡元提示；tap ladder 移入气泡）、结果页（删 `悦仔说` ×2、分隔线 ×2、重复过渡句、续航提示）、排桌中（同一 fill fact 从 4 处收敛到 1 处）、活动详情（删小悦 tip，把 `建议提前 15 分钟到` 移入时间行，客服副标题收成一行）、基础资料（intent 步删重复字段 label、删人生阶段解释 hint）、资料确认（删与 CTA 重复的副标题）、活动反馈（Connections 删重复卡片标题；Wrapup 收成一句上限提示，删每位参与者的重复引导）。逐屏 before/after 见 `docs/design/2026-12-02-text-layer-inventory.md`。B 已全部落地。UIUX 设计复核随后完成，并落地了 P0/P1：活动详情去掉无图的 hero 遮罩、客服按钮去主按钮化、信息行去分隔线；结果页把 `__hero-cta` 降为 tonal、修掉三处 22rpx 低对比文字、收窄中文 eyebrow 字距；资料确认拉开标题与姓名的层级；兴趣页把三档热度差从 2% 拉到可辨识区间；排桌中把等待 hero 缩到 240rpx、删 dots 与 pending hint、把 Match Compass 移到等待卡之后。暂缓项（基础资料气泡内收、活动反馈卡片拍平、P2 装饰）记录在清单 `## 减法后的设计复核（2026-12-02）`。

### Wave C — 兴趣页"其他" + 匹配感知（Tier 3，预计 7–10 天）

1. 图 3 文案移动（可提前到 Wave A 顺手做）。
2. 共享契约：`InterestSelectionDraft` 扩展 custom 字段；`buildStructuredInterestsPayload` 先走归并（taxonomy label/synonyms → custom slug），不再静默丢弃。
3. 服务端：`custom_interest_topics` 表 + 提交校验（1–8 字、每类最多 3 个、内容安全、去重）+ `user_interests.selections` 打标。
4. 排桌：`poolMatchingService` 的兴趣重叠解析 `custom:` 命名空间；pending 精确 slug、approved 同权、merged 重定向；新增影子模式与 kill switch。
5. 审核台：`/admin/interests` 的合并/拉黑/回填，audit-logged。
6. 语义画像：approved 才进 embedding。
7. UI：每个分类末尾 `+ 其他` 磁贴 → 行内输入 → 生成 chip；编辑资料页可删改。
8. 验收：每类最多 3 个、1–8 字、敏感词拦截、刷新/重进不丢；两个用户写同一 slug 能被排进同一组；写"涮锅"归并到火锅；合并后旧数据回填；影子模式无分组变化。

> Tier 3 走 Harness：Sprint Contract 先锁"自定义兴趣不新增匹配维度、不改变现有 6D 权重"，再动 `poolMatchingService`。迁移手动 apply 到 staging 后再部署。

### Wave D — 主链路 + profile-review 合并（Tier 2，预计 3–4 天）

1. 出全链路账本（页数/点击/等待/确认次数），标出重复确认与双揭晓面。
2. 三件低风险删除：确认页合一、揭晓面唯一、费用只说一次。
3. **profile-review 合并**：保留 `profile-review` step id 与 `/api/profile-review/complete` 契约不动，只把页面改成"入场卡正面 + 紧凑编辑项"，删掉独立的摘要复述。这样 `nextStep` 映射、完成态、旧客户端都不受影响。
4. 验收：onboarding 完成只出现一次"确认我是谁"；入场卡在确认页可读；`nextStep` 回归测试全绿；老用户重进不循环。

**顺序建议**：A（快赢 + 影响最大）→ B（依赖 A 定稿）→ C 与 D 并行（C 是后端/匹配，D 是前端/路由，互不阻塞）。若只能先做一件事：A1 + A3，因为"读完不知道属性"和"氛围卡 AI 感"是 tester 最具体的两条。

---

## 3. 闸门与回滚

- 每个 Wave 结束跑：`npm run guardrails`、`npm run typecheck`、相关 workspace 测试、`npm run build:weapp -w mini-program`（UI 改动）。
- 文案类：`check-reading-copy.mjs` 扩成统一 `check-personality-copy.mjs`（精读 + 氛围 + 技能 + 题库），一次扫描四类，避免四套脚本各漏各的。
- UI 类：改 `results/index.scss` 后必须真机/模拟器截图，PASS 才算完；不接受只看代码。
- 兴趣契约：先 `db:push` 本地验证，再 `db:generate -- --custom` + `db:rebuild-journal`；staging 手动 apply 后再部署。新表 `custom_interest_topics` 必须有迁移 + 回填脚本；`/admin/interests` 走 `requireAdmin` + 审计日志，合并操作幂等。
- 匹配类：`poolMatchingService` 的现有匹配快照测试必须全绿；影子模式跑一批真实池，输出"若启用会改变哪些分组"的 diff，diff 为空或全部可解释才开开关。
- 回滚：文案与样式改动按文件回滚；兴趣 custom 字段只增不改，旧数据不受影响；主链路删除若涉及路由，保留 feature flag 或旧入口 7 天；`customInterestsMatchingEnabled` 可即时关回，关回后自定义兴趣仍可展示，只是不参与排桌。

## 4. 已拍板（2026-12-02）

1. `全息卡面`：**从卡身移除**，海报保留作印刷标记。
2. 兴趣"其他"：**匹配感知**。走归并 + `custom_interest_topics` + 审核台 + 影子模式，Tier 3，不把自由文本直接塞进排桌。
3. 主链路：**含 profile-review 合并**。保留 step id 与服务端契约，合并的是呈现与完成动作。

### 补充拍板（2026-12-02 晚）

1. **顺序**：先 Wave D 主链路（3–4 天），后 Wave C 兴趣「其他」（7–10 天）；不并行，避免同时占满前后端 review。
2. **技能卡**：保留 `splitSkillEffect` 的「>9 字在首个逗号断两行」，只更新过时测试断言，不改实现。
3. **揭晓面**：以 `squad-unboxing` 组局揭晓页为唯一揭晓；`matching-status` 只保留等待/状态与入口。
4. **费用**：收银台保留「报名费 + 到店自付」完整拆解；成功页只留一行总额 + 查看明细，不重复长拆解。

其余默认：被动天赋标签改 `自带效果`；兴趣页六个分类描述删除；精读总纲条用确定性数据，不调模型。

---

## 5. 剩余工作执行计划（2026-12-02 晚）

> 目标：把「账本已完成」与「工作区真实状态」拉齐，按可提交、可验收的批次收尾。
> 总工期约 2.5–3 周，Phase 2 与 Phase 1 并行。
> 每个 Phase 结束必须留下一个可回滚的 commit，不再累积 100+ 文件。
> 文案改动一律先读 `docs/design/2026-12-02-copy-charter.md` §5–§9，并在 §14 写 before/after；未记录的文案改动视为未完成。
> UI/UX 改动一律走 `uiux-design-reviewer`：实现前给方向，实现后给截图评审；P0/P1 阻断合并，P2 可记录后延。

### 5.0 Phase 0 — 收敛工作区（0.5 天，先做）

| 任务 | 内容 | 负责 | 验收 |
|---|---|---|---|
| P0-1 | 修 `skillCardLayout.test.ts` 红测：保留 `splitSkillEffect` 的「>9 字在首个逗号断行」行为，改测试断言；补 9/10 字边界与无逗号用例 | taro-engineer | mini-program 相关测试全绿 |
| P0-2 | 拆分 134 项脏改动：文案四站 / 信息减法 / 题库重写 / 揭晓页减法 / 文案模块 分 5 个 commit；无关改动移出本批 | verifier + repo owner | 每个 commit 独立通过聚焦测试 |
| P0-3 | 记录基线：guardrails、typecheck、server/mini-program 测试、build:weapp 数字写入 §5.7 | qa-agent | 基线表可复现 |

**执行记录（2026-12-02 晚）**

- P0-1 完成：`skillCardLayout.test.ts` 保留「>9 字在首个逗号断行」实现，补 9/10 字边界、多逗号、已含换行、真实 12 字串用例；结果页测试 22 文件 / 203 测试全绿。
- P0-2 完成 6 个提交：`8f25b13cf` 文案四站、`73ee332d5` 题库重写、`1204cfbe1` 信息减法、`4087db456` 揭晓页减法、`caf2d0e11` 共享文案模块、`f60db778c` 微信审核词修正。无关改动（dependabot、profile 引用、guidance、share、screenshot 工具）留在工作区，未混入本批。
- P0-3 基线：guardrails PASS 0 error / 13 warning；mini-program、server、shared typecheck 全绿；结果页 203、信息减法 290、squad 288、pool-registration + 支付 137、shared copy 86、shared personality 183、server reading 113、server theme 5 全过；`build:weapp` 主包 zip 1.24 MB / raw 2.55 MB，总包 6.68 MB，`verify:subpackage-styles` 19 页全过。
- C1-1/C1-2 草稿：`scripts/check/check-personality-copy.mjs` 已能扫描 7 个题库 / 177 题 / 698 选项 + 12 氛围 + 12 技能；精读 gate PASS，氛围/技能 0 违规，hard 0；微信审核词 2 处已修。选项档差启发式当前 502 条 SOFT，需收窄到单轴题后再决定是否进 guardrails。
- C1-3 部分完成：Q51_PureX 的 +1 档从「行，反正周末也没事」改为「行，一起逛，但别太久」（`4c2a197b8`），四档现在是积极 / 有边界地接受 / 犹豫 / 拒绝，分值仍为 2/1/0/-3；Q150 复核为 2/2/2 档差且四种反应可区分，不改。全库近义撞车签字表和 `simulate:gate` 仍待做。
- C1-4 完成记录：`docs/design/2026-12-02-copy-charter.md` §14 已补 16 条 before/after，覆盖活动详情、基础资料、资料确认、活动反馈、onboardingVoice、eventFaq、errorBaselines、emptyStates；逐屏删除去向在 `text-layer-inventory.md`。

### 5.1 Phase 1 — 文案收口（2 天）

| 任务 | 内容 | 负责 | 验收 |
|---|---|---|---|
| C1-1 | 把 `check-reading-copy.mjs` 扩成统一 `check-personality-copy.mjs`：精读 + 氛围 + 技能 + 题库，先 report 模式出违规清单，清零后接入 guardrails | taro-engineer + ai-engineer | 一次扫描四类；0 违规或全部登记基线 |
| C1-2 | 落地 `questionCopyLint`：题干 ≤40 字单中心、选项 ≤18 字同形态、黑名单句式、相邻档差 ≥2；附加微信审核词（匹配/社交/灵魂/撮合/AI）与 emoji 检查 | taro-engineer | 8 个 `questionsV4*.ts` 全过；分值不变 |
| C1-3 | A5 收尾：重写 Q51_PureX 与 Q150 为「两种不同代价」；全库近义撞车扫描 + 逐题签字表 | taro-engineer + product-manager | 四档两两可用一句话区分；`npm run simulate:gate` 绿；分布无异常漂移 |
| C1-4 | Batch 2：活动详情、基础资料、资料确认、活动反馈逐句压缩；把工作区已改的 `onboardingVoice.ts`、`eventFaqCopy.ts`、`errorBaselines.ts` 等补进 charter §14，违规的改回 | copy-humanization + taro-engineer | charter §14 表完整；文案闸门绿；无未登记文案 diff |
| C1-5 | Batch 3：source-lock + 文案长度扫描基线；补 `resultsCopySync` 等契约测试 | taro-engineer | 基线进 guardrails；后续新增文案会被拦截 |

**C1-5 完成记录（2026-12-03）：** `scripts/check/check-copy-length.mjs` 已接入 `npm run guardrails`；TS AST 扫描 1327 条，28 字硬上限，49 条基线，0 新增；`batchOneCopyContract.test.ts` 锁 Batch 1，`resultsCopySync.test.ts` 锁结果页同步；charter §15 记录基线分布与边界。
| C1-6 | UIUX checkpoint：四屏 before/after 截图交 `uiux-design-reviewer`，确认行数变化没有破坏层级/留白 | uiux-design-reviewer | PASS；P0/P1 已修 |

**文案规则（本 Phase 硬约束）**：每条过「拍照测试」（场合 + 动作 + 结果）；禁 `不是…而是`、`其实`、`往往`、`你会发现` 等 charter §7 句式；数字只进数据标注；删除的文案必须在 `text-layer-inventory.md` 写「信息去哪了」；微信可见文案不使用「匹配/社交/灵魂/撮合/AI」。

### 5.2 Phase 2 — UIUX 收口（1 天，与 Phase 1 并行）

| 任务 | 内容 | 负责 | 验收 |
|---|---|---|---|
| U2-1 | 揭晓页减法评审：`squad-unboxing` 删除桌卡/海报/openingHook/groupDynamics 后，按 default / empty / long-text / venue-unassigned 四态截图评审 | uiux-design-reviewer | PASS；P0/P1 已修；P2 记录 |
| U2-2 | 处理 inventory 里的暂缓项：基础资料气泡内收、活动反馈 `__expander` 拍平 + `__purpose-hint` 测试锁、结果页 `__pokemon-corner-shine`；逐项做/明确延期 | taro-engineer + uiux-design-reviewer | 每项有结论；做过的有 PASS |
| U2-3 | 技能卡断行确认：两行是否平衡、是否出现孤字；若设计师要求不拆行，则改 `splitSkillEffect` 并重跑布局契约 | uiux-design-reviewer | 视觉 PASS + 测试绿 |
| U2-4 | 建 `docs/design/2026-12-02-uiux-signoff.md`：屏 / 状态 / 结论 / 日期 / 截图路径 | uiux-design-reviewer | 所有改动屏有签字 |

**评审协议**：实现前给一段方向说明（层级、主 CTA、删留理由）；实现后用 `mini-program-screenshot-workflow` 出图，覆盖 default / empty / loading / error / 长文案；P0/P1 不修完不进下一个 Phase。

**执行记录（2026-12-02 晚）**：U2-4 已产出 `docs/design/2026-12-02-uiux-signoff.md`（4 帧 H5 评审，零 P0）。3 个 blocking P1 已修并重新出图：S1-A 揭晓 chip 改为实心主色动作，P3-A 完播页收敛为一条状态 + 一条动作，P3-C 庆祝期隐藏并守卫 `修改资料` / `完整小档案`。P3-B / E4-A / E4-B 同步修掉；S2-A 与 P2 列表仍开。U2-3 已按拍板保留 `splitSkillEffect` 断行，只更新过期断言；14 项技能卡布局测试绿。U2-2 暂缓项未动。缺口仍是 §7 的 empty / long-text / venue-unassigned / resting / 加载错误状态和真机截图。

### 5.3 Phase 3 — Wave D 主链路（3–4 天，Tier 2）

| 任务 | 内容 | 负责 | 验收 |
|---|---|---|---|
| D1 | 出全链路账本：页数 / 点击 / 等待 / 确认次数，标出重复确认与双揭晓面，落到 `docs/design/2026-12-02-main-flow-ledger.md` | product-manager + taro-engineer | ✅ 555 行账本已出；17 屏 / 约 32–38 taps / 5 次强制确认 |
| D2 | 入场卡收口：`命格卡`→`入场卡`；`生成我的入场卡预览`→`查看我的入场卡`；「我的」入口改为只读查看分支（或删除，Q1 拍板）；不再声称「确认页合一」 | taro-engineer + uiux-design-reviewer | 同一产品同一名字；`nextStep` 回归绿 |
| D3 | 单一揭晓面：以 `squad-unboxing` 为唯一揭晓，`matching-status` 只留等待/状态与入口；修 CTA 标签与 destination 不一致、pre-reveal bypass、loading 文案分叉；pre-reveal carousel 去留 Q3 拍板 | product-manager + taro-engineer + uiux-design-reviewer | 无两个揭晓面；事件不丢；可回滚 |
| D4 | 成功页去重：删除成功页 `meta` 地点/时间（与收银台 ticket 重复，且只有区级地点）；费用拆解保留在收银台，成功页金额行已因 provenance guard 结构性隐藏，不得删费用透明 | product-manager + uiux-design-reviewer | 两页不重复同一事实；无信息缺口 |
| D5 | 验收：点击/等待次数下降；老用户重进不循环；旧客户端不受影响；`nextStep` 回归绿 | qa-agent | 回归清单全绿 |

**D1 结论（2026-12-02）**：账本见 `docs/design/2026-12-02-main-flow-ledger.md`。四个原假设里，只有两个成立：

- **「身份确认两次」不成立**：`FinalStage` 不打印 displayName；重复的是「确认你是哪种人」这个动作，不是身份资料。真正的问题是命名分裂（`命格卡` vs `入场卡`）、「我的」把 onboarding 页当查看器、以及 `生成我的入场卡预览` 承诺了不存在的生成步骤。
- **「费用拆解两次」不成立**：成功页金额行被 `showReceiptDetails` 的 provenance guard 挡住；真正的重复是成功页 `meta` 的地点/时间，且地点只有区级。
- **「两个揭晓面」部分成立**：live overlay → ceremony 是有意的两段；缺陷是 `查看活动详情` 在 `!hasRevealed` 时落到 squad-unboxing，`准备开始揭晓` 无条件 bypass `hasRevealed`，以及 loading 文案 `正在揭晓小队阵容…`/`揭晓小队中…` 分叉。
- **「到场动作重复」不成立**：`确认出席` 只在 squad-unboxing；group detail 的动作是集结房间/分享/返回活动。重复的是 4 行场地/主题信息和活动介绍，外加 10 分钟 vs 15 分钟到场文案冲突。

低风险删除候选（按 D1 排序）：① `命格卡`→`入场卡`；② 成功页 `meta` 地点/时间；③ 等待卡 `还差 N 位成桌`（headline 已有）；④ 揭晓 loading 文案统一；⑤ CTA 标签按 destination 生成；⑥ group detail `活动介绍` 卡；⑦ `生成我的入场卡预览`→`查看我的入场卡`；⑧ 到场时间统一（缺来源，Q2）；⑨ 「我的」入场卡入口（Q1）。

拍板（2026-12-03）：Q1 删除「我的」入场卡 CTA；Q2 统一提前 15 分钟；Q3 删除 matching-status 揭晓前轮播，squad-unboxing 唯一揭晓面。Q4 成功页地点/时间已在 D4 删除。

### 5.4 Phase 4 — Wave C 兴趣「其他」（7–10 天，Tier 3）

| 任务 | 内容 | 负责 | 验收 |
|---|---|---|---|
| C0 | ✅ Sprint Contract 已 ACK：18 条 AC + Harness pillars；锁「自定义兴趣不新增匹配维度、不改 6D 权重」、flag 默认关、影子模式、迁移与回滚 | verifier + backend-engineer | `.git/.orchestration/sprints/sprint-contract.20261202_custom_interests.md`；gate `ok:true` |
| C1 | ✅ 共享契约：`InterestSelectionDraft` 扩 `customLabel/customCategoryId`；`buildStructuredInterestsPayload` 归一化 + taxonomy 优先 + custom slug；`customInterests.test.ts` 8 测 | backend-engineer | `涮锅`/`ＨＯＴＰＯＴ`→hotpot；custom 保留 |
| C2 | ✅ 数据：`custom_interest_topics`（slug 唯一、category、status、merged_into、use_count）+ 迁移 `0110`；journal 同步；本地已 apply | backend-engineer | 表/索引/check 已建；staging/production 待手动 apply |
| C3 | ✅ 服务端校验：1–8 字、每类 ≤3、内容安全、批量 upsert、`use_count` distinct-user、限流、coded errors | backend-engineer | `customInterestValidation.test.ts` 8 测；本地 smoke 通过 |
| C4 | ✅ 排桌：`custom:` 解析 + 独立 `preloadCustomInterestTopics` + flag-off 全量排除非 taxonomy；shadow 双跑使用**全新 `pairScoreCache` + alternate interestsCache** | backend-engineer | `customInterestMatching.test.ts` 7 测；`interestSignalBoundary` 9 测 |
| C5 | ✅ 审核台 `/admin/interests`：pending 列表、通过/合并/拉黑、audit-logged、幂等；用户兴趣卡仍显示持久化 label | backend-engineer + admin-client | admin RBAC 4 路由全过；`AdminInterestsPage` |
| C6 | ✅ 语义画像：仅 approved 进 `profile_document`；`customTopicVersion` 进入版本向量；审核动作 bump `updated_at` 并 queue | ai-engineer | `userSemanticProfileService.test.ts` 含 approved-only + version 测试 |
| C7 | ✅ UI：每类末尾「+ 其他」→ 行内 1–8 字输入 → chip；超长/重复/每类上限/断网/服务端错误；草稿带 `customLabelsById`/`customCategoriesById`；编辑资料可删改 | taro-engineer | typecheck/build PASS；真实设备截图待补 |
| C8 | ✅ 验收与灰度：10 个 `is_test_pool` 池影子审计 PASS（0 分组变化）；flag 仍默认关，开启需 staging/生产迁移 + 真实设备验收 | qa-agent + product-manager | `eligiblePools: 10` / `poolsWithMembershipDelta: 0` / `status: PASS` |

**回滚**：`customInterestsMatchingEnabled` 即时关回；custom 字段只增不改；关回后自定义兴趣仍展示，只是不参与排桌；旧入口保留 7 天。

### 5.5 Phase 5 — 验证与发布（1–2 天）

| 任务 | 内容 | 负责 | 验收 |
|---|---|---|---|
| V1 | Station 0 复核：vivo 组局揭晓页卡死是否仍复现；仍复现则转 P0 debug，阻断发布 | debug + qa-agent | 有复现结论/修复证据 |
| V2 | 真机矩阵 + 截图：iOS / Android / vivo；所有改动屏 default / empty / loading / error / 长文案 | qa-agent | 截图归档 |
| V3 | 性能闸门：改动屏跑 `performance-audit`（流畅度/速度/设备适配） | qa-agent | PASS / WARN / BLOCK 有结论 |
| V4 | 全量闸门：`npm run guardrails`、`npm run typecheck`、server + mini-program 测试、`build:weapp`、`verify:subpackage-styles`、新文案闸门 | qa-agent | 全绿 |
| V5 | 文档同步：本计划、charter §14、inventory、`docs/agent-context/*`、发布清单 | docs-sync | 无过期描述 |
| V6 | 交付：PR 按 Phase 拆分；staging 先 apply 迁移；flag 全关；Harness completion gate | verifier | 可回滚、可发布 |

### 5.6 顺序、依赖与人员

- **关键路径**：P0 → C1（闸门 + 题库）→ C1-4（Batch 2）→ D → C；U2 与 C1 并行。
- **建议排期**：Day 1 P0 + C1-1 报告 + D1 启动；Day 2–3 C1 修复 + Batch 2；Day 4–7 D；Day 8–17 C；Day 18–19 V。
- **角色**：taro-engineer（UI/题库/文案落地）、backend-engineer（Wave C 服务端/匹配）、ai-engineer（embedding）、product-manager（D1/D3/D4 决策）、uiux-design-reviewer（所有 UI 改动签字）、verifier（合同/提交审查）、qa-agent（验收/设备）、debug（Station 0）。
- **模型建议**：Tier 1/2 用 DeepSeek V4.1 Flash 足够；Wave C 的匹配改动走 Harness + 最强推理档，不用快模型省这一步。

### 5.7 风险与回滚

| 风险 | 缓解 |
|---|---|
| 题库已改 680 行但无闸门，可能语义漂移 | C1-2 闸门先 report 后 fail；C1-3 近义签字 + `simulate:gate` |
| 134 项脏改动混在一起，无法回滚 | P0-2 五段提交；每段独立测试 |
| 费用透明被「只说一次」误删 | 收银台保留完整拆解；成功页只留摘要 + 明细入口；D4 设计师签字 |
| 自定义兴趣改变排桌结果 | C0 合同锁 6D；C4 影子 diff；C8 flag 默认关 |
| UIUX 评审成为瓶颈 | 每个 Phase 前批量备图；P0/P1 才阻断，P2 记录 |
| Station 0 未修 | V1 阻断发布，不并入本计划 |

### 5.8 Definition of Done

- [ ] 原 1/2/3/4/5/6/7/8/10/11/16/17/18 全部关闭，或有明确延期结论与负责人。
- [ ] charter §14 Batch 2/3 表完整；统一文案闸门进 guardrails。
- [ ] 所有改动屏有 `uiux-design-reviewer` PASS 或 P2 延期记录。
- [ ] Wave C 合同 ACK、迁移已 apply staging（本地已完成；staging/production 待手动）、flag 默认关、影子报告附上（10 池 PASS，0 分组变化）。
- [ ] Station 0 有复现/修复结论。
- [ ] guardrails / typecheck / tests / build / performance audit 全绿。
- [ ] 文档同步完成；每个 Phase 有可回滚 commit。
