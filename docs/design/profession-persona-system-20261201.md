# 职业画像系统（Occupation Persona）— 综合方案

- 日期：2026-12-01
- 状态：待批准（P0+P1 可开工，P2 需内容审核资源）
- 范围：`apps/mini-program` 职业采集/入场卡/入场卡海报 + `packages/shared`（职业目录、画像表）+ `apps/server`（canonical 落库与 DTO）
- 相关：`docs/agent-context/onboarding.md`、`docs/agent-context/first-principles` 无、`PRODUCT_REQUIREMENTS.md` §46（定价无关，仅作术语参考）
- 视觉层：`docs/design/profession-persona-visual-spec-20261201.md`（四种知识状态的阶梯、追问气泡、拒答收敛；不改本文决策）

---

## 0. 一页结论

**根因不是文案，是职业被采集但从未被消费。**

用户花 5 步选出来的「投行(IBD)」，在系统里只有两处落点：`users.occupationId`（存的是**用户原话**）和 `users.standardizedOccupationId`（canonical id，落了库但**没有任何展示面读它**）。全站 20+ 处对"行业"的消费统一走 `industryNicheLabel || industryCategoryLabel`，于是卡片只能说「金融服务」。问卷问的是职业，产品说的是行业，特质说的是原型——三句话来自三个系统，用户感到割裂是必然的。

**决定：把职业升级为第一类公民，但把它的输出限制为「一句话」，并且人格测试拥有否决权。**

理由：
- 职业能提供的是**情境**（投行 = 高 stakes + 精度 + 多方协调），不是**人格**。把情境说成人格就是刻板印象；把情境说成情境，才有信息量。
- 人格测试是唯一有用户输入的权威。职业只能当假设，假设与实测冲突时系统必须说"你不一样"，而不是硬贴标签。
- 一句话的输出天然解决"没有 anchor"和"四套词汇"——因为只剩一句。

---

## 1. 问题陈述

### 症状

| # | 症状 | 用户感知 |
|---|---|---|
| S1 | 三枚特质 chip 是 `archetypeChemistry.keyTraits` 常量，职业零参与 | 「你凭什么从我的职业看出这个」 |
| S2 | 横幅填的是 `industryCategoryLabel`（金融服务），不是用户写的 IBD | 「我填了投行，它没记住」 |
| S3 | 入场卡职业行查 canonical 失败 → 空 → 回落到行业 | 「我的职业不见了」 |
| S4 | 卡片同时出现原型 traits、ACOEXP「相处方式」、行业、lifeStage | 「四套词汇，没有一句在解释另一句」 |

### 根因

1. **采集与消费断链**：`standardizedOccupationId` 写入后无读取方；展示层只认 industry 三件套。
2. **权威未定义**：没有人规定"关于这个人的判断，谁的优先级最高"，于是四套词汇平权并列。
3. **断言无出处**：特质、稀有度、同伴数、进度条都是"长得像数据"的常量。

---

## 2. 已锁定决策

| ID | 决策 | 取代了什么 |
|---|---|---|
| D1 | 删除职业页的三枚特质 chip 组与「吃香」因果句 | 假归因（S1） |
| D2 | 职业展示读 canonical → 回退用户原话 → 否则「职业待补充」，**永不用行业顶替** | 精度丢失（S3） |
| D3 | 用「三事实一行」替代 banner + chips + 社证白卡三块 | 无锚点、块太多（S4） |
| D4 | 职业用于**话题钩子**，不用于性格判断 | 用职业推人格 |
| D5 | 职业画像 = 情境 → 倾向 → 差异，测试有否决权 | 行业→特质查表 |
| D6 | 覆盖率靠「20 职业 + 12 类别兜底」，不建 1000×12 矩阵 | 全量映射 |
| D7 | embedding 只用于把长尾职业映射到最近 cluster，不直接推特质 | embedding 推特质 |
| D8 | 删除不可验证的"数据型断言"：稀有度百分比、`共 N 个`（实际渲染 4）、四条结构性满格进度条、无条件同伴数 | 假数据感 |
| D9 | 不设计"分享版收敛"：分享海报本就不含小档案字段，约束对象是截图，无法用代码解决 | 无效的隐私妥协 |

### 明确拒绝

- **行业→特质查表**：刻板印象、不可维护、与人格测试争夺权威。
- **给假陈述补一个"来源"锚点**：比没有出处更贵——用户一旦发现出处是编的，整张卡作废。
- **AI 实时生成职业特质**：不可复现、不可审计、成本换不来可信度。
- **把职业倾向喂给排桌打分**：匹配权威仍是 ACOEXP + 兴趣信号。

---

## 3. 现状证据

| 事实 | 位置 |
|---|---|
| 特质 chip = elephant 的 `keyTraits` | `apps/server/src/archetypeChemistry.ts:116-121` |
| 横幅为硬编码模板，填 category | `apps/mini-program/src/components/ProfessionChatOverlay.tsx:1253` |
| LLM 路径把**用户原话**写进 `occupationId` | `ProfessionChatOverlay.tsx:681` |
| 确认时提交 `occupationId`（原话） | `ProfessionChatOverlay.tsx:942-971` |
| `updateFullProfileSchema` 允许 `standardizedOccupationId` | `packages/shared/src/schema/_definitions.ts:915` |
| 落库直接 spread，无 canonical 化 | `apps/server/src/repositories/usersRepo.ts:202-209` |
| 卡片只读 `industryNicheLabel \|\| industryLabel` | `pages/onboarding/profile-review/index.tsx:569` |
| 卡片从不读 `standardizedOccupationId` | 全仓 grep 0 命中（客户端） |
| 全站"行业"消费统一走 niche → category | `routes/domains/{userEventPools,blindBoxEvents,matchExplanations}.ts` 共 6+ 处 |
| 分享海报显式排除全部小档案字段 | `lib/onboarding/insightPoster.ts:22` |
| 稀有度是原型常量（12 个值合计 100） | `archetypeRegistry.ts` `rarityPercentage` |
| 卡背 `共 8 个`，实际 `slice(0,4)` | `lib/onboarding/entryCardFacts.ts:96` |

---

## 4. 目标架构

```
             ┌──────────────────────────────┐
  用户原话 →  │ 职业解析（exact/synonym/向量） │ → standardizedOccupationId
             └──────────────┬───────────────┘
                            │
        ┌───────────────────┴────────────────────┐
        │                                        │
   事实层（可验证）                        画像层（可推断）
   职业标签 / 原型 / 兴趣                 工作情境 → 行为倾向
        │                                        │
        └──────────────┬─────────────────────────┘
                       │  与 ACOEXP 实测对比
                 ┌─────┴─────┐
            典型 / 差异 / 沉默
                       │
                 一句话输出（唯一）
```

### 三个输出态

| 态 | 条件 | 输出 | 例 |
|---|---|---|---|
| 典型 | 倾向与实测差 < 12，conf ≥ 0.7 | 「职业默认设置」 | `这份工作通常让人先看风险，再开口` |
| 差异 | 差 ≥ 20，conf ≥ 0.7 | 「你不典型」 | `同行多半更收着，你在局里会先热场` |
| 沉默 | conf < 0.55，或 12 ≤ 差 < 20，或数据缺失 | 不输出（版面不留空行） | — |

**关键：差异态的锋利度来自对照，不来自断言。** 查表永远说不出"你不像投行人"。

---

## 5. 数据规格

### 5.1 工作情境（`packages/shared/src/occupations/workStructure.ts`）

```ts
export type WorkStructure = {
  occupationIds: string[];          // canonical OCCUPATIONS.id
  stakes: number;                   // 0-1 决策后果
  precision: number;                // 容错空间（反向）
  coordination: number;             // 跨方协作密度
  persuasion: number;               // 对客/对上说服
  ambiguity: number;                // 信息不全程度
  novelty: number;                  // 变化频率
  basis: string;                    // 标注依据（审计/内容复核用）
};
```

- 覆盖：20 个职业精确标注 + 12 个 `industryCategory` 兜底（兜底 conf 0.55）。
- 未收录职业：embedding 找最近 cluster（`cluster_matched=true`，conf × 0.7），否则沉默。

### 5.2 倾向规则（`packages/shared/src/occupations/traitRules.ts`）

```ts
export const PERSONA_TRAITS = [
  'affinity', 'openness', 'conscientiousness',
  'emotionalStability', 'extraversion', 'positivity',
] as const;

export type TraitRule = {
  dim: WorkStructureDim;            // stakes / precision / coordination / persuasion / ambiguity / novelty
  trait: (typeof PERSONA_TRAITS)[number];
  weight: number;                   // -1 ~ 1
  basis: string;                    // 一句话因果，内容团队要能审
};
```

> 实现修正（2026-12-01）：草稿这里列的是 HEXACO 名字（agreeableness / neuroticism /
> honestyHumility），但产品实测的是 ACOEXP 六维。落地按真实 ACOEXP 名实现，
> 否则映射会静默错位。

- 规则总数 ≤ 20 条；每条必须能解释"为什么这个情境训练出这个倾向"。当前 8 条：
  precision→conscientiousness +0.8、stakes→conscientiousness +0.35、
  stakes→emotionalStability −0.35、coordination→affinity +0.55、
  coordination→extraversion +0.25、persuasion→extraversion +0.5、
  ambiguity→openness +0.5、novelty→openness +0.4。
- **positivity 没有规则**：工作结构无法诚实推出情绪表达倾向，它永远不会出现在先验里。
- 计算：`prior = 50 + 50 × Σ(w × centered(dim)) / Σ|w|`，其中
  `centered = (dim − 0.5) × 2`。不把维度居中，所有先验都会偏向两端，
  每个用户都会被判成"和同行不一样"。

### 5.3 话题钩子（`packages/shared/src/occupations/conversationHooks.ts`）

```ts
export type ConversationHook = {
  occupationIds: string[];
  fallbackCategories?: string[];
  hooks: string[];                  // 2-3 条，第一条最通用
  avoid?: string[];                 // 明令禁止的角度
};
```

### 5.4 示例：`investment_banker`

```ts
// workStructure
{ occupationIds: ['investment_banker'],
  stakes: 0.9, precision: 0.85, coordination: 0.8,
  persuasion: 0.7, ambiguity: 0.65, novelty: 0.4,
  basis: '交易文件容错低、多方（客户/律师/审计）协同、结果滞后' }

// traitRules（节选，与实际规则一致）
{ dim: 'precision', trait: 'conscientiousness', weight: 0.8,
  basis: '容错空间小的岗位，通常训练出先检查再交付的习惯' }
{ dim: 'stakes', trait: 'emotionalStability', weight: -0.35,
  basis: '后果显性的岗位，风险警觉更高（不等于焦虑）' }

// 先验（50 为中性，实测已锁进 personaPrior.test.ts）
// affinity 80 / openness 54 / conscientiousness 87 /
// emotionalStability 10 / extraversion 73 / positivity 无规则不输出

// hooks
{ occupationIds: ['investment_banker'],
  hooks: ['最近在跟哪个案子', '一周里有几晚是能准点走的', '看一家公司最先看哪张表'],
  avoid: ['收入', '职级', '加班炫耀'] }
```

### 5.5 覆盖与兜底优先级

`精确职业 → segment → category → 沉默`。每一级都写 `conf` 与 `matchedBy`，客户端不参与判断。

### 5.6 群体特质 pill 表（2026-12-08 修订，取代 §5.3 的句子形态）

职业卡展示的是**群体**特质，不依赖人格测试，因此不参与先验/实测比较。三层分工：

| 层 | 内容 | 依赖测试 | 实现 |
|---|---|---|---|
| 工作要求 | 「容错极低，交付前要经三方核对」 | 否 | `workStructure.basis`（未上卡） |
| 群体特质 | 「细节控 · 稳场」 | 否 | `groupTraitLabels.ts` → pill |
| 个人比较 | 「同行 69，你 95」 | **是** | 入场卡 `resolvePersonaPrior` + `buildPersonaLine` |

选择仍由 §5.3 的 `traitRules` 驱动（MECE：按 trait 去重、按行为域去重、允许少于三条），但**输出单位从句子改为 2–5 字标签**：

```ts
type GroupTraitLabel = { text: string; kind: 'cause'|'cost'|'irony'|'metaphor'|'act'; object: string }
// 表：OCCUPATION_TRAIT_LABELS（20 行）+ CATEGORY_TRAIT_LABELS（12 行）
```

- **每个标签必须声明 `kind` 与 `object`**：`kind` 决定它是否有深度（`act` 只描述行为，独占一行即判浅；`cause`/`cost`/`irony`/`metaphor` 计入深度），`object` 是语义场（同一行两个标签不得同场，否则又说了一遍风险）。
- **为什么放弃句子**：模板会让 32 行共享 8 句（「同行多半会先检查一遍再开口」同时属于律师、医生、制造业），区分度归零；逐行手写句子成本过高且不可校验。标签可以逐行手写还保持可审计。
- **冻结表，运行时零 LLM**：智能只在离线产线（生成候选 → 打分 → critic 复审 → 人审 → 冻结），与 miniscript / flash story 同一模式。
- **CI 不变量**（`scripts/check/check-group-trait-labels.mjs`，已进 guardrails 链）：覆盖 / 锚定 / 深浅 / 同域不冲 / 行内不重复。形式规则：2–5 字、无标点、无 emoji、禁虚词、禁反向、禁评价、禁微信审词。
- **注意**：`check-brand-font-coverage` 会扫注释与字符串，待发布字体 subset 缺字时必须改文案而不是重生成字体。

#### 5.6.1 标签命名标准（2026-12-08 定稿）

通用规则见 [`docs/copy/brand-copy-strategy.md`](../../copy/brand-copy-strategy.md) §7「The label test」。此处只记本表的落地约定：

1. **表头承担主语**：卡上表头为 `同行大多`，pill 只做纯谓语，不在每条里重复「同行」。
2. **结构必须是「领域 + 倾向」**：`细节控`＝细节＋控、`守规矩`＝规矩＋守、`话密`＝话＋密。**没有领域就是废词** —— 这是"具体"的可执行定义。
3. **中立客观**：禁评价词（不怕／爱／好／较真／输不起／最坏）。`冷场不怕` 说的是"不怕某情况"，`稳场` 说的是"是什么人"，只有后者是特质。
4. **可否认性是最深层判据**：当事人能说"这不是我"才算标签；`赋能`／`专业高效`没人能否认，也就没人能认出。
5. **数据决定条数**：工作结构只推得出一条信号就只出一条（教师＝`自带讲台`、HR＝`识人`），不凑三条。

已核准样例（用户逐行确认过的基线，其余职业按同一结构铺开）：

| 行 | pills |
|---|---|
| 投行 | 细节控 · 稳场 |
| 律师 | 话密 · 讲证据 |
| 医生 | 谨慎 · 慢性子 |
| AI 研发 | 慢热 · 较真 |
| 教师 | 自带讲台 |
| HR | 识人 |
| 销售 | 自来熟 · 圆场王 |
| 公务员 | 守规矩 · 不抢话 |

**流程教训（防止再走一遍）**：前四轮修订全是否向清单（不要 AI 味／不要评价词／不要成语／不要抽象），只能排除不能收敛，越改越散；第五轮引入正向标准（领域＋倾向 → 场景画面 → 可否认性）后方向才出现。根本诊断：这件事是**命名**，不是提炼 —— 提炼是删，命名是准。

---

## 6. 门槛与沉默

| 闸门 | 规则 | 失败行为 |
|---|---|---|
| 覆盖 | 精确 1.0 / segment 0.75（无表，永不命中）/ category 0.55 / 无 0 | conf < 0.55 沉默 |
| 冲突 | `|userScore - prior| ≥ 20` 且该条经精确职业匹配 | 转差异叙事 |
| 灰区 | `12 ≤ 差 < 20` | 沉默 |
| 一致 | 差 < 12 且 conf ≥ 0.7 | 典型态 |
| 用户否决 | 该用户对该条点过「这不是我」 | 永久沉默（P4） |

补充约束（实现中锁定，比草稿更严）：

- **category 匹配永远不说 difference。** 0.55 的行业粒度只够说"同行通常…"，
  拿它下"你和同行不一样"的断言等于用粗数据指控一个人。差异态要求
  `matchedBy === 'occupation'` 且 conf ≥ 0.7。
- **无 ACOEXP 分数时沉默**，缺失维度不补 50；补默认值会把"没测"变成"测出中等"，
  进而编出一个不存在的差异。
- 典型态只在先验 ≥ 60 或 ≤ 40 时开口，中间段即使判定一致也不输出 ——
  "约等于路人"不是观察。

**测试是权威。** 任何实现若在冲突时"综合一下"，视为违反本方案。

---

## 7. 文案规范

- **voice owner**：事实行 = 系统；画像行 = 悦仔（第一人称"我"可省，但口吻属于观察，不属于判定）。
- **禁用**：能力判断（"你很适合"）、收入/成功预测（"会很吃香"）、绝对化（"你们这行都"）、数字化的群体比例（"83% 的同行"）。
- **允许**：`这份工作通常…`、`同行多半…`（仅差异态，不加数字）。
- **AIGC 角标**：本系统全部确定性输出，不加 AIGC 角标；只有 LLM 生成的「悦仔的观察」保留。
- 一句话上限：24 个汉字（超出换行会破坏"一行"的承诺）。

---

## 8. 工作分解

### P0 — canonical 读取链路（阻断项，先做）

**目标**：让职业重新可见。

- 服务端：确认三条提交路径（onboarding / edit-profile / 后台）都把 `standardizedOccupationId` 落库；缺失则补。
- DTO：`/api/auth/user` 暴露 `standardizedOccupationId`（只读，additive）。
- 客户端：新增 `resolveOccupationLabel(user)`：canonical displayName → 原话 → `''`。
- `profile-review` 职业主行改用 `resolveOccupationLabel`，行业降为副行。

**验收**
- 输入「投行」→ 卡片主行 `投行(IBD)`；副行 `投资银行 · 金融服务`。
- 输入目录外职业 → 主行显示原话，不显示行业。
- 两者皆空 → 「职业待补充」，不回落行业。

**测试**：纯函数表驱动（5 组输入）；`profile-review` 快照。

**Tier**：2（跨端 DTO）。

---

### P1 — 三事实一行 + 删块 + 死断言清理

**目标**：一张卡只说三件事。

- 新增 `lib/onboarding/entryCardThesis.ts`：
  ```ts
  buildEntryCardThesis({ occupationLabel, archetypeName, topInterest })
    => { facts: string[], usageLine: string, degraded: boolean }
  ```
- 版面：`职业 · 原型 · 必聊项` + 一句用法；删除 banner、chips、社证白卡。
- 去重：被提为事实的兴趣项从下方列表移除（避免同一事实两处）。
- 死断言：删稀有度、删 `共 N 个`、进度条去图形留文字标签、删无条件同伴数。
- `小档案`：segment 作副行；`lifeStage` 移入身份行，不再紧贴职业。

**降级矩阵**

| 有职业 | 有原型 | 有兴趣 | 输出 |
|---|---|---|---|
| ✓ | ✓ | ✓ | 三事实 |
| ✓ | ✓ | ✗ | 两事实 |
| ✓ | ✗ | ✓ | 两事实 |
| ✗ | ✓ | ✓ | 两事实 + 「职业待补充」入口 |
| 仅 1 项 | | | 单项，无分隔符，不写用法句 |
| 0 项 | | | 「补充资料，让这张卡更像你」+ CTA |

**验收**：6 个降级态 + 长文本 + 目录外职业，全部有渲染截图；无悬挂分隔符。

**Tier**：2。

---

### P2 — 职业画像（核心）

**目标**：让"职业→一句话"成立且可辩护。

- 数据：`workStructure.ts`（20+12）、`traitRules.ts`（≤20 条）。
- 纯函数：`@shared/occupations/personaPrior` + `personaCopy`（不是 `lib/occupationPersona.ts`，
  也没有 `computePersona` —— 落地的两个函数职责更窄，便于分别测试）
  ```ts
  resolvePersonaPrior({ standardizedOccupationId, occupationId, industryCategory, scores })
    => { state: 'typical'|'difference'|'silent', trait, priorScore, userScore,
         divergence, confidence, matchedBy, structureBasis } | { state:'silent', reason }
  buildPersonaLine(verdict) => string | null
  buildPersonaKey(verdict)  => `${trait}:${band}` | null   // 与文案同源，防漂移
  ```
- 客户端：~~入场卡渲染该行（沉默态不留空）~~ → **2026-12-08 归属变更**：该行渲在**职业确认卡**
  （`ProfessionChatOverlay` reveal card，职业阶梯之后、确认 CTA 之前），因为前提"你刚告诉我你的职业"
  在那里才成立；入场卡改为恒定渲染「相处方式」（纯实测 ACOEXP，无职业前提）。
  两处不再并存 → AGENTS.md §12 one-fact-one-home。
- 内容审核门：20 个职业 × 6 维标注 + 20 条规则措辞，需产品/品牌签字。

**验收**
- 冲突样例：ACOEXP extraversion 85 + banker prior 45 → `distinct`，不出现"你是稳重型"。
- conf 0.55 以下 → `silent`，DOM 无占位。
- 任一输出都带 `basis`，可在 admin 或日志中追溯。

**Tier**：2（新增 shared 表 + server lib + 客户端渲染）。

---

### P3 — 话题钩子

- 数据：`conversationHooks.ts`（复用 P2 覆盖）。
- 选择：`hash(userId + poolId) % hooks.length`，同一场稳定、跨场变化。
- 展示：入场卡「别人可以这样跟你开口」一行；后续可注入破冰 warmup（单独 Tier 3，不在本方案）。
- 硬约束：钩子永不进入匹配打分（契约测试 import 边界）。

**验收**：同一 user+pool 连续调用稳定；不同 pool 可变；未收录职业走 category 兜底；无钩子时不渲染。

---

### P4 — 否定反馈与校准（已实现，与草稿差异见下）

- 入口：画像行行尾内联「这不是我」（88rpx 命中区，负 margin 换零高度；24rpx 小字）。2026-12-01：原为画像行下方独占一行的 48rpx 命中区。
  2026-12-08：入口随画像行一起迁到职业确认卡（`profession-overlay__persona-veto`），入场卡不再有否决按钮。
- 存储：`user_persona_vetoes(user_id, persona_key, occupation_key, created_at)`，
  唯一键 `(user_id, persona_key)`；**没有 verdict 列** —— 这张表只记否决，
  不存在"点赞"语义，也就不会被误读成满意度。否决后该 key 对该用户永久沉默。
- 接口：`GET/POST /api/profile/persona-vetoes`（requireAuth，写幂等
  `onConflictDoNothing`，key 形状 `trait:band` 且 trait 必须在 `PERSONA_TRAITS` 白名单）。
- 埋点：~~`persona_line_view` / `persona_line_veto`~~ → 2026-12-08 随归属变更改为
  `profession_persona_line_view` / `profession_persona_line_veto`，走 onboarding 的
  `analytics.interaction`（step `essential-data`），不再走 `/api/analytics/profile`。
  事件名不同是刻意的：两个 transport 不能共用一个漏斗名。
- 校准：`occupation_key` 只作为否决率分母。>15%（按职业分桶 ≥30 样本）时**由运营复查该职业的
  工作结构/规则**，不是自动降级 —— 自动降级会把"某职业用户更爱点否决"变成
  "这个职业不配被观察"，而前者也可能只是文案问题。


---

## 9. 版面规格（三事实一行）

```
Vincent Lai · 30岁 · 香港
投行(IBD) · 靠谱大象 · 电影必聊
同行多半更收着，你在局里会先热场。
```

- 事实行：32rpx / 600 字重，`·` 用 `$color-text-tertiary`，间距 12rpx。
- 画像行（**2026-12-08 起在职业确认卡**，不在本卡片）：24rpx（`$font-size-sm`；2026-12-01 由 26rpx 下调，理由见 `entry-card-optimization-pm-spec-20261122.md` §4 字号阶梯）/ 常规，`$color-text-secondary-on-light`，与阶梯末行间距 24rpx；否决按钮 24rpx `$color-text-tertiary-on-light` + 88rpx 命中区。
- 用法句仅在首次出现（P1），P2 上线后由画像行取代，两者不同时出现。
- **2026-12-08 分区**：职业确认卡只说职业推导的那句（有前提、可否决、可沉默）；本卡片只说「相处方式」（恒定、纯实测、无否决）。两条不同来源的洞察，不是同一句说两遍。
- 全部间距落在 8rpx 栅格；移除 24rpx 等距的"平铺"节奏。

---

## 10. 验证矩阵

| 维度 | 检查 |
|---|---|
| 单元 | `buildEntryCardThesis` 6 态；`resolvePersonaPrior` 三态 + 边界（差 11/12/19/20）；`buildPersonaKey` 与 `buildPersonaLine` 同源 |
| 契约 | 画像/钩子模块不得被 `poolMatchingService` 引用 |
| 回归 | 「投行」端到端：采集 → 落库 → DTO → 卡片 |
| 渲染 | 6 降级态 + 长文本 + 冲突态截图 |
| 文案 | 禁用词扫描（吃香/适合/都/百分比） |
| 工程 | `npm run guardrails`、class-coverage、subpackage styles |

---

## 11. 风险

| 风险 | 缓解 |
|---|---|
| 刻板印象投诉 | 情境而非人格；冲突让位；用户可否决 |
| 内容审核成为瓶颈 | 只做 20 职业；规则 ≤20 条；先上 8 个高频职业 |
| DTO 改动波及 | additive only，旧客户端忽略新字段 |
| 长尾职业命中率低 | category 兜底 + 沉默，不硬编 |
| 微信审核对"同行/职业"敏感 | 全量确定性文案，无预测、无收益暗示 |

---

## 12. 指标与 kill switch

- `canonical_hit_rate`：有职业的用户中 canonical 非空占比（目标 > 85%）。
- `persona_silence_rate`：沉默占比（健康区间 30-55%；>70% 说明表太薄）。
- `persona_veto_rate`：按职业分桶。
- 投诉关键词：吃香 / 凭什么 / 刻板。
- Flag：`occupationPersonaEnabled`、`conversationHooksEnabled`（DB-backed，默认关，P2/P3 灰度）。

---

## 13. 非目标

- 不改排桌算法与其输入。
- 不做行业→特质映射。
- 不做分享海报的字段收敛（海报本就不含小档案）。
- 不做 LLM 实时生成职业描述。
- 不重构职业解析的 τ（向量阈值）——单独议题。

---

## 14. 开放决策（默认值已写入，可否决）

| # | 问题 | 默认 |
|---|---|---|
| O1 | 「同行多半…」这类对比句是否接受 | **接受**，仅差异态、不加数字；否决则退化为「这份工作通常…」，系统失去锋利度 |
| O2 | 稀有度 / `共 N 个` / 进度条的处置 | **全部删除**（D8）；若保留稀有度，须改为真实分位并有数据源 |

---

## 15. 关键路径

```
P0 (2d) ──► P1 (3d) ──► P2 数据标注 (并行, 3-5d) ──► P2 实现 (3d) ──► P3 (2d) ──► P4 (2d)
                              ▲
                        内容审核签字（唯一外部依赖）
```

P0 未完成前，P2 的任何表都无法命中——这是唯一硬依赖。
