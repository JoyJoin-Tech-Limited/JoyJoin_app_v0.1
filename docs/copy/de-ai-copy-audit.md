# 去 AI 味文案审计工作流

> 适用面：`apps/mini-program`、`packages/shared`、`apps/server` 里任何用户可读的字符串。
> 维护：本文件是流程与判定规则的唯一出处；词表在代码里，不在这里复制。
> Origin: 2026-12-09 引入外部 humanizer skill 的规则集，只迁移与本仓库相关的部分。
> 来源：https://skillhub.cn/skills/user_ab5ae6ee/unclecheng-reduce-ai-perception （humanizer v4.3.0）。
> 该 skill **未安装**到 `.agents/skills`——仓库已有同源的 `copy-humanization`，再装一份会产生两个权威。
> 它的规则以两种形式存活：词表在 `scripts/check/check-copy-ai-tone.mjs`，判定流程在本文件。

---

## 0. 这份工作流解决什么

外部 skill（humanizer v4.3.0）把 AI 味拆成 13 类信号。拿它扫本仓库 8795 条字符串，结果是：

| 信号 | 命中 | 结论 |
|---|---|---|
| 高频堆叠副词（极其/猛地/死死/瞬间/骤然） | 0 | 词层已清干净 |
| 方言腔 / 网络梗 | 0 | 已清干净 |
| 轻佻措辞（说白了/掰开揉碎/往死里说） | 0 | 已清干净 |
| 名词化 / 术语堆叠 | 1 | 基本没有 |
| 假数据（研究表明/科学家） | 0 | 没有 |
| 「不是A而是B」 | 39 | **需逐条判定，多数合法** |
| 鸡汤词族（治愈/被看见/底气/港湾） | 44 | **真正的缺口** |
| 假精确数字（提升50%/30%概率） | 4 | 全在一处死文案里 |

所以这个工作流**不是**"再扫一遍禁用词"，而是处理词层之上剩下的两件事：**修辞姿态**（是否在用品牌的口吻说一句没人会说的话）和**无支撑主张**（数字、来源、承诺凭空出现）。

---

## 1. 两条前置闸门（顺序不能反）

### 1.1 Register gate：先定场合，再判 AI 味

悦仔腔的语气词、夸张、口语化是**有意设计**，不是 AI 味。拿长文/公文标准去判它，只会把品牌声音改平。

权威来源：`packages/shared/src/copy/toneMap.ts` 的 `SURFACE_TONE_MAP`。

- `system-ui`（按钮/错误/支付/退款/法务/设置/onboarding）：零语气词，短，只给下一个动作。
- `yuezai-voice`（空状态/加载耳语/悦仔对话/档位推荐/人格相性）：≤3 语气词，允许夸张和玩。
- `social-game`（骰子/投票/阶段引导/拍卖）：允许起哄。

**判定原则：悦仔腔豁免口语和夸张，不豁免鸡汤和假话。**
「哎呀妈呀两个脑洞王级选手碰一块儿了！」——合法，不在本审计范围内。
「你的温暖，是别人最想靠近的港湾」——不合法，`港湾` 属于第 3 节的鸡汤名词，与语气词无关。

脚本里 register 只做**分组**，不做过滤（`REGISTER_BY_FILE`，未登记的文件报 `unmapped`，让缺口可见）。

### 1.2 Reachability gate：先确认上屏，再定优先级

命中数最高的文件不等于最该改的文件。本仓库有大量文案写在 schema/registry 里但**没有任何渲染路径**。按命中数排序会把工时烧在用户看不到的地方。

审计任何一条之前，先回答「谁渲染它」，用 grep 验证，不要信字段名：

```bash
# 例：确认某个字段是否有 TSX 消费者
grep -rn "counterIntuitive" apps/mini-program/src --include=*.tsx
```

2026-12-09 的实测结论（重新验证前不要当作永久事实）：

| 文案位置 | 上屏 | 说明 |
|---|---|---|
| `archetypeRegistry.narrative`（nickname/tagline/description/epicDescription/styleQuote/coreContributions） | 是 | 经 `personality/visuals.ts` → `getArchetypeVisual` |
| `archetypeRegistry.insights.hiddenStrength` | 是 | `FinalStage.tsx` 渲染 |
| `archetypeSkills.shortEffect` | 是 | `FinalStage.tsx` + 分享海报 |
| `archetypeRegistry.insights.counterIntuitive` / `scenarioSimulation` | **否** | 全仓 TSX 零命中 |
| `archetypeRegistry.narrative.traits` | **否** | `visuals.ts` 带出但无消费者 |
| `archetypeSkills.fullEffect` | **否** | 只有 `__tests__` 引用 |
| `ARCHETYPE_COMPATIBILITY_DESCRIPTIONS` | **否** | 进 `/api/assessment/result` 的 `chemistryList[].reason`，mini-program 只取分值 |

**不上屏的文案不是 P0，是"埋雷"**：它有两条风险——将来有人接上渲染就上屏；以及它会被人当作风格样板抄进上屏文案（`archetypeSkills.ts:229` 的 `shortEffect`「有人沉下脸，你会先开口。」和同条 `fullEffect`「散发强大的正能量光环…效果可持续15分钟」就是同一个技能的两个字段）。埋雷记为 P2，附一行注释，不占本轮工时。

---

## 2. 分层与现有覆盖

AI 味在四个层次上产生，本仓库已经覆盖了其中两层，缺口在第三层：

| 层 | 症状 | 现有覆盖 |
|---|---|---|
| L0 词 | 禁用词、堆叠副词、方言梗 | ✅ `check-copy-length` / `check-personality-copy` / `check-reading-copy` |
| L1 句式机制 | 动物/抽象名词当主语、比喻动词、把话当物件 | ✅ `check-copy-verb-object.mjs`（report-first） |
| L2 修辞姿态 | 不是A而是B、自问自答、鸡汤升华、假精确、假来源 | ⚠️ 仅精读面（`check-reading-copy`），其余靠 `check-copy-ai-tone.mjs`（report-first，**未进 guardrails**） |
| L3 事实 | 数字/承诺/资格凭空出现 | ⚠️ `check-copy-length` 的 protected 列表只保护已有句子，不检测新造的假数字 |

L0/L1 已清洁，所以本工作流的重心是 L2，L3 只在引入新数字时人工过一遍。

---

## 3. 规则参考

### 3.1 「不是A，而是B」——唯一需要人判的规则

这是 AI 写作最可识别的转折。但**它本身没错**：当它反驳一个真实读者真会做错的判断时，是正确用法。所以它不进硬门禁，只出triage 列表。

四种病，按处理方式分：

| 型 | 症状 | 处理 |
|---|---|---|
| 假靶子 | 前半句否定没人主张过的判断 | 删前半句，直接说 B |
| 同义替换 | A 和 B 是同一件事，只是 B 换了个高级说法 | 合并成一句，保留具体那个 |
| 无关硬凑 | 本来不需要转折，硬造一个 | 删转折，顺说 |
| NNY | 「不是X。不是Y。只是Z。」 | 删前两项 |

判定问句只有一个：**「真有人会这么以为吗？」** 答不出具体的那个人，就是假靶子。

已判定为合法、写进 `NOT_BUT_ALLOW` 的：

- 「不是硬撑，是真心喜欢看见大家笑开了的样子」（`archetypeRegistry.ts:136`）——「硬撑」是这类人的真实误读。
- 「这种底气不是表演出来的，是刻在里头的」（`:219`）——「表演」是真实误读。

`NOT_BUT_ALLOW` 必须保持极短。它变长说明规则在漂移，不是文案在变好。

### 3.2 鸡汤名词（therapy-noun）

`治愈 / 疗愈 / 被看见 / 被接住 / 做自己 / 情绪价值 / 共情 / 底气 / 小确幸 / 仪式感 / 闪闪发光 / 正能量 / 心灵鸡汤 / 避风港 / 救赎 / 照亮 / 安全感`

这些词的共同问题是**不可核对**：读者无法验证，也无法否认，所以读完什么也没留下。它们不是脏话，不能在 L0 直接禁；要在 L2 问一句「把这句话换成具体的一次行为，还剩下什么」。

`check-copy-verb-object.mjs` 的 `coach-script` 已覆盖其中一部分（祈使式自我关怀：允许自己/慢慢来/你值得被），`check-copy-ai-tone.mjs` 的 `therapy-noun` 补的是**名词式升华**（正能量/港湾/避风港/救赎/照亮/安全感）。两者重叠是有意的，不合并。

### 3.3 假精确数字（fake-precision）

`提升50%` / `30%概率` / `效果持续15分钟` —— 数字带单位，且旁边有 `提升/触发/产出/效率` 这类承诺词，但代码里没有对应机制。

判据不是"有没有数字"，而是**这个数字能不能在代码里找到出处**。找不到就是编的。

### 3.4 假来源（fabricated-source）

`研究表明 / 科学家 / 据统计 / 某大学` —— 借用权威。本仓库当前 0 命中，保留规则防回归。产品的可信度来自「我们能说清机制」，不是来自引文。

### 3.5 自问自答（self-qa）

`先说答案 / 你可能会问 / 想想看：` —— 老师腔起手式。当前 0 命中，优先级最低。

---

## 4. 工作流

### Stage 0 — 清点并标注 register

确认本轮范围。用 `toneMap.ts` 给目标文件标 register；未登记的补进 `REGISTER_BY_FILE`。

### Stage 1 — 机械扫描

```bash
# 本轮新增：修辞姿态
node scripts/check/check-copy-ai-tone.mjs            # 汇总 + 文件排行
node scripts/check/check-copy-ai-tone.mjs --details  # 逐条，带 register 标
node scripts/check/check-copy-ai-tone.mjs --details --rule=not-but

# 句式机制
node scripts/check/check-copy-verb-object.mjs --details

# 长度与 protected
node scripts/check/check-copy-length.mjs --report

# 精读专属（已有硬门禁）
node scripts/check/check-reading-copy.mjs
```

两个 `check-copy-*` 审计脚本都是 **report-first**，不进 guardrails。提升为 `--fail` 的条件写在脚本头注释里。

### Stage 2 — 人工判定

只处理 Stage 1 的输出里**上屏**的部分。每条一行，四列：

| 位置 | 原文 | 信号 + 携带的事实 | 处理 |
|---|---|---|---|

判定顺序固定：

1. **register** —— 这条在悦仔腔里是设计还是填充？是设计就跳过。
2. **可达性** —— 上屏吗？不上屏记 P2，不占本轮。
3. **事实** —— 这句话携带什么事实？一个都没有就是纯装饰。
4. **deletion test** —— 砍掉一半，有没有事实/动作/人物/数字/边界丢失？没丢就删，不要找同义词。
5. **photograph test** —— 能不能拍出来？`你是典型社牛柯基。`（身份）能；`深海般沉稳，是你最迷人的气场` 拍不出来。
6. **三毒** —— 只有 `not-but` 命中时才走，问「真有人会这么以为吗」。

### Stage 3 — 修

按 P0/P1/P2 修，**protected 列表（26 条支付/退款/合规/信任/人格/Flash 句）不动**。改写深度按 `copy-humanization` 的 L1/L2/L3；L3 禁止用于支付/退款/法律/安全/资格。

### Stage 4 — 防回归

修完的句子进 `NOT_BUT_ALLOW` 或直接改掉。**不新增 baseline**——`check-copy-length` 的 baseline 是 10 条历史欠债，不是配额。

真正的 ratchet 是净字符数和规则命中数一起下降：

```bash
node scripts/check/check-copy-length.mjs --report --fail-on-net-increase
```

---

## 5. Burn-down 顺序

按「上屏 × 频次 × 不可核对词密度」排序，不按命中数：

**P1 — 上屏且高频**
1. `apps/mini-program/src/lib/utils/loadingWhispers.ts` —— 加载屏，全站最高频。同一文件里好坏并存，见 §6。
2. `xiaoyueAnalysisService.ts` 的 `snapshotByState` 兜底文案 —— 用户命中 fallback 时整段读到。

**P2 — 上屏但低频**
3. `archetypeRegistry.narrative`（description / epicDescription）—— 结果页读一次。
4. `topicCards.ts` 的话题卡文案。

**P2 — 不上屏（埋雷，附注释即可）**
5. `archetypeSkills.fullEffect`（4 条假精确数字）
6. `archetypeRegistry.insights.counterIntuitive`（12/12 条「你看起来…但其实…」公式）
7. `ARCHETYPE_COMPATIBILITY_DESCRIPTIONS`

---

## 6. 判定样例：同一个文件里的好坏对照

`loadingWhispers.ts` 是最能说明这套流程价值的样本——同一屏、同一 register、同一长度，一半成立一半不成立：

| 原文 | 判定 | 理由 |
|---|---|---|
| 不用赶，想清楚再选 | ✅ | 给了一句话的建议，与「等待」这个场景有关 |
| 桌友们的头像正在排队化妆… | ✅ | 说清系统此刻在做什么，具体 |
| 悦仔已经喝了三杯咖啡，精神得很 | ✅ | 角色动作，可成像 |
| 有人和你一样讨厌香菜 · 正在揭晓中… | ✅ | 带一个具体事实 |
| 你的温暖，是别人最想靠近的港湾 | ❌ | `港湾` 不可核对；主语是用户的人格，不是此刻发生的事 |
| 每一个等待的瞬间，都是惊喜的伏笔 | ❌ | 零事实，纯升华 |
| 思考是你的超能力，答案已经在路上 | ❌ | `超能力` + `答案在路上`，两个比喻都没有指向 |
| 今天也要把快乐传染给新朋友哦！ | ❌ | `快乐传染` 是套话；同一句里没有具体动作 |

规律：**加载耳语应该叙述「此刻正在发生什么」或给一句与等待有关的建议，不要描述用户是什么人。** 前者可成像，后者只能靠形容词。

同一规律的反例在 `archetypeSkills.ts` 内部：

- `shortEffect`「有人沉下脸，你会先开口。」——可成像，主语是人，动作具体。
- 同一条的 `fullEffect`「散发强大的正能量光环，持续提升周围所有人的心情和幸福感，效果可持续15分钟。」——主语是光环，动作是"散发"，数字是编的。（当前不上屏。）

---

## 7. 不采纳的部分

外部 skill 里有几条规则不适用于本仓库，明确写下来避免下一个人重新引入：

| 规则 | 为什么不采纳 |
|---|---|
| 禁用冒号/破折号/双引号 | UI microcopy 不适用；且标点密度不是 AI 味证据 |
| 长篇结构规则（段落长度、标题层级、总-分-总） | 文案是 4–28 字字符串 |
| 方言化边界四判据 | 已有 `toneMap.ts` 作为更权威的 register 表 |
| 三轮收敛 / 中度重度重写 | 字符串太短，一轮 L1/L2 足够 |
| L4「活人感/个人作者视角」 | 产品文案的作者是品牌，用 photograph test 替代 |
| 修辞性设置（如果…呢？） | 中文 UI 里几乎不出现，实测 0 命中 |

---

## 8. 一句话总结

词层已经干净了。剩下的 AI 味不在用词，在**一句话没有可核对的事实却要求读者感动**。删到只剩事实，通常就对了。
