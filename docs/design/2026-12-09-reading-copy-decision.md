# 气场精读文案：四簇审计与分享标题决策

日期：2026-12-09
范围：气场精读 8 拍策展文案、原型 `shareVariants`、结果页分享标题
状态：已实现（见 §8），P2 剩余部分保留待定（见 §9）

---

## 0 五步审计

| 步 | 内容 |
|---|---|
| ① 质疑需求 | 来源：本会话四簇提问（`headlineHint` 5/7、practice 12/12、misread 8/12、密度）。证据：`check-reading-copy.mjs` 扫描 + 逐字段可达性核实。删掉今天的损失：**零** —— 四簇中只有 practice/misread 上屏，且它们是「读起来准不准」的问题，不是功能问题。 |
| ② 删除 | 删 `shareVariants` 两套（registry 36 条 + service 3 字段/响应/提示词/校验段）。谁在用：无人（见 §2 的事实纠正）。损失：零。回滚：git revert 单 commit。 |
| ③ 简化 | 分享标题从 `${archetype}已解锁：${tagline}`（12 种，同原型所有人相同）改为 12 × 3 条轮换。同样的用户结果，多出可变量，不加存储。 |
| ④ 提速 | 分析耗时未变；本轮省下的是「为不上屏的文案做 4 天 PRD」——单这一项约 3.5 人天。加速目标无基线，标 `待验证`。 |
| ⑤ 自动化 | **锁定**。①②③ 未产生需要长期自动化的流程；只加了两条 ratchet 防回归（见 §8.5），不是流水线。 |

---

## 1 决策建议

四个簇没有一个值得立项。先删掉没人消费的分享文案，再把唯一流出 App 的那条路径——**分享标题**——当成 3 天小项目做；practice/misread 在编辑器里改；密度不动。

---

## 2 核心依据

### 2.1 执行中发现的两处事实错误（均已纠正）

1. **`headlineHint` 不是死文案。** 先前判断「零消费者」有误：`apps/mini-program/src/pages/onboarding/personality-test/results/FinalStage.tsx:713` 渲染 `「{xiaoyueAnalysis.headline}」`，位于「打开气场精读」CTA 上方，值来自 `snapshotByState[state].headlineHint`（`xiaoyueAnalysisService.ts:1330`）。**保留**。
2. **结果页不是没有分享埋点。** `useResultShareActions.ts` 已有完整漏斗（`share_action_selected` / `share_save_success` / `poster_generation_failed` / `share_clip_*` 等 10 个事件）。真正缺的只有微信原生菜单（右上角 ···）路径，本轮补了两个事件。

这两处都是「凭印象判断消费者」造成的，处理办法写进了 §8.6。

### 2.2 唯一真正离开 App 的文本是分享标题

- `results/index.tsx:344` → `buildShareTitle(name, visual.tagline || visual.description)`
- `resultHelpers.ts:269-276` → `${archetype}已解锁：${detail}`
- 海报 `sharePoster.ts` 对 reading / beats / misread / practice 零命中

即：**186 条气场精读一个字都不离开 App**。一个原型的用户发出去的标题完全一样——这是分享文案里唯一的规模问题。

### 2.3 趋势支撑

2026-12-09 检索：人格测试类小程序的传播点已从「测完即走」转向「测完即传」，结果页承担可晒性；三层机制为结果页一键分享 / 好友匹配度 / 人格图鉴；同期明确提示避免强制或诱导分享，靠内容价值驱动。来源：搜狐《2026年爆款MBTI人格测试小程序：从测试到传播》（`sohu.com/a/1085722293_122993176`）。

---

## 3 repo 落点

| 项 | 路径 |
|---|---|
| 策展文案三表 | `apps/server/src/xiaoyueAnalysisService.ts`（`ARCHETYPE_READINGS` / `snapshotByState` / `verdictByState`） |
| 原型注册表 | `packages/shared/src/personality/archetypeRegistry.ts` |
| 分享标题构造 | `apps/mini-program/src/pages/onboarding/personality-test/results/resultHelpers.ts` |
| 结果页接线 | `apps/mini-program/src/pages/onboarding/personality-test/results/index.tsx` |
| 精读门禁 | `scripts/check/check-reading-copy.mjs` |
| 门禁词表 | `packages/shared/src/personality/readingBeats.ts` |
| 分享埋点范式 | `apps/mini-program/src/lib/profile/useProfileCardShare.ts:150` |

---

## 4 衡量指标

- **北极星**：结果页分享率（按原型分桶）。基线：**无** —— 原生菜单路径今天才有事件，`share_timeline` / `share_app_message` 从本轮起积累。
- **护栏 1**：整体分享率不降（对比 `share_action_selected` 存量事件）。
- **护栏 2**：微信审核无标题类驳回（30 天窗口）。

---

## 5 风险与回滚

| 级别 | 风险 | 回滚 |
|---|---|---|
| P0 | 无（删除的是无消费者字段） | git revert |
| P1 | 新标题措辞被微信驳回 | 令 `getArchetypeShareTitles` 返回 `[]`，`buildShareTitle` 自动落回旧公式；无需发版开关 |
| P2 | 四张卡的 misread 改写让老用户觉得「不像我了」 | 单条字符串回滚 |

合规自检（36 条标题）：无 领/返/免费/必得/转发/集赞/邀我/测/快来；无 匹配/社交/灵魂/AI；无「不是A是B」形状；最长 19 字。

---

## 6 优先级与交接

| 优先级 | 工作 | 人天 | 归属 |
|---|---|---|---|
| P0 | 删两套 `shareVariants` | 0.5 | 后端 |
| P0 | 补原生菜单分享埋点 | 0.5 | 前端 |
| P1 | 标题池 12×3 + 确定性轮换 | 2 | 文案 + 前端 |
| P2 | misread 同质化（4 条改写 + 2 条 ratchet） | 1 | 文案 |
| — | practice 12 条 | 0 | 见 §9，**不做** |

---

## 7 本地化雷达

| 城市 | 判断 |
|---|---|
| 上海 | 首发。分享密度与内容消费意愿最高，同类人格测试传播样本集中。 |
| 北京 | 次发。群聊传播密度高，但标题类合规审核风险最高，放在上海验证之后。 |
| 深圳 | 与北京同期。人口结构年轻，转发链路短。 |
| 广州 | 后发。本地生活渠道更依赖线下口碑，线上分享杠杆较低。 |

---

## 8 实际落地

### 8.1 P0 删除
- `archetypeRegistry.ts`：12 个 `display.shareVariants` 块（36 条）+ `ArchetypeShareVariants` 接口 + `ArchetypeDisplay.shareVariants` 字段。
- `xiaoyueAnalysisService.ts`：`XiaoyueShareVariants`、结果字段、`shareVariantsSchema`、`buildShareVariants()`、提示词样例块与规则 8（后续规则重编号）、内容校验三行。
- `useResultsXiaoyueAnalysis.ts` 本地类型、`discovery.ts` 的 `XiaoyueAnalysisPublicResult`。
- 服务端测试 3 处断言 + 7 处 fixture。

### 8.2 P0 埋点
`results/index.tsx` 的 `useShareAppMessage` / `useShareTimeline` 各发一个 `analytics.interaction()` 事件。走已白名单的 `interaction` 通道，无需改服务端 allowlist。

### 8.3 P1 标题池
- `ArchetypeDisplay.shareTitles: string[]`，12 原型 × 3 条，第一人称角色句，写给不认识该原型的人看。
- `getArchetypeShareTitles(nameOrId)` 接受 id 或中文名，未知返回 `[]`。
- `buildShareTitle(archetype, tagline, titles = [], seed = '')`：有池按 `seed` 哈希取模（seed = `${userId}:${YYYY-MM-DD}`），无池落回旧公式。

### 8.4 P2 misread
改写 4 条，把「别人怎么以为你」换成「那一刻发生了什么」：树洞考拉（沉默被当成同意）、靠谱大象（接活被当成随时有空）、慢热龟（想得慢被当成没想法）、小透明猫（安静导致换场被落下）。同时修掉 koala `xiaoyueFallback.headline` 的「只对对」重字。

### 8.5 新增 ratchet（`scripts/check/check-reading-copy.mjs`）
- 门禁从 3 张表扩到 5 张（补 `snapshotByState` / `verdictByState`）。
- `READING_CORRECTION_SHAPE` + 配额 1（name 拍「不是A是B」）。
- `condition-opener` 配额 4（「有人…你才…」）。
- `repeated-dialogue`：同一句引号台词不得跨原型复用。
- `misread` 双配额：self-suppression ≤4、`别人以为` ≤3。

### 8.6 方法教训
判断一个字段「有没有人读」必须 grep 到 UI 渲染点，不能凭接口名推断。本轮两次误判（`headlineHint`、分享埋点）都是同一个错误，已按此标准复核其余结论。

---

## 9 未做，以及为什么

**practice 12 条不改。** 诊断结果：12 条的动作**功能**其实各不相同（表达偏好 / 接受夸奖 / 推迟判断 / 说完半句 / 留下联系方式 / 具体化 / 确认听众 / 确认需求 / 承认不确定 / 降低标准 / 说出想要）。重复的只是表层形式「开口说一句」。

把 12 条改成人称不同、时态不同、动作不同的句子，会把 12 个人压成同一张嘴——这正是「去 AI 味」最容易犯的反向错误：为了不像模板，统一改成不像模板的另一种模板。是否改由文案负责人逐条判断，不批量执行。

---

## 10 呈现层（P0 → P1-a → P1-b，2026-12-09 第二轮）

文案修完之后做的视觉层级修正。起因是一个更糟的发现：**最好的句子根本不在页面上。**

### 10.1 `verdictLine` 是死字段

`deriveSocialSnapshot` 在 `apps/server/src/xiaoyueAnalysisService.ts:614` 算出 `verdictLine`，`interface` 也在 `:78-79` 声明了它，但 `XiaoyueAnalysisResult`（`:45-63`）没有这个字段，所以它永远进不了响应。全文件只有「声明」和「赋值」两行。

后果：`ARCHETYPE_READINGS` 的 12 条 `verdict`（`:279-378`，已被 `REQUIRED_FIELDS` 门禁覆盖）**全部不上屏**，其中包括心理学家认定的全系统最可证伪的一句——

> 你能在一屋子人里待一整晚，让谁都没注意到你。

而 hero 上唯一的引号大字取的是 `headlineHint`，7 条全部不可证伪、5 条是「你不是A，你是B」形状。这不是「权重加错了」，是**最锋利的那一句被留在了服务器里**。

修法（P0）：
- `XiaoyueAnalysisResult` 增 `verdict: string`。
- 兜底路径 `buildFallbackAnalysisPayload` 取 `snapshot.verdictLine`；模型路径 `parseAnalysisResponse` 取 `fallback.verdict`（schema 验证的是模型 JSON，不能加）。
- 客户端三处类型（hook interface、`discovery.ts` 的 `XiaoyueAnalysisPublicResult`、`FinalStage` 的**内联 prop 类型**）加 `verdict?: string`。第三处是 typecheck 第三次才报出来的——`FinalStage` 不复用 hook 的 interface。
- hero 引言 fallback 链改为 `verdict → headline → isHeroFallback`。
- `verdict` 加进 `check-reading-copy.mjs` 的 `nameBeatCorpus`：换了槽位必须换门禁。

### 10.2 七条要点：从八条横线到一条

原结构每条要点都是 `padding: 24rpx 0` + `& + &` 上边框，任意两行间距恒为 49rpx，「精读要点」标题与分隔器同形，读起来像体检报告。一个阅读块里 8 条横线，直接撞 AGENTS.md §12「One rule per card」。

改为按「这一拍在做什么」分三组（`READING_BEAT_GROUP`，放在 `readingBeats.ts` 紧挨 `READING_BEAT_POLARITY`）：

| 组 | beat | 手段 |
|---|---|---|
| core | name / scene / reason / misread | 组内无横线，标签升主墨，正文不动 |
| aside | shape / order | 缩进 88rpx，无标签（2026-12-11 起；原为标签上置 + `flex-direction: column`） |
| exit | condition / practice | 与 aside 之间**唯一一条**横线 |

三条自我约束：核心组内部绝对等重（挑一条放大＝hero 的错误缩小重演）；误会靠留白不靠响（`polarity === 'caution'` 只改 `line-height: 1.8`，标签不加粗）；`--aside` 是定位不是降级（它解释上方的六维图，是注脚）。

另：`全文 N 字` 从 byline 行移到末尾作 `__detail-reading-colophon`——它原本在正文之前充当第三个 22rpx 粗标，和「悦仔 · 为你读」「精读要点」挤在一起。

**有意偏离设计评审**：评审要求 `--aside` 正文与 hero summary 一起降到 `$font-size-sm`（24rpx）。未采纳——`_variables.scss` 明确 sm 是 chips / 标签尺寸，24rpx 排正文损害可读性。改用缩进表达「脚注」，正文保持 28rpx。2026-12-11 起 `六维` / `顺序` 两个二字标签也不再显示：标题先把注意力拉到一张图上，再让读者读一段关于人的话。

### 10.3 否认通道（2026-12-11 移除）

2026-12-09 曾在核心组末尾加过右对齐一行「这三段不太像我」：点后核心组降墨 + 回执「行，那这段先不算」，埋点 `reading_disagreement { primaryArchetype, beatGroup, readingVersion }`，不折叠不删。

2026-12-11 移除。两个原因：

- 它在读者还在读的时候先问评价，把一段本来该被读完的文字变成待打分的内容；回执又紧跟着 aside，读起来像系统消息，不像人说话。
- 回执只活在当前页面实例里，退出再回来文字回到满墨——「先不算」实际上什么也没记住。

移除范围：`FinalStage` 的 `onReadingDisagree` / `readingDoubtAcknowledged` / 回执节点、页面埋点、`--acknowledged` 与 `-doubt*` 样式。阅读现在以 exit 两拍和字数脚注收尾，不再提供否认出口。持久化方案（`user_persona_vetoes`）一并搁置，等有真正的跨会话入口再谈。

### 10.4 验证

`check-reading-copy` 186 / 5 tables、`check-copy-length` 1184 strings 0 new / 26 protected、`check-class-coverage` no new orphans、`check-doc-mapping` passed、两个 workspace typecheck 无输出。

### 10.5 仍未验证的部分

设计评审的全部结论来自源码测算，没有一次真机渲染。以下七态需要真机签字后才算完成：v2 正常态、legacy 散文回退、解读为空、`isHeroFallback`、长 verdict 换行（hero 在 2026-11-30 有过裁切前科）、非典型混合原型、reduce-motion。
