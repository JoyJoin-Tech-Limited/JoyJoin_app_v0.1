# 职业画像系统 · 硬化与密封清单

- 日期：2026-12-01
- 配套：`docs/design/profession-persona-system-20261201.md`
- 目的：把方案从"设计完整"变成"接缝无泄漏"。每条 = 接缝 + 不变量 + 失败模式 + 证据类型。
- 判定：**MUST** 未过不得开 flag；**SHOULD** 未过需书面豁免；**DEFER** 记录不阻塞。

证据类型：`unit` / `contract` / `render` / `cmd` / `signoff`。没有证据类型的条目视为愿望，不是检查项。

> **实施状态（2026-12-01）**：P0–P4 代码已落盘并跑过 `unit` / `contract` / `cmd`。
> 仍缺 `render`（真机/DevTools 证据）与 `signoff`（20 职业 × 6 维标注 + 8 条规则措辞的
> 产品/品牌签字），因此系统**未到可开 flag 的状态**：本轮没有新增 flag，
> 改动直接作用在已上线表面上，回滚靠先 revert 代码、表是加法的可保留。


---

## 0. 先定义"严丝合缝"

系统的接缝只有六类，任何一类没锁死，用户就会在某个入口看到另一种说法：

```
采集 → 解析 → 落库 → DTO → 客户端 → 版面
                     ↘ 目录 ↔ 画像表 ↔ 钩子表
                     ↘ 原型/ACOEXP ↔ 画像句
```

**验收标准不是"每条都对"，而是"任意两个接缝对同一个事实的说法一致"。**

---

## 1. 数据接缝（S1–S6）

| ID | 不变量 | 失败模式 | 证据 | 级别 |
|---|---|---|---|---|
| S1 | `standardizedOccupationId === null \|\| OCCUPATIONS.has(id)` | 编造 id 让画像表静默 miss，永远沉默却查不出原因 | `unit` + 写入断言 | MUST |
| S2 | 三条写路径（onboarding / edit-profile / admin）都写 canonical，且都**不会把已有值覆盖成 null** | 用户改一次昵称，canonical 被清空，卡片退回行业 | `contract` + DB 抽检 | MUST |
| S3 | `/api/auth/user` 暴露 `standardizedOccupationId`，字段可选、additive | 旧客户端拿到字段但类型没有，TS 绕过 | `contract` | MUST |
| S4 | 客户端只有一个 `resolveOccupationLabel`，页面不得自行拼 `industryNicheLabel \|\| …` | 同一张卡两个入口两种职业名 | `cmd`（grep guard） | MUST |
| S5 | 三事实行只能由 `buildEntryCardThesis` 产出，页面不直接渲染 `occupationLabel` | 改一处文案，另一个入口不同步 | `unit` + 结构测试 | MUST |
| S6 | 分享海报字段白名单不变（不含小档案） | 职业/学历意外进海报 | `unit` | MUST |

**S2 的具体风险**：`usersRepo.updateFullProfile` 是 `set({ ...profile })` 整体 spread。若某条路径显式传 `standardizedOccupationId: null`，会把已有 canonical 清掉。必须加"null 不覆盖"的用例，而不是相信调用方。

**S4 的 grep guard**：`apps/mini-program/src/pages/onboarding/**` 与 `profile-linked/**` 中禁止出现 `industryNicheLabel ||` / `industryCategoryLabel` 作为职业主行来源。加入 `npm run guardrails`。

---

## 2. 目录 ↔ 画像表 ↔ 钩子表（I1–I6）

这是最容易腐烂的接缝：三张表各自演进，半年后覆盖率悄悄掉到 60%，沉默率上升但没人报警。

| ID | 不变量 | 失败模式 | 证据 | 级别 |
|---|---|---|---|---|
| I1 | `workStructure` / `traitRules` / `conversationHooks` 中每个 id ∈ `OCCUPATIONS` | 孤儿行永不命中，白写 | `cmd` | MUST |
| I2 | Top-20 职业 100% 有 `workStructure` 行 | 主力用户全部沉默 | `cmd` | MUST |
| I3 | 每个 `workStructure` 行至少命中 1 条 `traitRule` | 标了情境却永远算不出倾向 = 死行 | `unit` | MUST |
| I4 | 每个 hook 的 id 必须有 `workStructure`（可以有画像没钩子，不能有钩子没画像） | 能聊但说不出所以然 | `unit` | SHOULD |
| I5 | 12 个 `industryCategory` 全部有兜底行 | 长尾职业 100% 沉默 | `cmd` | MUST |
| I6 | `OCCUPATIONS` 目录变更时 CI 自动提示覆盖率缺口 | 新增职业无人补表 | `cmd`（diff 触发） | SHOULD |

新增命令 `npm run check:occupation-persona-coverage`：

```
孤儿行: 0        (MUST)
死行:   0        (MUST)
Top-20 覆盖: 100% (MUST)
类别兜底: 12/12   (MUST)
钩子覆盖: ≥ 80%  (SHOULD)
```

---

## 3. 推理接缝（R1–R7）

| ID | 不变量 | 失败模式 | 证据 | 级别 |
|---|---|---|---|---|
| R1 | 差 ≥ 20 且 conf 达标 → `distinct`，且输出不得含"你是/你属于" | 冲突时硬贴标签 | `unit` | MUST |
| R2 | 差 = 11 / 12 / 19 / 20 四个边界行为固定 | 灰区漂移，今天说今天不说 | `unit`（表驱动） | MUST |
| R3 | conf 单调：conf 下降不得让状态从 `silent` 变为 `distinct` | 低置信反而更敢说 | `unit`（性质测试） | MUST |
| R4 | 每个输出携带 `basis` + `matchedBy` + `confidence` | 用户/客服无法追溯 | `unit` + 日志 | MUST |
| R5 | 同输入同输出；`hash` 使用 userId+poolId 稳定盐 | 刷新一次换一句话 | `unit`（重复调用） | MUST |
| R6 | 运行时零外部调用（无 LLM、无网络、无 DB 查询） | 慢、贵、不可复现 | `unit`（网络 mock 抛错）+ import 边界 | MUST |
| R7 | ACOEXP 缺失或维度不全 → **只能沉默**，不得默认 50 造差异 | 没做测评的人收到"你不像同行" | `unit` | MUST |

**R6 补充**：`computePersona` 必须是纯函数，输入由调用方传入（occupationId、acoexp）。禁止在函数内部查库——否则 P2 的确定性承诺在并发下失效。

**R7 是最容易被忽略的洞**：没有测评就没有对照，没有对照就没有"不同"，此时任何输出都是编的。默认行为必须是沉默，而不是"典型"。

---

## 4. 内容接缝（C1–C7）

| ID | 不变量 | 失败模式 | 证据 | 级别 |
|---|---|---|---|---|
| C1 | 每句有唯一 voice owner（系统事实 / 悦仔观察 / 用法） | 用户分不清谁在说话 | `signoff` | MUST |
| C2 | 禁用词 0 命中：吃香、适合你、你们这行、百分比 | 承诺未验证结果 / 刻板印象 | `cmd` | MUST |
| C3 | 「同行」只出现在 `distinct` 态，且不带数字 | 用先验冒充统计 | `unit` + `cmd` | MUST |
| C4 | 单句 ≤ 24 汉字，长职业名溢出测试 | 换行破坏"一行"承诺 | `render` | MUST |
| C5 | 全角标点、无 emoji（guardrail 已覆盖） | 品牌不一致 | `cmd` | MUST |
| C6 | 20 职业 × 6 维 + 规则措辞有签字人与日期 | 内容无人负责，季度后腐烂 | `signoff` | MUST |
| C7 | **同屏最多两套词汇**：原型名 + 画像句。`相处方式`（ACOEXP）与画像句同源，不得同时出现 | 同一份测评说两遍 | `render` | MUST |

**C7 是方案里的隐藏重复**：画像句的倾向来自"情境"，但对照对象是 ACOEXP；`相处方式` 也来自 ACOEXP。两者并列 = 用户看到同一份数据的两种解释。规则：画像句存在时替代 `相处方式`；画像句沉默时保留 `相处方式`。

---

## 5. 渲染接缝（V1–V7）

| ID | 不变量 | 失败模式 | 证据 | 级别 |
|---|---|---|---|---|
| V1 | 6 个降级态 × 3 数据源全部有截图 | 只测 happy path（本仓库已犯过两次） | `render` | MUST |
| V2 | `facts.length === 1` 时不渲染分隔符 | 悬挂的 `·` | `unit` + `render` | MUST |
| V3 | 沉默态不留占位（无空行、无 border、无最小高度） | 卡片中间一块空白，像加载失败 | `render` | MUST |
| V4 | 长文本：职业 12 字 + 兴趣 8 字不溢出、不挤压 | 微信大字号下破版 | `render` | MUST |
| V5 | 微信大字号（1.3×）不破版 | 中老年用户直接看不懂 | `render` | SHOULD |
| V6 | 8rpx 栅格；无 2rpx / 210rpx 类魔数 | 视觉廉价 | `cmd`（design audit） | MUST |
| V7 | 组件样式落在拥有页面 WXSS，`sub-common.wxss` 非空即失败 | 真机白屏（已发生 3 次） | `cmd` | MUST |

---

## 6. 工程接缝（E1–E8）

| ID | 不变量 | 失败模式 | 证据 | 级别 |
|---|---|---|---|---|
| E1 | DTO 只增不改；新字段可选 | 旧客户端解析失败 | `contract` | MUST |
| E2 | 双端 flag 一致：server 关 → 客户端不渲染（fail-closed） | 灰度关不掉 | `contract` | MUST |
| E3 | flag 默认关 + 白名单灰度 | 全量上线无法回滚 | `cmd` | MUST |
| E4 | 无新增运行时依赖；包体增量 < 20KB | 主包超 1856 KiB 被微信拒 | `cmd` | MUST |
| E5 | 沉默原因可观测：`no_occupation` / `low_conf` / `gray_zone` / `no_assessment` | 沉默率升高无法定位 | `contract` + 日志 | MUST |
| E6 | 三张指标图：canonical hit / silence / veto | 无数据即无校准 | `signoff` | SHOULD |
| E7 | 画像行不含收入、职级、公司名 | 隐私与炫耀双重风险 | `cmd` | MUST |
| E8 | 旧客户端（无新字段）不崩溃、不显示空白块 | 版本分裂期体验断裂 | `render` | MUST |

---

## 7. 运营接缝（O1–O4）

| ID | 不变量 | 失败模式 | 证据 | 级别 |
|---|---|---|---|---|
| O1 | flag 关闭后版面回到 P1 三事实一行，无空白、无残句 | 回滚变成半成品 | `render`（演练） | MUST |
| O2 | veto 率 > 15%（分桶 ≥ 30 样本）自动降级到 category 兜底 | 内容错了但系统继续自信 | 机制 | SHOULD |
| O3 | 季度复审：职业表 vs `OCCUPATIONS` 目录 diff | 半年后覆盖率腐烂 | 流程 | SHOULD |
| O4 | 客服关键词（吃香/凭什么/刻板）进周会 | 投诉不进入迭代 | 流程 | SHOULD |

---

## 8. 故障注入（把"应该不会"变成"试过"）

| # | 注入 | 期望 |
|---|---|---|
| 1 | `standardizedOccupationId = null`，`occupationId` = "投行" | 显示原话「投行」，不显示行业；画像沉默 |
| 2 | `occupationId` = 目录外自由文本 | 同上；不抛错 |
| 3 | ACOEXP 缺失 | 画像沉默，`相处方式` 保留 |
| 4 | ACOEXP 仅 3/6 维 | 沉默（不得用部分维度凑差异） |
| 5 | archetype 缺失 | 事实行降为两事实；无空分隔符 |
| 6 | hooks 为空数组 | 不渲染该行 |
| 7 | flag 中途关闭（已渲染页面） | 下次进入不渲染；无残留 DOM |
| 8 | 旧客户端请求（无新字段） | 200，忽略字段 |
| 9 | 同用户两台设备不同版本 | 各自降级，不互相污染 |
| 10 | `computePersona` 内部被误加 DB 调用 | import 边界测试直接失败 |

---

## 9. Go / No-Go 硬门

| 门 | 阈值 | 证据 |
|---|---|---|
| G1 目录一致性 | 孤儿 0 / 死行 0 / Top-20 100% / 类别 12/12 | `check:occupation-persona-coverage` |
| G2 冲突让位 | 边界 4 值 + 冲突样例 100% 通过 | `unit` |
| G3 渲染矩阵 | 6 态 × 3 源 = 18 张，缺一不可 | `render` |
| G4 文案 | 禁用词 0；「同行」仅差异态 | `cmd` + `unit` |
| G5 包体 | 主包估算 < 1856 KiB；增量 < 20KB | `cmd` |
| G6 回滚演练 | flag off 后版面完整 | `render` |
| G7 灰度数据 | staging 沉默率 30–55% | 看板 |
| G8 用户否决 | 200 样本后 veto < 15% | 看板 |

G1/G2/G3 未过，不允许开 `occupationPersonaEnabled`。G7 是"表太薄"的早期信号，G8 是"内容错了"的晚期信号。

---

## 10. 签收

| 角色 | 签什么 | 时点 |
|---|---|---|
| 产品 | C1 文案 voice、C6 内容审核 | P2 开工前 |
| 工程 | S1–S6、R1–R7、E1–E8 | 每个 PR |
| 设计 | V1–V7、三事实版面 | P1 合入前 |
| 运营 | O2–O4 校准机制 | P4 上线前 |

---

## 11. 三条最容易被跳过、也最致命的

1. **S2 的 null 覆盖**：整对象 spread 的写路径，任何一次编辑都可能清掉 canonical，而失败是静默的。
2. **R7 的无测评沉默**：没有对照就没有差异，默认 50 分会让系统对没做测评的人编故事。
3. **C7 的同源重复**：画像句和 `相处方式` 都源自 ACOEXP，同屏即重复；这不是文案问题，是数据血缘问题。
