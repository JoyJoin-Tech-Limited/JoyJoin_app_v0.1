---
name: copy-humanization
description: >
  Rewrite JoyJoin user-facing copy so it sounds like a person instead of a template:
  diagnose AI-flavor signals, lock facts and commitments, then rewrite by scene and tone.
  Use when copy feels stiff, formulaic, over-explained, or obviously AI-written.
  Trigger phrases: "去AI味", "说人话", "文案太像AI", "改得自然一点", "这段有点套话".
---

# Copy Humanization

## When to use this skill

- New copy reads like a press release: 总结腔, 翻译腔, 三段式, or every paragraph ends with a lesson.
- Rewriting onboarding, empty/error states, notifications, event detail, payment, or marketing copy.
- Reviewing a PR whose copy is technically correct but generic, over-neat, or says nothing.
- Post-processing AI-generated copy before it ships; see `references/verb-test.md` for the audit.

Do **not** use it to override domain gates: brand/terminology → `joyjoin-brand-guidelines`; flash
story → `flash-story-writing`; 气场精读 → `check-reading-copy.mjs` + the reading voice spec.

## Core rule

去AI味不是把句子改短、加语气词，而是把模板痕迹换成人能核对的事实、具体的场景和一个明确的判断。
先锁事实，再动语气：数字、时间、地点、价格、资格、承诺、边界都不能在改写中漂移。

## The deletion test

Cut each sentence in half. If no fact, action, person, number, or boundary is lost, delete it; do not
hunt for a synonym. Write the page's core sentence first (≤20 characters, concrete subject + action or
judgment); if you cannot, the thinking is not finished. Then scan for second-order templates:
`不是 X，而是 Y`, four-character strings, three-part semicolon symmetry, aphorism endings, self-Q&A,
total-part-total. Replace each with a plain sentence that still works without the rhythm. Rhythm is
punctuation, not decoration: mix short and long sentences, and do not use dashes or parentheses to hide
a loose structure. Full method and acceptance checks:
[`references/essence-distillation.md`](./references/essence-distillation.md).

## The photograph test

Split data-to-person sentences into three layers: identity (`你是典型社牛柯基。`), signature (one
picturable behavior), data (the number stays a number). Person is the subject; write occasion →
action → consequence; if it cannot be pictured, it is a label wearing a scene's clothes. Full table:
[`references/photograph-test.md`](./references/photograph-test.md).

## The verb test

Most “weird word” bugs are not word choice. They are sentences that treat a quality, a sentence, or
a feeling as a physical object someone can move. Ask three questions of every sentence:

| Question | Fail | Pass |
|---|---|---|
| Who does it? | `仓鼠总往颊囊里塞东西` (animal), `这句话还给他` (no actor) | `你把他卡住的那一步说了一遍` |
| Can a person do it? | `攒着` `还给他` `捡起来说` (metaphor) | `记住` `说给他听` `专门提一句` |
| Which thing or quote? | `优点` `情绪` `关系` (container) | `“哪个最难”` `那句“运气好”` |

**Substitution test:** replace the verb with plain Mandarin. If it reads better, the original was
decoration. `攒` → `记住`; `还给他` → `说给他听`; `捡起来说` → `专门提一句`. **Read-aloud test:** if
nobody would say it to a friend, rewrite it; then check person subject, real action, thing-or-quote object.

**Process rule:** start from observed moments, not a thesis. Do not write a summary sentence and
make every paragraph prove it. One beat = one observed moment; delete the thesis. See
[`references/verb-test.md`](./references/verb-test.md) for the full case and audit rules.

Diagnose first: 结构套话 · 机器词汇 · 过度工整 · 强行升华 · 低信息密度 · 翻译腔 · 客服腔. Phrase lists: [`references/ai-tone-signals.md`](./references/ai-tone-signals.md).

## Workflow: six passes

1. **Read the room and lock facts.** Match tone; record numbers, dates, prices, eligibility, promises.
2. **Mark, don't rewrite.** One sentence per row: 原文 / 信号 / 它携带的事实 / 建议.
3. **Delete first.** Empty transitions, double emphasis, forced aphorisms, closing summaries.
4. **Write the core sentence (≤20 chars) before the paragraph.** If it will not come, thinking is not done.
5. **Say it, then run the verb test.** Person subject, real action, thing-or-quote object.
6. **Re-read aloud.** If it sounds like a brand deck, go back to pass 2.

Rewrite depth: **L1** word swap · **L2** sentence rewrite · **L3** paragraph rewrite. Never L3 on
payment, refund, legal, safety, or eligibility copy. Limits: [`references/scene-tiers.md`](./references/scene-tiers.md).

## Troubleshooting

**Every sentence became short and punchy.** That is a new template. Merge sentences that share a subject.
**The copy lost warmth.** Warmth comes from noticing the reader's situation, not from particles.
**It still sounds like AI.** Look for unsourced specificity, three-item lists, and a closing summary.
**A word feels off but the linter passes it.** Run the verb test. **A fact is missing.** Do not invent it.

## Review checklist
- [ ] Every number/date/price/eligibility/commitment is unchanged; no fabricated proof, quote, or detail
- [ ] No banned terminology (匹配/社交/灵魂/会员/圈子) and no machine explanation
- [ ] Tone matches the surface (trust paths: zero particles, clear next step); no three-item lists, no 首先/其次/最后, no closing 升华
- [ ] Verb test: person subject, real action, thing-or-quote object; no metaphor verbs or container nouns
- [ ] Read aloud once; photograph test passes (occasion/action/result, not a score with a degree word)
- [ ] Domain gates still pass: `check-reading-copy.mjs` (reading), `check-flash-story.mjs` (flash)

## References
- [`references/verb-test.md`](./references/verb-test.md) — metaphor verbs, container nouns, audit rules
- [`references/essence-distillation.md`](./references/essence-distillation.md) — deletion test, core sentence, second-order patterns, rhythm
- [`references/photograph-test.md`](./references/photograph-test.md) — identity/signature/data layers
- [`references/ai-tone-signals.md`](./references/ai-tone-signals.md) — full taxonomy, phrase lists, false positives
- [`references/scene-tiers.md`](./references/scene-tiers.md) · [`references/before-after.md`](./references/before-after.md)
- `docs/copy/brand-copy-strategy.md` · `flash-story-writing/references/de-ai-check.md`
