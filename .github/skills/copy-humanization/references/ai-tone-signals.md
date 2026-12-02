# AI-Tone Signals (Chinese-first)

Adapted from the five-skill stack surveyed in 「让 AI 写得更像人：5 个值得安装的写作 Skill」
(humanizer, Humanizer-zh, stop-slop, taste-skill, shuorenhua). humanizer's rules trace to
Wikipedia's "Signs of AI writing"; shuorenhua's core discipline is "lock facts, then tone".
This file is JoyJoin's adaptation, not a copy of any upstream word list.

## The formula

> AI 味 = 模式化 + 不犯错 + 没人味

Three layers, fixed in this order:

1. **Information** — is there a fact, a scene, a judgment, or a trade-off?
2. **Structure** — does the shape follow the content, or a template?
3. **Words** — are the verbs and transitions ones a person would use?

Fix words first and you get the same empty text in fresher clothes. Fix information first; most
"AI flavor" disappears when a sentence has something to say.

## 1. Formulaic structure words

| Pattern | Why it reads as AI | Fix |
|---------|--------------------|-----|
| 首先 / 其次 / 再次 / 最后 | Imposes order the content may not need | Delete, or use real sequence only when steps matter |
| 综上所述 / 总而言之 / 简而言之 | Re-summarizes what the reader just read | Delete the summary |
| 值得一提的是 / 需要注意的是 / 更重要的是 | Announces importance instead of showing it | State the thing; let the reader judge |
| 不难发现 / 由此可见 / 这说明 | Narrator explains the obvious | Delete, or give the evidence |
| 换句话说 / 也就是说 | Restates the previous sentence | Keep only if the restatement is clearer |
| 有人说…也有人说… | False balance with no named source | Name the source or drop the debate |
| 不是…而是… | Manufactured contrast | Keep only when correcting a real misconception |
| 既能…又能… / 不仅…而且… | Adds a second clause that adds no information | Pick the one that matters |

## 2. Machine vocabulary and abstract verbs

Replace with what a person would actually say:

| Machine | Human |
|---------|-------|
| 赋能 / 助力 | 帮 / 让 |
| 旨在 / 致力于 | 是为了 / 一直在做 |
| 涵盖 | 包括 |
| 深耕 | 做了 X 年 |
| 抓手 | 办法 / 入口 |
| 闭环 | 走完 / 接上 |
| 底层逻辑 | 原因 / 规则 |
| 进行讨论 | 聊 |
| 利用 | 用 |
| 实现 / 打造 / 构建 | 做到 / 做 / 搭 |
| 优化 / 提升 | 改好 / 提高 |
| 落地 / 沉淀 / 对齐 / 打通 | 上线 / 留下 / 确认 / 接上 |
| 颗粒度 / 方法论 | 细到什么程度 / 做法 |

Internal docs may use this vocabulary. **User-facing copy may not.** In user copy it signals a
company talking to itself.

## 3. Over-neat structure

- 总-分-总, equal paragraph lengths, identical openings, a numbered list for everything.
- Three-item lists used as a rhythm, not because there are three things.
- Every section ends with a summary sentence; every paragraph starts with a topic sentence.
- A heading for each two paragraphs, because the outline came before the content.

Fix: merge paragraphs that share a subject; let one section be longer; delete section summaries;
vary openings by starting with the concrete thing instead of the category.

## 4. Forced elevation and positivity

- Every ending must 升华: 愿你… / 让我们一起… / 未来可期 / 不负热爱 / 奔赴山海.
- Chicken-soup summary that tells the reader what to feel.
- Inability to end flat, or to say a negative thing plainly.

Fix: stop at the last concrete fact. If a judgment is needed, make it specific and own it. JoyJoin
can be warm without being inspirational: warmth is noticing the reader's situation, not adding a
blessing.

## 5. Low information density

Signs: no number, no named place, no time, no result, no trade-off, no first-hand material;
opinions that are correct and non-committal ("体验很好，值得一试").

Fix: add one verifiable detail. If you cannot, cut the sentence.

**Fake specificity is worse.** Unsourced precise time, weather, expression, room detail, quote, or
"我有个朋友" reads *more* AI, not less. Real credibility comes from how the writer knows, what they
got wrong first, which fact changed their judgment, and what is still uncertain.

## 6. 翻译腔

- Passive voice: 被认为 / 被广泛使用 / 受到了…的关注.
- Long attributives before the noun: 一个能够满足…需求的….
- Nominalization: 对…进行优化 / 对…做出调整 / 有着…的特点 / 起到了…的作用.
- Frame phrases: 在…方面 / 对于…而言 / 伴随着… / 随着…的发展 / …之一.

Fix: find the actor, make it the subject, use a verb. "我们对流程做了调整" beats "对流程进行了调整".

## 7. 客服腔 / 塑料礼貌

- 非常抱歉给您带来不便 / 请您谅解 / 如有疑问请随时联系.
- 亲 / 哦 / 呢 / 啦 on payment, refund, ban, privacy, or safety paths.
- Apology before the fact, or a closing offer of help that adds no next step.

Fix: say what happened, what the reader should do, and by when. Politeness lives in the structure,
not in padding.

## English slop list (for README, English brand strings, overseas copy)

Not only … but also · in today's fast-paced world · it's important to note that · delve into ·
leverage · seamless · robust · unlock · elevate · embark on a journey · at the end of the day ·
ultimately · moreover/furthermore when the relation is obvious · "it's not just X, it's Y" · rule of
three · em-dash pileups · generic "we're excited to announce".

JoyJoin's user-facing copy is Chinese; this list matters for developer docs and English marketing.

## Format and layout signals (long-form, not UI labels)

- Paragraphs of 1–3 sentences; split anything over 4.
- Space between Chinese, English, and numbers.
- Use 「」 for quoted Chinese copy, not curly double quotes.
- Avoid em dashes for explanation; use a comma or a full stop.
- No separator piles (`——`, `===`, `***`), max 3 heading levels.
- Avoid the "关键词：解释" bullet mold when a sentence would do.

A 4-character button or a toast is not an article. Do not apply long-form layout rules to UI
microcopy.

## False positives: keep these

- **Ordered steps** genuinely need 首先/其次.
- **Legal, refund, eligibility, safety, and privacy text** keeps its precision. Compress the
  apology, never the consequence.
- **UI consistency repetition** (button label repeated in the toast) is not redundancy.
- **"不是…而是…"** when it corrects a real misconception, e.g. 「不是相亲，是一桌人吃饭」.
- **Particles on 悦仔 surfaces** (≤3) are brand-approved, not AI flavor.
- **Product names, English technical terms, internal docs** are exempt.
- **A flat ending** is allowed. Not every piece needs a lesson.

## Diagnosis table

Use this format for audits and PR comments:

| # | 位置 | 原文 | 信号 | 携带的事实 | 处理 |
|---|------|------|------|------------|------|
| 1 | 空状态标题 | 暂无数据 | 低信息 | 无 | 补场景 + 下一步 |
| 2 | 活动详情首段 | 这是一场…的体验 | 套话 + 升华 | 时间/人数/地点 | 重写为具体承诺 |

Severity:

- **P0** — meaning, commitment, eligibility, or a number changed; fabricated fact/quote. Must fix.
- **P1** — empty claim or template structure that hides missing information. Fix before ship.
- **P2** — word-level polish. Fix when touching the file.

Do not rewrite everything. Fix P0/P1, then stop; over-editing produces a new uniform style.
