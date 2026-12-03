# 商业化备忘录：JoyJoin 产品叙事与专有名词体系 v1

**日期：** 2026-12-03  
**趋势检索时间：** 2026-12-03（实时检索，来源见 §2.3）  
**状态：** 提案，待产品负责人拍板；本轮不改用户界面文案，只定义叙事、词表和落点。

---

## 0. 五步审计（强制，置于决策建议之前）

| 步 | 本议题的答案 |
|----|-------------|
| 1 质疑需求 | 需求：把 7 个产品能力提炼成投资级亮点，并形成 JoyJoin 独有的专有名词。来源：产品负责人 2026-12-03 指令。证据：`docs/design/2026-12-02-copy-charter.md` 只覆盖小桌局主线，缺少产品形态矩阵；对外叙事容易退回“AI 社交平台/活动平台”。删掉损失：投资人无法在 30 秒内说出我们和约会 App、活动平台的差别；产品文案继续功能罗列。 |
| 2 删除 | 删掉对外叙事里的五个泛词：`AI 社交平台`、`智能匹配`、`人格测试`、`活动平台`、`会员`。谁在用：市场、销售、产品、文案。损失：无，替换为更具体的品类词和能力词。回滚：本文档 revert 即可，不涉及代码。 |
| 3 简化 | 只保留 **7 个产品词 + 1 个内部指标**；分三层：投资/伙伴层、用户层、内部工程层。一个能力只留一个名字，不做同义词军备竞赛。 |
| 4 提速 | 词表评审目标 1 天；落地到投资 deck + 7 个核心页面文案目标 2 天。当前没有“术语一致率”基线，标 `待验证`；采集方式：文案评审记录 + 用户复述测试。 |
| 5 自动化 | `锁定`。第 1–3 步刚完成，先人工 glossary + 文案评审；等词表稳定后再考虑 terminology lint。预计每次文案评审节省 10–15 分钟，年化无法可靠估算，标 `待验证`。 |

**硬禁区提示：** 本提案不删除支付/退款/对账、审计日志、合规与微信审核文案、鉴权/会话/隐私、数据保留。用户层文案仍受 `docs/copy/brand-copy-strategy.md` 的 🔴 规则约束。

---

## 1. 决策建议

采用 **JoyJoin Product Lexicon v1**，用 7 个词统一投资、伙伴和产品叙事：

> **小桌局 · 氛围测试 · 气场画像 · AURA 排桌引擎 · 同桌破冰 · 城市桌点 · 悦仔**

投资/伙伴层用全套；用户层只翻译成现有词（局 / 桌友 / 排桌 / 破冰局 / 场地 / 悦仔），**不把 AI、算法、匹配、权重、评分写进用户界面**。

一句话版本：

> JoyJoin 做的不是“陌生人社交”，是 **4–6 人的小桌局**：用自研氛围测试和 AURA 排桌引擎把合拍的人排到一桌，用同桌破冰让这桌真的聊起来，再把局落在城市里的合作桌点。

---

## 2. 核心依据

### 2.1 一页投资叙事（deck 首页可用）

**Category:** JoyJoin is creating the **curated small-table** category — not dating, not an event marketplace.

**Unit:** 4–6 people · one table · one vetted venue · 40–90 minutes · fixed time, place and price.

**Flywheel:**

```
氛围测试 → 气场画像 → AURA 排桌 → 同桌破冰 → 同频率 ↑
      ↑                                              ↓
      └──────────── 更多真实局反馈 / 更准的下一桌 ────┘
```

**Moat:** proprietary identity IP + granular profile graph + deterministic table engine + curated venue supply + in-event content + an agent that runs the workflow behind the table.

### 2.2 七个投资亮点

#### H1. 小桌局 — 品类定义权

- **是什么：** 4–6 人、一桌、一家店、40–90 分钟的高合拍度线下体验；时间、地点、价格确定，人和现场体验保留盲盒。
- **为什么值得投：** 它既不是约会 App 的“滑人”，也不是活动平台的“卖票”；单位经济从一张桌开始，密度、信任和复购都更容易算清楚。
- **防御性：** 品类词 + 桌型标准 + 本地供给 + 每桌反馈数据。单点功能可抄，桌型标准与供给密度不容易抄。
- **repo 证据：** `PRODUCT_REQUIREMENTS.md`（4–6 人小桌局）；`apps/server/src/poolMatchingService.ts`；`apps/server/src/lib/poolScheduleRules.ts`；三级局 40/60/90 分钟见 `apps/server/src/socialIcebreakerPhaseConfig.ts`。
- **用户翻译：** `局` / `这桌` / `桌友`；投资/伙伴层用 `小桌局`。

#### H2. 氛围测试 — 自研身份入口

- **是什么：** 12 原型 × ACOEXP 6 维的 V4 自适应测评，默认 8–16 题，来自 177 题题库；输出 `氛围卡` 与 `气场精读`。
- **为什么值得投：** 它是低成本获客钩子，也是数据飞轮的起点；用户先拿到一个可分享、可讨论的自我描述，再进入排桌。
- **防御性：** 12 原型的校准、题目库、八拍解读、分享卡面是一套内容 IP；不是调用一个通用大模型就能复刻。
- **repo 证据：** `packages/shared/src/personality/archetypeRegistry.ts`、`archetypeNames.ts`、`archetypeSkills.ts`、`readingBeats.ts`、`questionsV4*.ts`。
- **用户翻译：** `氛围测试` / `氛围卡` / `气场精读`；不要叫“人格测试”或“心理测试”。

#### H3. 气场画像 — 颗粒度用户画像

- **是什么：** 12 原型 × 6 维 × 48 个兴趣 ID × 3 档热度，再叠加意图、人生阶段、行业/职业与背景；对一桌做聚合，不把个人画像暴露给同桌。
- **为什么值得投：** 画像越具体，排桌越准、现场破冰越像“为这桌准备的”；同时它是隐私安全的：桌级聚合，不做个人窥探。
- **防御性：** 数据不是静态问卷，而是“报名 → 排桌 → 现场 → 反馈”的闭环；每多一桌，画像和规则都更准。
- **repo 证据：** `packages/shared/src/interests.ts`（48 个兴趣、6 大类、3 档热度）；`apps/server/src/lib/tablePersona.ts`；`apps/server/src/lib/icebreakerRosterSignals.ts`；`apps/server/src/userSemanticProfileService.ts`。
- **用户翻译：** `入场卡` / `活动画像`；投资/伙伴层用 `气场画像`。

#### H4. AURA 排桌引擎 — 确定性排桌

- **是什么：** 6 维配对评分（化学、兴趣、社交亲和、背景多样性、偏好、语言）+ 可选第 7 维语义；再做组桌规则与场地分配。服务器确定性权威，不靠 LLM 即兴发挥。
- **为什么值得投：** 可解释、可回放、可调参；能向运营说明“为什么这桌这样排”，也能在规模上稳定复制。LLM 只做解释和内容，不碰评分权。
- **防御性：** 规则 + 反馈校准 + 场地约束 + 每桌结果数据；护城河是数据闭环，不是“专利算法”叙事。
- **repo 证据：** `apps/server/src/poolMatchingService.ts`；`apps/server/src/venueAssignmentService.ts`；`docs/systems/MAGNETISM_ENGINE.md`；`docs/systems/MATCHING_ALGORITHM_REFERENCE.md`。
- **命名纪律：** 内部正式名 `磁场引擎 Magnetism Engine`；品牌/伙伴层用 `AURA`（*Attraction Unites, Resonance Aligns.*）；用户层只说 `排桌` / `合拍度`，不说算法、权重、评分。AURA 对外使用前仍需法务商标核查。
- **竞品区分（2026-12-03 核查）：** T46 的匹配算法叫 **TRUFFLE**（App Store 介绍：“T46 的 TRUFFLE 算法不找‘最像’的人，而是找彼此‘最想遇到’的人”），不是 AURA。但 AURA 是常见英文词，华为云等产品也在使用；不是 T46 的不等于可以随便用，对外前仍要查在先商标。
- **状态：** 6D 已上线；第 7 维语义是 flag（`ENABLE_SEMANTIC_SIMILARITY`）；R1–R4 组桌规则在 `magnetismGroupRulesEnabled` 后，默认关闭。

#### H5. 同桌破冰 — 现场体验系统

- **是什么：** 主持人驱动的多阶段现场系统，10+ 个可编排阶段，按 40/60/90 分钟生成 run plan；AI 生成内容有确定性兜底，主持端有桌级 brief。
- **为什么值得投：** 线下局最大的失败不是“没排到人”，是“坐下来没话聊”。同桌破冰把现场质量做成可复制的能力，直接影响复购和口碑。
- **防御性：** 阶段库 + run plan 模板 + 主持 playbook + 桌级 AI brief + 反馈数据；单点小游戏可抄，整套“按这桌生成”的系统不容易抄。
- **repo 证据：** `apps/server/src/socialIcebreakerPhaseConfig.ts`；`apps/server/src/lib/socialIcebreakerStore.ts`；`apps/server/src/lib/hostBriefRoleResultsMemo.ts`；`docs/agent-context/social-icebreaker.md`。
- **状态：** 核心已上线；首发主持零培训 smoke、真机矩阵、微信审核仍是开放 gate。
- **用户翻译：** `破冰局` / `畅聊局` / `狂欢局`；现场说 `同桌破冰` 或 `现场环节`，不说“社交游戏”。

#### H6. 城市桌点 — 精品线下店网络

- **是什么：** 经过筛选的合作门店，具备容纳 4–6 人一桌的座位、时段、菜单/优惠与服务标准；系统按预算、菜系、时段、容量、城市/商圈/类型自动分配。
- **为什么值得投：** 线下体验的供给不是“有店就行”，是“这家店愿不愿意为一桌人留位、控价、保服务”。这是本地生活里最难被线上产品复制的一层。
- **防御性：** 本地密度 + 合作条款 + 时段/容量数据 + 24 小时场地承诺；规模越大，单城供给越难被追平。
- **repo 证据：** `apps/server/src/venueAssignmentService.ts`；`apps/server/src/lib/venueDealBinding.ts`；`apps/server/src/lib/poolScheduleRules.ts`；`packages/shared/src/copy/venueDealCopy.ts`。
- **状态：** 场地分配已上线；门店 deal 两个 flag 默认关闭，生产 migration 0106 尚未应用，不能对外说“全城门店优惠已上线”。
- **用户翻译：** `合作门店` / `场地` / `这家店`；只有真实签约独家才说 `独家`。

#### H7. 悦仔 — 桌边 Agent

- **是什么：** 悦仔不是聊天陪伴机器人，而是桌边协调者：从氛围测试解读、排桌解释、活动前提醒、现场主持 brief 到事后回味，负责把流程推进下去。
- **为什么值得投：** 它把“运营一个人工流程”变成“一个 agent 跑一套工作流”；用户感知是“有人替我操心”，不是“AI 陪我聊天”。
- **防御性：** 它拥有产品内独有的上下文（画像、桌、场地、阶段、反馈）和工作流；通用聊天机器人没有这些。
- **repo 证据：** `docs/architecture/xiaoyue-agent-architecture.md`；`apps/server/src/xiaoyueAnalysisService.ts`；`apps/mini-program/src/pages/icebreaker-session/.../HostTableBriefPopover`；`icebreakerMatchingAwareEnabled`。
- **用户翻译：** 只叫 `悦仔`；不在 UI 里自称“AI 助手”；AIGC 角标按现有 fail-closed 规则保留。

### 2.3 为什么是现在（趋势依据）

- **线下体验回流：** 中国青年报 2026-01-15 调查显示，79.1% 受访青年对线下消费场景持乐观态度，84.3% 看重购物中的互动与沉浸感；68.5% 会去大型商场，48.4% 去主题街区，44.3% 去周末市集。来源：China.com.cn，检索 2026-12-03。
- **“情价比”与在场感：** 新华社 2026-01-21 报道，年轻人从“看”转向“在”，愿为现场体验、在地文化和小而美的感受付费。来源：Xinhua，检索 2026-12-03。
- **即时组局需求：** iResearch / Soul 2026-09 调研显示，72.7% 受访者过去一个月有即时组局需求，58.5% 希望 3 天内成行，52.9% 愿意把线上兴趣关系延伸到线下。来源：iResearch/Soul，检索 2026-12-03。
- **AI 从“陪伴”转向“协调”：** YC 2026 项目 Alfi（懂社交节奏的群聊 agent）、Anuma（跟踪成员偏好、协调群组）、Spheres（与一群人协作的 AI 伙伴）都在做“AI 在桌边协调，人留在桌边”。来源：YC / 产品页，检索 2026-12-03。
- **小房间/小社群：** Medium 2026 文章指出，大型平台正在把产品做小，私密小社群和群组格式上升。来源：Medium，检索 2026-12-03。

**结论：** 线下、小桌、AI 协调者三条趋势同时成立；JoyJoin 的差异化不是“又一个社交 App”，而是“把一桌人真正放到一起”的系统。

### 2.4 数据缺口（必须诚实标注）

- CAC、LTV、付费转化率、复购率、同频率基线：repo 内没有可靠口径，全部 `待验证`。
- 门店 deal 的实际覆盖率、独家比例、履约率：`待验证`。
- 同桌破冰的主持完成率、阶段跳过率、现场满意度：`待验证`。
- 氛围测试的完成率、分享率、结果页到报名转化率：`待验证`。
- 投资叙事可以讲机制与已上线能力，**不能编造增长数字**。

---

## 3. repo 落点

| 能力 | 代码 / 文档 | 状态 |
|---|---|---|
| 氛围测试 | `packages/shared/src/personality/questionsV4*.ts`、`archetypeRegistry.ts`、`readingBeats.ts` | 已上线 |
| 气场画像 | `packages/shared/src/interests.ts`、`apps/server/src/lib/tablePersona.ts` | 画像主链路已上线；语义画像在 flag 后 |
| AURA 排桌 | `apps/server/src/poolMatchingService.ts`、`venueAssignmentService.ts`、`docs/systems/MAGNETISM_ENGINE.md` | 6D 已上线；7D/组桌规则在 flag 后 |
| 同桌破冰 | `apps/server/src/socialIcebreakerPhaseConfig.ts`、`lib/socialIcebreakerStore.ts`、`docs/agent-context/social-icebreaker.md` | 核心已上线；发布 gate 开放 |
| 城市桌点 | `apps/server/src/venueAssignmentService.ts`、`lib/venueDealBinding.ts`、`packages/shared/src/copy/venueDealCopy.ts` | 分配已上线；deal 默认关闭 |
| 悦仔 | `docs/architecture/xiaoyue-agent-architecture.md`、`xiaoyueAnalysisService.ts` | 已上线；桌级 brief 默认开启（kill switch） |
| 权益 | `PRODUCT_REQUIREMENTS.md` §1.5、`pricing_settings` seed | 已上线；价格 DB 驱动 |

**文案上位约束：** `docs/design/2026-12-02-copy-charter.md` + `docs/copy/brand-copy-strategy.md`。本文档只定义“说什么”，不覆盖价格、退款、资格、安全、FAQ、法律文案。

---

## 4. 衡量指标

- **北极星：** `同频率` = 赛后反馈中 `wouldMeetAgain=true` 或 `hasNewConnections=true` 的参会者占比（`docs/systems/MAGNETISM_ENGINE.md`）。基线 `待采集`。
- **护栏：**
  - 退款率 / 投诉率不升；
  - 场地未解决率不升；
  - 主持完成率不降；
  - AIGC 兜底率与失败率可观测；
  - 用户看完关键页能说出“下一步做什么”（文案理解测试）。
- **商业指标（待验证）：** 权益转化率、单场票→连局包升级率、30/90 天复购率、CAC/LTV。
- **叙事指标：** 投资 deck 测试中，听众能否在 30 秒内复述“4–6 人小桌局 + 排桌 + 现场破冰 + 合作桌点”；术语召回率作为定性指标。

---

## 5. 风险与回滚

| 风险 | 谁受影响 | 最坏情况 | 回滚 |
|---|---|---|---|
| 术语过载 | 用户、销售 | 用户记不住，销售解释成本上升 | 只保留 7 个词；用户层只用现有词 |
| 过度宣称 | 投资人、伙伴 | 把灰度能力说成已上线，尽调失分 | 按 §3 状态表标注“已上线/灰度/待验证” |
| 微信审核 | 用户文案 | `AI/匹配/社交` 触发审核或用户误解 | 用户层禁用机制词；只保留 `排桌/合拍度/破冰局` |
| AURA 商标 | 品牌 | 对外使用前被在先商标阻挡 | 法务核查；未通过则只用内部 `磁场引擎` |
| 隐私 | 用户 | 桌级画像被误读为个人窥探 | 只做桌级聚合；W1–W3 排除个人敏感信息 |
| 供给不足 | 运营 | 承诺了城市桌点但没有店 | 24h 场地承诺 + 未解决取消退款；不承诺“全城” |

分级：P0 = 已上线能力被说成未上线/反之；P1 = 用户文案出现机制词；P2 = 术语不统一但可解释。

---

## 6. 优先级与交接

| 优先级 | 动作 | 交接给 | 预估投入 |
|---|---|---|---|
| P0 | 产品负责人拍板 7 个词与三层用法 | 产品负责人 | 1 天 |
| P1 | 把词表写进投资 deck 首页与伙伴 deck | `commercialization-genius` + 市场 | 1–2 天 |
| P1 | 在 `copy-charter` 增加“产品形态矩阵”，链接本文档 | `joyjoin-brand-guidelines` | 0.5 天 |
| P1 | 按 §Appendix B 检查 7 个核心页面的文案落点 | `copy-humanization` | 1 天 |
| P2 | 术语 lint / glossary 校验 | `testing-and-regression-guardrails` | 2 天，暂缓 |

---

## 7. 本地化雷达（强制）

| 城市 | 适用性判断 | 差异化动作 |
|---|---|---|
| 深圳 | **首选试点**。年轻移民城市、时间成本敏感、小桌密度和场地供给可做 | 先跑南山/福田的 4–6 人小桌局；单场票 ¥88 作为低门槛入口；强调“下班后一桌人，时间和地点都定好” |
| 上海 | **品牌与客单高地**。消费力最强，愿为品质和体验付费，但本地生活竞争最激烈 | 用 `城市桌点` 讲品质与稀缺；优先畅聊局/狂欢局；不卷低价，卷场地和服务 |
| 广州 | **复购与规模市场**。务实、价格敏感、饮食习惯强，适合连局包 | 用 `连局包` 降低单次决策；餐饮类桌点优先；文案强调“划算、好吃、不用自己组” |
| 北京 | **圈层与内容市场**。身份/兴趣圈层强，心价比，决策更慢 | 先做文化/兴趣主题小桌；用 `氛围测试` 做圈层语言；不急于铺量 |

**顺序建议：** 深圳验证桌型与单位经济 → 上海验证溢价与城市桌点 → 广州验证复购包 → 北京验证圈层主题。四城都不改“确定性边界”：时间、地点、价格、退款必须说清楚。

---

## Appendix A — 七个专有名词卡

| # | 词 | 英文/内部名 | 一句话定义 | 用在哪 | 不要说什么 |
|---|---|---|---|---|---|
| 1 | **小桌局** | Curated Small Table | 4–6 人、一桌、一家店、40–90 分钟的高合拍度线下体验 | 投资 deck、伙伴 deck、品类叙事 | 活动平台、局子、陌生人饭局 |
| 2 | **氛围测试** | Vibe Assessment / 12-archetype V4 | 12 原型 × 6 维自适应测评，输出氛围卡与气场精读 | 用户 onboarding、投资 deck | 人格测试、心理测试、AI 测评 |
| 3 | **气场画像** | Aura Profile | 12×6×48×3 热度 + 意图/阶段/行业的结构化画像，桌级聚合 | 投资 deck、内部、伙伴 | 用户画像、隐私画像、个人标签 |
| 4 | **AURA 排桌引擎** | AURA / Magnetism Engine | 确定性 6D/7D 评分 + 组桌规则 + 场地分配 | 投资 deck、伙伴 deck、技术叙事 | 智能匹配、算法推荐、AI 配对 |
| 5 | **同桌破冰** | Table Icebreaker / Social Icebreaker | 主持人驱动的多阶段现场系统，按桌生成 run plan | 用户现场、伙伴 deck、投资 deck | 社交游戏、破冰小游戏、暖场活动 |
| 6 | **城市桌点** | City Table Spot | 能稳定接待 4–6 人一桌的合作门店网络 | 伙伴 deck、投资 deck、运营 | 联盟商家、团购店、活动场地 |
| 7 | **悦仔** | JoyJoin Agent / Table Agent | 桌边协调者：解读、排桌解释、现场 brief、回味 | 用户界面、投资 deck | AI 助手、聊天机器人、客服 bot |

**第 8 个词（内部指标，不对外做产品名）：**

| 词 | 定义 | 用在哪 |
|---|---|---|
| **同频率** | 赛后反馈中愿意再见面或建立新连接的参会者占比 | 内部、投资数据页；用户层说“合拍度”，不说“同频” |

---

## Appendix B — 产品文案落点（keep this in mind）

| 页面/场景 | 用户当下问题 | 应该递出的信息 | 术语 | 不要递出 |
|---|---|---|---|---|
| 氛围测试 intro | 这是什么，为什么要做？ | 几分钟，帮你把气场说清楚；不是考试 | 氛围测试 | 人格理论、算法、AI |
| 测试结果 | 我是什么属性？ | 名字 + 一句可拍摄的签名 + 六维数据 | 氛围卡 / 气场精读 | 命理、鸡汤、夸张标签 |
| 入场卡/资料确认 | 这张卡有什么用？ | 让悦仔知道怎么给你排桌 | 入场卡 / 排桌 | 算法、权重、画像黑话 |
| 发现页 | 有什么局，去哪，和谁，多少钱？ | 4–6 人、一桌、一家店、时间地点价格 | 局 / 这桌 / 桌友 | 来社交、认识新朋友、同频 |
| 排桌中 | 现在怎么样，还要多久？ | 进度、确定性、退款规则 | 排桌 / 合拍度 / 场地安排中 | 系统正在匹配、缘分、AI 正在计算 |
| 活动详情 | 到了做什么？ | 同桌破冰、现场流程、可以跳过 | 破冰局/畅聊局/狂欢局、同桌破冰 | 社交游戏、强制互动 |
| 现场 | 我要怎么加入？ | 悦仔/主持人给一个轻量开场；不想说也可以 | 悦仔、同桌破冰 | AI 主持、算法安排 |
| 回味/连接 | 结束后留下什么？ | 想再见的人会在连接里出现；反馈会影响下一桌 | 连接 / 合拍度 | 强行感动、总结升华 |
| 伙伴 deck | 这家店能获得什么？ | 稳定桌源、时段可控、服务标准、城市桌点网络 | 城市桌点 | 团购、引流、联盟 |
| 投资 deck | 为什么是现在，为什么是你们？ | 品类 + 数据飞轮 + 确定性引擎 + 供给 + agent | 全套 7 词 | “AI 社交平台” |

**一条硬规则：** 投资/伙伴层的词，不自动进入用户界面。用户层永远先回答“我现在要做什么”，不解释机器。

---

## Appendix C — 换词表（对外叙事 vs 用户文案）

| 不要再说（泛词） | 投资/伙伴层 | 用户层 |
|---|---|---|
| AI 社交平台 | 小桌局 / AI-coordinated small-table category | 局 / 这桌 |
| 智能匹配 | AURA 排桌引擎 / deterministic table engine | 排桌 / 合拍度 |
| 人格测试 | 氛围测试 / 12-archetype assessment | 氛围测试 |
| 用户画像 | 气场画像 / Aura Profile | 入场卡 / 活动画像 |
| 破冰游戏 | 同桌破冰 / Table Icebreaker | 现场环节 / 破冰局 |
| 活动场地 | 城市桌点 / City Table Spot | 合作门店 / 场地 |
| 会员 | 权益 | 权益 / 悦聚卡 |
| 同频 | 同频率（内部指标） | 合拍 / 合适 |

---

## Appendix D — 能力状态与可宣称边界

| 能力 | 可以宣称 | 不能宣称 |
|---|---|---|
| 氛围测试 | 12 原型、6 维、8–16 题自适应、177 题库、氛围卡、气场精读 | “科学人格诊断”“心理学认证” |
| 气场画像 | 48 兴趣、3 档热度、桌级聚合、反馈闭环 | “全量用户画像”“个人隐私数据可售” |
| AURA | 6D 确定性评分、可选 7D 语义、场地分配、可解释 | “专利算法”“全自动 AI 匹配”“100% 准确” |
| 同桌破冰 | 10+ 阶段、40/60/90 分钟、主持驱动、AI 兜底 | “全自动主持”“无需主持人” |
| 城市桌点 | 合作门店、容量/时段、24h 场地承诺 | “全城独家”“所有门店都有优惠” |
| 悦仔 | 桌边 agent、解读、排桌解释、主持 brief | “AI 伴侣”“情感陪伴机器人” |
| 权益 | 悦聚月卡/季卡/连局包/单场票，价格 DB 驱动 | “会员制”“订阅制” |

---

## 治理冲突声明

⚠ 与现有规则可能冲突：用户层若直接使用 `AURA 引擎`，会触碰 `docs/copy/brand-copy-strategy.md` 的 🔴 机制词规则。现有规则：用户侧不出现算法/权重/评分/匹配机制词；`AURA` 仅在 copy owner 签核后作为例外。改变它需要：`joyjoin-brand-guidelines` 评审 + copy owner 签核 + 法务商标核查。

## 交接提示

- 投资/伙伴叙事：`commercialization-genius`
- 用户文案落点：`joyjoin-brand-guidelines` + `copy-humanization`
- 产品形态矩阵：`draft-prd`
- 同频率基线/转化指标：`analytics-tracking`
- 新增术语 lint：`testing-and-regression-guardrails`（暂缓）
