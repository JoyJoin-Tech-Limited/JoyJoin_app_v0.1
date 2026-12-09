# 2026-12-03 文案压缩决策与下一波执行计划

- **日期：** 2026-12-03
- **状态：** 执行收口（2026-12-04）。Wave 1/2/3a 与前置门已合并；4×5 截图、真机与 5 秒测试待人工执行。全站 -60% 与全局去标点不执行。
- **范围：** `apps/mini-program`（唯一在发货的用户端）。
- **关系：** 本文是 [`2026-12-02-text-layer-inventory.md`](./2026-12-02-text-layer-inventory.md) 的决策与执行层，承接 [`uiux-first-principles-reduction-audit-20261202.md`](./uiux-first-principles-reduction-audit-20261202.md) 的减法方向，不重新打开已落地的删减。
- **一句话：** 不要再问「还能删多少字」，要问「这一屏只剩一个主张了吗」。

---

## 0. 决策摘要

### 0.1 GO

| 决策 | 目标 |
|---|---|
| 四屏内容层 | 23 → 12（累计 -47.8%；Wave 1 从 16 → 12，增量 -25%） |
| 每屏内容层 | 3–4 层，外加 1 条常驻行动栏 |
| 每屏主张 | 一屏一个命题；3 秒内能复述 |
| 报名 flow | 单独立项 Wave 2，按 7 状态收敛到 3–4 内容层 |
| 视觉收敛 | 每屏 ≤3 个 type role；每屏 1 个实心主 CTA；每屏 1 个强调区 |
| 回潮闸 | `check-copy-length` 增加 `--report` 与 protected list；每 PR 可见字数净增 ≤0 |
| 验收 | 结构指标为主，结局指标只做「不劣化」护栏 |

### 0.2 NO-GO

| 不做 | 原因 |
|---|---|
| 全站 -60% | 数学不成立；纯压缩天花板 -47.5%，唯一路径是删信任/人格/盲盒内容 |
| 全局去标点 | 标点只占 7.6%，不是杠杆；会制造退款/资格句歧义 |
| 删信任/法务/微信审核/人格/盲盒资产 | 硬冻结区；删了用户决策屏一字不少，信任先崩 |
| 用总字数当唯一 KPI | Goodhart：会奖励删事实，而不是改善理解 |
| 为凑 -50% 删结果页 eyebrow | 收益接近 0，hero 会变成「无名之牌」 |
| Wave 1 混入报名 flow | 报名是状态机，约 35 个渲染状态，2.5 周装不下 |
| Wave 1 顺手做全站 token 迁移 / 结果页重设计 / 服务端支付 / 人格·盲盒·破冰 / 新功能 | 会把 2.5 周的可验收范围炸开；token 收敛与结果页重设计单独立项 |

### 0.3 为什么是 12，不是 11

- 4 屏 × 3 个视觉层级 = 12，正好对应「primary / secondary / tertiary」的行业标准。
- 16 → 11 需要删掉结果页的身份 eyebrow「你的聚会气场」；这一层是 hero 的名字，删了不会更简洁，只会更空。
- 16 → 12 是 -25% 增量、23 → 12 是 -47.8% 累计。**不要把它说成 -50% 增量。**
- 外部依据见 §2：NN/g 渐进披露（超过 2 层可用性下降）、WCAG 1.4.8（CJK 行宽 ≤40 字）、移动中文 15–25 字/行、NN/g 前两词扫读。

---

## 1. 证据与口径

### 1.1 本轮已发生的变化（2026-11-30 → 2026-12-03 工作区）

| 指标 | 2026-11-30 | 2026-12-03 | 变化 |
|---|---:|---:|---:|
| 用户可见文案条数（去重） | 9,381 | 8,936 | -445（-4.7%） |
| 文案总字数 | 123,909 | 110,491 | **-13,418（-10.8%）** |
| 平均字数/条 | 13.21 | 12.36 | -6.4% |
| 15+ 字文案（仅 12-03 统计） | — | 67,974 字 | 占 61.5%，仍是主体 |
| 主流程字数 | 27,018 | 18,142 | **-8,876（-32.9%）** |
| 四屏信息层 | 23 | 16 | **-7 层（-30.4%）** |
| `<Text>` 元素 | 2,645 | 2,525 | -120（-4.5%） |
| SCSS 行数 | 91,599 | 88,948 | -2,651（-2.9%） |
| distinct font-size | 53 | 57 | **+4** |
| distinct radius | 83 | 85 | **+2** |

结论：**文字密度已经降了一轮，视觉系统还没有同步收敛。** 真正让界面「看起来简洁但实际不精致」的，是字号/圆角/阴影 token 没有收口，而不是文案还不够短。

### 1.2 为什么 -60% 不成立

- 当前 110,491 字；-60% 目标是 49,564 字，需要再砍 60,927 字，平均每条必须降到 5.55 字。
- 全站每一条都压到 ≤10 字，总量仍有 65,083 字（-47.5%）。
- 唯一能到 -60% 的纯压缩路径，是删光所有 15+ 字文案（42,517 字，-65.7%）；而这些正是 FAQ、退款、场地承诺、微信审核说明。
- 人格 50,508 字 + 破冰 7,798 字 + 盲盒 6,863 字 = 65,169 字（59.0%）。即使其他全删，全站也只 -47.4%。

**所以：把 -60% 从 KPI 里删掉。** 保留它只会逼团队删掉不该删的东西。

### 1.3 口径 caveat

1. 「文案」= 含中文的 JSX 文本 + 静态字符串；不含 className、analytics key、测试/开发页、后台 flag 描述；同一文件内重复文本去重。
2. 新增功能（profession 流程、自定义兴趣、悦历成长线、surface analytics）会抵消删减，所以 -10.8% 是「一边加功能一边减」的结果。
3. 41+ 字长文案 264 → 262，几乎未动；这是刻意保护的信任/FAQ/法务/微信审核层，不是漏删。
4. 所有数字为静态源码测量，不是真机渲染；`<Text>` 数包含条件分支，不等于同屏可见层数。
5. 未提交工作区计入「今天」；如果只算 HEAD，总量 113,816 字，净 -10,093（-8.1%）。

---

## 2. 外部产品基准：什么被验证过，什么只是经验

### 2.1 阅读行为

| 基准 | 结论 | 对 JoyJoin 的含义 |
|---|---|---|
| NN/g「用户读多少」 | 平均页面用户有时间读 20–28% 的字；但这是从停留时长推算的估算，不是眼动测量 | 方向正确：用户是扫读，不是逐字读。不要把 20% 当精确 KPI。 |
| NN/g 微文案 | 少于 3 句的 microcopy 更容易被扫到、被读 | 标题、状态、按钮必须能独立成立；不要靠一段解释救命。 |
| NN/g「前两个词」 | 用户扫标题/链接时主要看前两个词 | 每个标题/入口把关键词前置，不要先铺垫。 |

### 2.2 行宽与阅读节奏

| 基准 | 数值 | 对 JoyJoin 的含义 |
|---|---|---|
| 英文正文行长 | 50–75 字符；66 字符为理想值（Bringhurst） | 参考，不直接套中文。 |
| WCAG 1.4.8 | 每行 ≤80 字符；CJK ≤40 字 | 这是无障碍上限，不是舒适目标。 |
| 移动端中文正文 | 行业经验 15–25 字/行；低于 15 字频繁折行，高于 25 字容易串行 | 正文块按 15–22 字/行设计；不要把平均文案压到 5.5 字/条，那会把散文变成标签。 |
| 段落长度 | 2–3 行/段；超过 3 行形成「文字墙」 | 一个事实块最多 3 行；第 4 行要么拆，要么折叠。 |

### 2.3 信息层级与渐进披露

| 基准 | 结论 | 对 JoyJoin 的含义 |
|---|---|---|
| 视觉层级 | 常用三级：primary / secondary / tertiary；一个明显更重的中心，其余明显更轻 | 3–4 个内容层是舒适区；不是越少越好。 |
| 渐进披露 | 初始只给高频/核心信息；次级信息按需展开。超过 2 层披露，可用性通常下降 | 第 5 层只能是**已有**折叠入口；不要为新信息新开折叠。 |
| 过度隐藏 | 隐藏关键信息会造成「找不到、不信任、客服增加」 | 价格/退款/时间/地点/资格必须在决策点可见，不能藏进 FAQ。 |
| 选择过载 | 选项越多，决策越慢；但过度精简会损害可发现性 | 方案 4 → 2 + 「更多方案」，不是直接删到 1。 |

### 2.4 微文案预算（中文换算，作为方向而非硬法）

| 元素 | 英文基准 | 中文建议 |
|---|---|---|
| 按钮 | 2–4 词，最多 6 词；15–25 字符 | ≤6 字；主 CTA ≤8 字 |
| 标题 | 3–6 词；≤40 字符 | ≤10–14 字 |
| 标签 | 15–25 字符 | ≤6–8 字 |
| 正文句子 | 15–20 词/句 | ≤20–24 字/句 |
| 状态句 | 短、可执行 | ≤18 字 |

这些是**上限**，不是每条都要写满。真正的规则是：一句只做一件事；删掉后信息不变，就删。

### 2.5 标点

- 标点总量 8,394 字，占 7.6%；全删只值 -7.6%（相对今天），不是杠杆。
- 标点的作用是解析和语气，不是装饰。退款/资格/时间/价格句去掉逗号或句号，会变成条件歧义。
- 结论：**标签/按钮/数值/状态句都不留句号；正文留句号、少逗号；信任文案句号逗号都留。**（2026-12-08 修订：原文写作「完整状态句留句号」，与 `2026-12-02-copy-charter.md` §17 冲突；状态句统一不留句末 `。`。）

---

## 3. 核心契约：3–4 内容层 + 1 条行动栏

### 3.1 什么叫「一层」

> 一层 = 用户能单独说出的一件事。

例如「什么时候」「在哪」「多少钱」「这场局是什么」「下一步做什么」。以下**不算**内容层：

- stepper、footer 容器、关闭 ×、返回箭头；
- 装饰进度条、分隔线、AIGC 角标、法务微标；
- 纯装饰插画、背景。

折叠入口算 **1 层**；展开后的内容不算首屏。选项按钮算控件，不算内容层。

### 3.2 硬规则

1. **3–4 个内容层是舒适区。**
2. **第 5 层只能是已有折叠入口。**
3. **第 6 层是设计失败**：并卡、移入已有 disclosure，或确认重复后删除。
4. 3 层不等于好，4 层不等于多；必须有**一个明显更重的中心**，其余明显更轻。
5. 每屏做一次「3 秒命题测试」：用户看完 3 秒，能否说出这一屏让他做什么。
6. 被减掉的信息只有三种去向：**合并进同级事实 / 移入已有 disclosure / 确认重复后删除**。每个 PR 附「删除去向表」。
7. **删壳三条同时成立**：卡片数不增；单卡内容元素 ≥2；每屏 1 个强调区。

### 3.3 一屏一命题

| 屏幕 | 唯一中心思想 | 降级/移走 |
|---|---|---|
| 兴趣 | 选出你真正感兴趣的 | 删 H1，气泡成为唯一指令；分类描述删除 |
| 结果 | 这是你的聚会气场 | 结果页只回归，不重设计；eyebrow 保留 |
| 排桌中 | 这一桌还差几位 | badge 与 headline 合并为一行状态；同一事实只出现一次 |
| 活动详情 | 这场局是什么、怎么参加 | 6 个卡块收成 4 个；FAQ/客服保留但降权 |
| 报名 Step 0 | 这场局值得你坐下 | 费用/氛围/双人成行收成一条次级入口；小信整卡 → 一句引文 |
| 报名 Step 1 | 选一个你舒服的预算 | 吉祥物 + 教练合成一句；footer 加事实条 |
| 报名 Step 2 | 这次你想收获什么 | 细节保持折叠；教练一句 |
| Confirm | 确认这一单 | 删 eyebrow/装饰进度条；取消变文字链 |
| Cashier | 选一个方案并支付 | 方案 4 → 2 + 更多；退款/费用说明合并；双人前移 |
| Success | 你已入座，接下来等排桌 | 回执 + 提醒合成「接下来」；亮点后置 |
| Terminal | 这一局现在什么状态，下一步做什么 | 价格/退款内联进摘要 |

---

## 4. Wave 1：四屏 16 → 12

### 4.1 总账

| 屏幕 | 现在 | 目标 | 变化 | 动作 |
|---|---:|---:|---:|---|
| 兴趣 | 3 | 2 | -1 | 删 H1「把兴趣热度标出来」，气泡成唯一指令 |
| 结果 | 4 | 4 | 0 | 只回归，不动 |
| 排桌中 | 3 | 2 | -1 | badge + headline 合并；保留 N/6、自动刷新、桌面场景 |
| 活动详情 | 6 | 4 | -2 | 6 个卡块收成 4 个 |
| **合计** | **16** | **12** | **-4（-25% 增量；23→12 = -47.8% 累计）** | |

### 4.2 兴趣页：3 → 2

**现在：**

1. 装盒进度 + H1「把兴趣热度标出来」
2. 小悦气泡（tap ladder 说明）
3. 分类标题 + 计数 + 卡片 label/等级
4. footer 热度条 + 统计 + CTA

**目标：**

1. 装盒进度 + 小悦气泡（唯一指令）
2. 分类标题 + 计数 + 卡片 label/等级
3. footer 热度条 + 统计 + CTA

**删除去向：**

| 删除项 | 去向 | 判断 |
|---|---|---|
| H1「把兴趣热度标出来」 | 删除 | 气泡已经说明动作；H1 是同一件事的第二次解释 |
| `essential-data` 的 subtitle「填完这步就是兴趣热度。」 | 删除 | 跨屏重复，且不帮助当前动作 |

保留：tap ladder、三档热度、已选等级、footer 统计 + CTA。分类描述已在 2026-12-02 删除，不重复计。兴趣是纯选择屏，2 层是下限；不再为凑 3 层加解释。

### 4.3 结果页：4 → 4（只回归）

保留四层：① 气场 eyebrow + 引文（身份）② 技能卡 ③ 续航力 ④ 分享/行动。AIGC 角标按 fail-closed 合规位保留，不占内容层账本。

**不做：** 删 eyebrow、删技能卡、把四层压成三层。结果是用户愿意分享的资产，不是文案压缩的战场。

### 4.4 排桌中：3 → 2

**现在：**

1. 状态 badge
2. headline
3. N/6 + 还差 N 位 + 自动刷新 + 桌面场景

**目标：**

1. 一行状态（badge + headline 合并，只保留一个「还差 N 位」事实）
2. N/6 + 还差 N 位 + 自动刷新 + 桌面场景

**规则：** 同一个「还差几位」事实只允许出现一次。2026-12-02 已从 4 处收敛到 1 处，本轮只合并 badge/headline，不重新引入 `fillStatusText` 或 `nextStepHint`。

### 4.5 活动详情：6 → 4 块

> 这里的 6 → 4 是**卡片/内容块**，不是「6 个信息层」。当前 6 块里没有小悦 tip、没有客服长解释（Batch 2 已删），不能重复计数。

**目标 4 块：**

1. **身份**：标题 + meta（吸收 type badge、人数、状态）
2. **事实卡**：时间行 + 地点行（两行，不 dot-join；「建议提前 15 分钟到」留在时间行下方）
3. **怎么玩**：流程 + 现场引导 + FAQ（已有结构，不新开折叠）
4. **介绍 + 客服页脚**：删「活动介绍」标题；客服一行范围 + 入口

**不做：**

- 不在活动详情新造价格块。价格在 `RegistrationConfirmModal` 与 checkout 的 `RefundGuaranteeLine`，活动详情只负责「这是什么局」。
- 不把 FAQ/客服折进不可见区域；它们是信任层，必须可发现。
- 不改 `EventActivityGuide` 与 FAQ 的插入顺序（`eventDetailPage.test.ts` 锁定，Quiet Concierge 信任层）。

---

## 5. Wave 2：报名 flow 7 状态

> 报名 flow 不是一屏，是状态机。它不在 Wave 1；单独立项，避免把 4 屏 × 5 状态膨胀成约 35 个状态。

### 5.1 7 状态审计（源码静态）

| 状态 | 可见块 | 卡片 | type role | 主 CTA | 信任完整度（价格/退款/时间/地点/资格） | 核心问题 |
|---|---:|---|---:|---|---|---|
| Step 0 | 7 | 5 surface | 4 | 1 | 2/5（时间/地点） | Hero/费用/小信/氛围/双人成行 5 模块并列；价格/退款缺席 |
| Step 1 | 4 | 1 容器 | 4 | 1 | 0/5 | 选预算时无价格/时间/地点/退款 |
| Step 2 | 5 | 1 容器 + 选项 | 4 | 1 | 0/5 | 同上；细节折叠应保持 |
| Confirm | 8 | 2 | 4 | 1 | 3/5（价格/退款条件渲染） | eyebrow 与 title 重复；装饰进度条；信任条件化 |
| Cashier | 9 | 2 + 4 方案卡 | 5 | 1 | 4/5（缺资格） | 4 方案 + 3 政策入口 + 放弃入口竞争 |
| Success | 9 | 3 | 4 | 1 主 + 1 次 | 2/5 | 回执说明 + 长提醒句 + 开启按钮争 CTA |
| Terminal | 4 | 1 | 4 | 1 | 2/5 | 已报名无价格/退款上下文 |

口径：层 = 用户能单独说出的一件事；折叠内容不计首屏；静态源码，未真机渲染。5.1 的「可见块」含行动栏/chrome，不等于内容层。

### 5.2 现状 → 目标（内容层 + 行动栏）

> 此前表格把 CTA 算作第 4 层；按 §3 口径，行动栏不计入内容层。下表把「3 个内容层 + 1 条行动栏」拆开写，总数仍是 4 个可见块（Terminal 为 3）。

| 状态 | 现状内容层 | 目标内容层 | 目标排法（内容层 + 行动栏） |
|---|---:|---:|---|
| Step 0 | 5 | 3 | ① 这是什么局（hero）② 为什么适合你（小信一句）③ 费用/氛围/双人（一条次级入口）+ 行动栏 |
| Step 1 | 3 | 3 | ① 问题 + 教练一句 ② 预算选项 ③ 事实条 + 行动栏 |
| Step 2 | 3 | 3 | ① 问题 + 教练一句 ② 期待选项 ③ 细节折叠 + 行动栏 |
| Confirm | 4 | 3 | ① 订座信息 ② 费用 ③ 场地/退款保证 + 行动栏 |
| Cashier | 6–7 | 3 | ① 票 + 费用 ② 方案（2 + 更多）③ 支付/退款保证 + 行动栏 |
| Success | 7 | 3 | ① 已入座 ② 接下来（回执 + 提醒合并）③ 亮点 + 行动栏 |
| Terminal | 3 | 2 | ① 状态摘要 ② 价格/退款 + 行动栏 |

### 5.3 最高 ROI 的四件事

| 优先级 | 动作 | 结果 |
|---|---|---|
| P0 | Step 1/2 footer 加一行「¥X · 周六 19:00 · 南山区」+ 退款短句 | 0 新增内容层；信任 0/5 → 4/5 |
| P0 | Confirm 删 eyebrow/装饰进度条，价格/退款无条件可见 | 8 可见块 → 6；内容层 4 → 3 |
| P1 | Cashier 方案 4 → 2 +「更多方案」，退款/费用说明合并 | 9 可见块 → 6；内容层 6–7 → 3 |
| P1 | Success 回执 + 提醒合成「接下来」块 | 9 可见块 → 6；内容层 7 → 3 |

### 5.4 Wave 2 硬约束

- 价格/退款/时间/地点/资格在决策点必须可见；不能只藏在 FAQ 或折叠里。
- Confirm/Cashier 不去标点；支付、退款、取消句保留完整标点。
- 每个状态 ≤3 个 type role（数值/法务/合规例外）。
- Terminal 允许 2–3 层，因为终态只需「现在什么状态 + 下一步」。
- Terminal states 全保留：loading / stale / empty / already joined / error / overflow。
- 不新造价格块；不把 `DuoEntryLink` 放到支付之后；不删「稍后再报名」的退路（可改成文字链）。
- 双人成行、优惠券、套餐选择属于付费/权益逻辑，本波只做层级与位置，不改规则。

---

## 6. KPI 与验收

### 6.1 主指标（结构）

| KPI | 目标 | 验证 |
|---|---|---|
| 四屏内容层 | 23 → 12（累计 -47.8%） | 4 屏 × 5 状态人工计数 + 截图 |
| 每渲染状态 type role | ≤3（数值/法务/合规例外） | D1 冻结基线，Wave 1 不新增 role |
| 每屏实心主按钮 | 恰好 1 个 | 逐屏检查 |
| 同一事实出现次数 | ≤1 | 逐屏检查 |
| 非豁免文案行级预算 | 100% 合规 | `check-copy-length` |
| 每 PR 可见字数净增 | ≤0 | `check-copy-length --report` |

### 6.2 结局护栏（不劣化，不是增长 KPI）

- 注册漏斗（discover → detail → registration）
- 活动详情 → 报名转化
- 结果页分享率
- 退款/客服工单量
- 5 秒复述正确率：兴趣/排桌中/活动详情 ≥4/5；结果页不做

### 6.3 不做的度量

- 不把「总字数下降」当成功；总字数只作产出报告。
- 不把「层数下降」当唯一成功；层数下降但理解变差，算失败。
- 不用「平均字数」做团队考核；它会奖励删事实。

---

## 7. 硬冻结：不允许删/不允许压

以下内容进入 `check-copy-length` 的 protected list，不只写在文档里：

1. 支付、退款、取消、候补、资格、价格、发票相关句。
2. 微信审核词表、禁词、AIGC 角标、合规/隐私/协议。
3. 信任层：FAQ、24 小时场地承诺、主持推进义务句、客服入口、`formatIceWaitingHostLine`。
4. 人格资产：`readingBeats`、12 签名、技能/属性名、图鉴编号、诚实卡面。
5. 盲盒 NPC/剧情/碎片/任务文案。
6. `errorBaselines` 错误码契约、服务端动态错误的可执行信息。
7. 活动详情 `EventActivityGuide` 与 FAQ 的插入顺序（测试锁定）。
8. 结果页 AIGC 角标（fail-closed）与分享资产。

---

## 8. 执行排期（2.5 周）

### 交付形态

- 1 个大 PR，4 个 commit：兴趣 / 排桌中 / 活动详情 / 结果页回归。
- 直接上开发版，不加 feature flag；合并前先用分支构建上传开发版验证。
- Owner：Taro Engineer 端到端；PM 锁事实；UIUX 锁构图。

### Week 0：收口（2 天）

- 当前 HEAD `c257b41d8`；当时 97 个未提交文件（不含本文档；加入本文档后 100+）。
- 按主题拆 1–2 个 PR：① 文案 humanization；② 其他杂项。不能合并的个别改动单独 stash，不进入基线 PR。
- 合并后 `git status` 干净，记录 baseline SHA；四屏波只从这个 SHA 开分支。
- 验收：`npm run guardrails`、`npm run typecheck`、`npm run build:weapp -w mini-program` 通过；字数/层数/截图快照存档。
- 不在脏工作区上直接叠四屏改动。

### 前置闸 PR（1 天，必须先合并）

- 纳入本文档 `docs/design/2026-12-03-copy-compression-decision.md`，把 Conditional GO、12 层目标、硬冻结清单、NO-GO 项写死。
- `scripts/check/check-copy-length.mjs` 增加 `--report`：
  - 输出每文件/每屏可见文案条数与字数；
  - `--fail-on-net-increase` 对比 baseline，净增 >0 失败；
  - 不新增 baseline 条目。
- 新增 `scripts/check/copy-length-protected.json`：路径 + 关键句指纹；protected 文案被删除或改写时失败；覆盖需 PM 在同 PR 显式修改 list。
- 加 fixture 测试：protected 文案删除必须失败，普通文案改写不误报。
- PR 模板增加三项：一屏一命题、内容层计数、删除去向表。
- 冻结 4 屏 × 5 状态的 type role / 按钮 / 事实重复 / 首屏事实完整度基线，同时冻结 4×5 状态清单。

### Week 1：兴趣 + 排桌中

- **D2 兴趣 3 → 2**：`apps/mini-program/src/pages/onboarding/extended-data/index.tsx`；删 H1「把兴趣热度标出来」，气泡成为唯一指令；保留 tap ladder、三档热度、已选等级、footer 统计 + CTA；同 PR 删空壳；`--report` 净增 ≤0；PM 确认事实未漂移。
- **D3 排桌中 3 → 2**：`apps/mini-program/src/pages/matching-status`；badge 与 headline 是同一事实，合并为一行状态；保留 N/6 + 还差 N 位、自动刷新、桌面场景；同 PR 删空壳。
- **D4 评审缓冲**：PM 事实评审；UIUX 构图评审；DevTools 先跑兴趣/排桌中 2×5 状态，抓明显布局问题。
- **D5 活动详情开工**：`apps/mini-program/src/pages/event-detail/index.tsx`；4 块见 §4.5；不新造价格块；不重复计算已删的小悦 tip / 客服长解释。
- 每屏 before/after + 删除去向表。

### Week 2：活动详情 + 验证 + 报告

- **D6** 完成活动详情 6 → 4 块；补结果页 4 → 4 回归截图（只证明没被顺手改坏）。
- **D7** DevTools 跑 4 屏 × 5 状态 = 20 张，先修布局。
- **D8** iOS/Android 真机各一台；5 秒测试：3 屏 × 5 人（非项目组成员），≥4/5。
- **D9** 回归：`npm run typecheck`、`npm run guardrails`、`npm run build:weapp -w mini-program`、`npm run verify:subpackage-styles -w mini-program`、`npm run test -w mini-program`，加定向 `eventDetailPage.test.ts`。
- **D10** merge commit（保留 4 个 commit）+ 发报告 + 开始 2 周监控。
- **开发版时序：** 合并前用分支构建上传开发版，或 DevTools 预览 + 真机预览二维码；合并后再上传一次，确保 commit 一致。不要等合并后才第一次上真机。

### Wave 2（另起 1.5–2 周）

- 报名 flow 7 状态，按 §5 执行。
- 先做 P0（Step 1/2 事实条、Confirm 去 chrome），再做 P1（Cashier、Success）。
- Wave 2 开始前，Wave 1 报告必须签字。

---

## 9. 验证矩阵

### 9.1 四屏 × 5 状态

| 屏幕 | 状态 1 | 状态 2 | 状态 3 | 状态 4 | 状态 5 |
|---|---|---|---|---|---|
| 兴趣 | 默认 | 已选 1–2 | 已选满 | 长兴趣名 | 提交中或错误 |
| 结果 | 正常 | 长原型名 | 缺分析 fallback | AIGC 角标缺失 | 分享态 |
| 排桌中 | 等待中 | 3/6 | 6/6 | 已排成 | 已取消或已结束 |
| 活动详情 | 正常 | 长标题 + 长场地 | 场地待定 | 已满或已取消 | FAQ + 退款展开 |

D1 可替换为真实状态，但不能少于这 5 类。DevTools 跑全量 20；真机各抽 8 个关键状态，覆盖每屏默认 + 长文/空/错误/已满。

### 9.2 报名 flow × 7 状态

Step 0 / Step 1 / Step 2 / Confirm / Cashier / Success / Terminal。每个状态至少覆盖默认 + 一个异常/边界（条件退款、价格 0、双人、候补、已报名）。

### 9.3 通过标准

- CI：typecheck、guardrails、`build:weapp`、`verify:subpackage-styles`、`test -w mini-program`、定向测试。
- 视觉：每屏 before/after；无空心卡片；无新增字号/圆角；每屏 1 个强调区。
- 理解：5 秒复述 ≥4/5；不达标先修，不带病合并。
- 真机：iOS/Android 各一台；DevTools 截图矩阵齐全。

### 9.4 Merge gate（全过才合并）

- [ ] 12 层/内容块，或真实 13 层 + PM/UIUX 签字
- [ ] 每个渲染状态 ≤3 个 type role；无新增 font-size / radius
- [ ] 每屏 1 个实心主按钮；同屏同一事实 ≤1（结果页只回归：若当前没有实心主按钮，记 0，不为了 gate 新造 CTA）
- [ ] 非豁免文案符合 copy charter：title 14 / body 20 / button 12 / status 18 / loading 14 / toast 20
- [ ] 卡片数不增；单卡内容元素 ≥2；每屏 1 个强调区
- [ ] 4×5 DevTools + iOS/Android 真机截图
- [ ] 5 秒测试 3 屏 ≥4/5
- [ ] `--report` 净增 ≤0；protected 未被删改
- [ ] 结果页回归截图
- [ ] 结局基线已记录
- [ ] decision doc / AGENTS §12 / protected list / post-wave note 已更新

---

## 10. 回滚与监控

- **提交结构：** 一个 merge commit / rebase 保留 4 个 commit（兴趣 / 排桌中 / 活动详情 / 结果回归），按屏 revert。
- **Owner：** Taro Engineer 端到端；PM 锁事实；UIUX 锁构图。
- **监控：** Owner 盯 2 周。异常触发器：
  - 退款/客服工单集中指向某一屏；
  - 详情 → 报名连续 7 天低于基线 15%，且样本 ≥100；
  - 5 秒复述 <4/5。
- **样本不足：** 样本 <100 时写「insufficient data」，不宣称「不劣化」。
- **回滚：** 先回滚单屏 commit，不回滚整波；文档同波更新。

---

## 11. 风险与 anti-pattern

| 风险 | 表现 | 护栏 |
|---|---|---|
| 空心卡片 | 字删了，壳还在 | 卡片数不增；单卡内容元素 ≥2；同 PR 删壳 |
| 口号腔 | 每句都短、都像标语 | 一句只做一件事；保留一个完整句 |
| 图标代词 | 删字后用图标代替，`JoyJoinIcon` 回退 🎯 | 图标必须有语义映射；不用图标替代事实 |
| 折叠藏事实 | 价格/退款/资格被折进 FAQ | 决策点必须可见；折叠只放解释 |
| 模板化极简 | 抹平全息卡、桌面场景、仪式感 | 结果页/排桌中保留专属 moment |
| 留白补偿 | 删字后靠大留白撑「高级」 | 用层级/字重/构图，不是空白 |
| 去标点歧义 | 退款句变条件句 | 信任文案保留句号/逗号 |
| Goodhart | 为字数删事实 | 总字数只报告，不考核 |
| 大 PR review 疲劳 | 一次改四屏，评审只看结论 | 4 个 commit + 每屏 before/after + 删除去向表 |
| 删过头 | 用户看不懂或误读 | 5 秒测试 + protected list + 真实 13 层可签字保留 |
| Token 继续漂移 | 文案减了，字号/圆角反而增加 | 不新增 font-size/radius；按渲染状态量，不按目录 |
| H5/DevTools 正常、真机空白 | 子包样式或资源未随包 | iOS/Android + `verify:subpackage-styles` + 开发版先验 |
| 基线污染 | before 混入上一波未提交改动 | Week 0 先收口 97 个文件，从干净 SHA 开分支 |
| 过度隐藏 | 次级信息找不到 | 第 5 层只能是已有 disclosure；入口要有信息 scent |

---

## 12. 待决与下一步

### 12.1 执行顺序（与 §8 一致）

1. **Week 0：** 收口 97 个未提交文件，合并 1–2 个 PR，记录 baseline SHA。
2. **前置闸 PR：** 本文档 + `--report` + protected list + PR 模板 + 4×5 基线，先合并。
3. **Week 1：** D2 兴趣、D3 排桌中、D4 评审、D5 活动详情开工。
4. **Week 2：** D6 活动详情完成 + 结果回归、D7 DevTools、D8 真机 + 5 秒、D9 回归、D10 合并 + 报告。
5. **Wave 2：** Wave 1 报告签字后，报名 flow 7 状态另起 1.5–2 周。

### 12.2 今天就能做的 5 件事

1. 评审本文档；通过后随前置闸 PR 合并。
2. 把 97 个文件分成 1–2 个 PR，先合并。
3. 开前置闸 PR。
4. 约 5 位非项目组测试用户 + 两台真机。
5. 指定 PM/UIUX 评审人。

### 12.3 未决

- 12 层是目标，允许真实 13 层，但需 PM/UIUX 签字，不凑数。
- 结果页 eyebrow 保留（已锁）。
- 活动详情不新造价格块（已锁）。
- 5.4 的「Terminal states 全保留」指现有状态不删；Wave 2 是否把全部候补/退款终态纳入 7 状态审计范围，需在 kickoff 单独确认。

---

## 13. 评审记录

2026-12-03 发布前 explicit review pass。PM/UIUX 结论沿用本轮前置评审 memo；Commercial/Engineering 为本次发布前检查。

| 角色 | 结论 | 依据 / 备注 |
|---|---|---|
| PM | APPROVE | 范围 = 已评审的决策与执行计划；验收 = 文档落盘、README 入口、KPI/风险/排期完整；风险已在 §11 接受；release notes = 本 PR 描述。 |
| Commercialisation | APPROVE | 内部工程/设计决策文档；不改变定价、权益、包装或用户可见文案；无 adoption/positioning 缺口。 |
| UIUX | APPROVE | 3–4 内容层契约、四屏 16→12、报名 7 状态目标与既有设计评审一致；13 层签字 caveat 已在 §12.3 记录；本轮无视觉代码改动。 |
| Engineering | APPROVE | docs-only；`git diff --check` 通过；本地相对链接 2/2 可解析；无密钥/代码/构建影响；不触碰 PR #679。 |

---

## 附录 A：文案预算与标点边界

### A.1 行级预算

| 类型 | 上限 |
|---|---:|
| 标题 | 14 字 |
| 正文 | 20 字/句 |
| 按钮 | 12 字（主 CTA 建议 ≤8） |
| 状态 | 18 字 |
| 加载 | 14 字 |
| Toast | 20 字 |
| 新增字符串硬 ceiling | 28 字 |

`scripts/check/check-copy-length.mjs` 的 28 字是硬 ceiling，不是目标；目标是上表。

### A.2 标点

| 场景 | 句号 | 逗号 | 间隔号 `·` |
|---|---|---|---|
| 标签/按钮/数值 | 不留 | 不留 | 可连同级事实 |
| 状态句 | 不留 | 少用 | 不用 |
| 正文 | 留 | 少用 | 不用 |
| 信任文案（价格/退款/时间/地点/资格） | 必须留 | 必须留 | 只用同级事实 |

### A.3 删除去向表模板

| 删除项 | 去向（合并/移入已有 disclosure/确认重复后删除） | 判断 |
|---|---|---|
|  |  |  |

---

## 附录 B：外部基准来源

- Nielsen Norman Group, *How Little Do Users Read?* — <https://www.nngroup.com/articles/how-little-do-users-read/>
  - 20–28% 是从停留时长推算的估算，不是眼动测量；只作方向，不作精确 KPI。
- Nielsen Norman Group, *Progressive Disclosure* — <https://www.nngroup.com/articles/progressive-disclosure/>
  - 超过 2 层披露通常可用性下降；初始层必须覆盖高频需求。
- Nielsen Norman Group, *Visual Hierarchy in UX* — <https://www.nngroup.com/articles/visual-hierarchy-ux-definition/>
- Nielsen Norman Group, *First 2 Words: A Signal for the Scanning Eye* — <https://www.nngroup.com/articles/first-2-words-a-signal-for-scanning/>
- Baymard Institute, *Readability: The Optimal Line Length* — <https://baymard.com/research-articles/line-length-readability>
  - 英文正文 50–75 字符；CJK 参考 WCAG 的 40 字上限。
- W3C, *Understanding Success Criterion 1.4.8: Visual Presentation* — <https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html>
  - 每行 ≤80 字符；CJK ≤40 字。
- Google Fonts, *Understanding measure/line length* — <https://fonts.google.com/knowledge/using_type/understanding_measure_line_length>
- Mintlify UX Writing benchmarks — <https://mintlify.com/content-designer/ux-writing-skill/reference/benchmarks>
  - 按钮 2–4 词、标题 3–6 词、正文 15–20 词/句；作为行业实践，不是实验结论。
- 中文移动端 15–25 字/行：行业经验值（多篇中文排版实践一致），不是同行评审结论；以 WCAG 40 字为无障碍上限，以 15–22 字为设计目标。

---

## 附录 C：测量口径与可复核

- 文案扫描：TypeScript AST，提取 JSX 文本 + 含 CJK 的 StringLiteral/NoSubstitutionTemplateLiteral；跳过 import/className/id/analytics 调用；按 file + text 去重。
- 范围：`apps/mini-program/src`（排除 `__tests__`、fixtures、assets、dist、qa3d、dev、debug）+ `packages/shared/src/copy` + `packages/shared/src/personality` + `packages/shared/src/features`；排除 `featureFlags.ts`。
- 结构指标：`<Text>` 元素、可见 JSX 文本节点、JSX 元素总数、BEM card/section/row 块、SCSS 行数/阴影/渐变/rgba/字号/圆角。
- 版本快照：2026-11-30 `0f07d43f4`、2026-12-01 `8d0e92a98`、2026-12-02 `09c512f7a`、2026-12-03 HEAD、2026-12-03 工作区。
- 所有数字是静态源码测量，不是真机渲染；层数是默认渲染状态，折叠内容不计。

---

## 附录 D：PR 描述模板

```md
## Scope
- [ ] Pre-gate merged
- [ ] Interest 3→2
- [ ] Matching 3→2
- [ ] Event detail 6→4 blocks
- [ ] Results 4→4 regression only

## Per screen
- Before/after screenshots:
- Layers before → after:
- Deletion destination table:
- Shell deleted:

## Evidence
- 4×5 DevTools:
- iOS:
- Android:
- 5-sec test: __/5, __/5, __/5
- `--report` net:
- Protected list untouched: yes/no

## Out of scope
- Global token migration
- Results redesign
- Global punctuation removal
- Server/payment
- Personality/Flash/Icebreaker
- New features
```

---

## 执行记录（2026-12-04）

### 已合并范围

| 范围 | PR | 结果 |
|------|----|------|
| 决策文档 | #680 | 本文 |
| Wave 1 | #681 | 兴趣 3→2、排桌中 3→2、活动详情 6→4；结果页 4→4 未动 |
| Wave 2 P0 | #682 | Step 1/2 事实条，Confirm 眉题与装饰进度条删除 |
| Wave 2 P1 | #683 | 收银台方案折叠为 2 + 「更多方案」，退款/手续费合并，双人入口前移 |
| Wave 2 Success | #684 | 回执 + 提醒合并为「接下来」 |
| Wave 2 Terminal | #685 | 已报名状态价格/退款内联 |
| Wave 3a | #686 | Step 0 三个同级披露折叠为一个安静行 |
| 跟随修正 | #687 / #688 | profile guidance 契约与主分支测试对齐 |
| **前置门（本 PR）** | — | copy-length ratchet、`--report`、protected list、PR 模板、4×5 基线 |

累计层数：23 → 12（-47.8%），Wave 1 16 → 12（-25%）。结果页保持 4 层，仅做回归。

### 前置门交付物

| 交付物 | 路径 |
|--------|------|
| copy-length ratchet + `--report` + `--fail-on-net-increase` | `scripts/check/check-copy-length.mjs` |
| 28 字上限基线（10 条） | `scripts/check/copy-length-baseline.json` |
| 可见文案净字基准（1175 条 / 11130 字） | `scripts/check/copy-length-report-baseline.json` |
| 硬冻结句子（26 条，删除或改写即失败） | `scripts/check/copy-length-protected.json` |
| 契约 fixture（12 条） | `scripts/check/check-copy-length.test.mjs` |
| 4×5 状态与结构基线 | [`2026-12-04-copy-compression-4x5-baseline.md`](./2026-12-04-copy-compression-4x5-baseline.md) |
| PR 三字段（一屏一命题 / 内容层计数 / 删除去向表） | `.github/pull_request_template.md` |
| CI 步骤（ratchet / fixtures / net ≤ 0） | `.github/workflows/quality-gates.yml` |

`copy-length-report-baseline.json` 是单调门的冻结参照，普通 PR 不得重写；只有显式重新冻结（并在 PR 说明原因）才可用 `--write-report-baseline` 更新。

### 本 PR 已执行的验证

| 命令 | 结果 |
|------|------|
| `npm run guardrails` | exit 0（含 ratchet、12 fixtures、净字 gate） |
| `npm run typecheck -w mini-program` | exit 0 |
| `npm run typecheck -w @joyjoin/shared` | exit 0 |
| `npm run test -w mini-program` | 418 files / 4164 passed，1 skipped，exit 0 |
| `node scripts/check/check-copy-length.mjs --report --fail-on-net-increase` | 11130 字，delta 0，exit 0 |
| `node --test scripts/check/check-copy-length.test.mjs` | 12/12 passed |

### 仍待人工执行（未通过，不得写成已通过）

- 4×5 = 20 个状态的 DevTools 截图矩阵。
- iOS / Android 各一台真机（每屏 8 个关键状态）。
- 三屏 5 秒回忆测试 ≥4/5。
- 结果页回归截图。
- 上线后 2 周 outcome baseline（<100 样本记 INSUFFICIENT_DATA）。

结构性与 CI 门已收口；上述渲染/真人证据完成前，发布状态仍是「前置门已合并、人工门待跑」，不是无条件 GO。
