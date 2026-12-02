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
- Post-processing AI-generated copy before it ships.

Do **not** use it to override domain gates: brand/terminology → `joyjoin-brand-guidelines`; flash
story → `flash-story-writing`; 气场精读 → `check-reading-copy.mjs` + the reading voice spec.

## Core rule

去AI味不是把句子改短、加语气词，而是把模板痕迹换成人能核对的事实、具体的场景和一个明确的判断。
先锁事实，再动语气：数字、时间、地点、价格、资格、承诺、边界都不能在改写中漂移。
改完要能直接发；一句话删掉后信息不变，它大概率该删。

## The photograph test

Use this before the five passes when the copy is translating data (scores, tiers, percentages)
into a sentence about a person.

A sentence that needs a degree word the reader cannot check (`收得最紧`, `用得少`, `留得少`) is
explaining the data, not writing a person. Split the job into three layers:

| Layer | Job | Example |
|---|---|---|
| Identity | answer “who is this” | `你是典型社牛柯基。` |
| Signature | one picturable behavior | `人一多，你通常是先开口的那个。` |
| Data | keep the number as a number | `最高：亲和力、快乐值 · 最低：稳定感` |

Three rules: one sentence one job; the person is the subject, not the abstract dimension; write
occasion → action → consequence and delete explanation/degree words.

**Can you picture it?** `亲和力高` cannot be pictured. `人一多，你通常是先开口的那个` can. If it
cannot be pictured, it is a label wearing a scene's clothes.

This is a rewrite lens, not a fact source: keep the underlying number, threshold, or eligibility
unchanged. If the data has no scene to attach to, ship the label instead of inventing one.

## Diagnose first: five signals

| Signal | Looks like | Fix |
|--------|------------|-----|
| 结构套话 | 首先/其次/最后、综上所述、值得一提的是、由此可见 | Delete, or state the real relation |
| 机器词汇 | 赋能/助力/旨在/深耕/抓手/闭环/底层逻辑；进行讨论、利用 | Use the verb a person would say |
| 过度工整 | 总-分-总、每段等长、三连排比、每段都总结 | Break symmetry; merge or split by content |
| 强行升华 | 每个结尾都要上价值、鸡汤收束、不敢说不 | Stop at the point; allow a flat ending |
| 低信息密度 | 只有正确但空的判断，没有人/事/数字/结果 | Add a verifiable detail, or cut it |

Also scan for 翻译腔 (被动句、长定语、名词化) and 客服腔 (非常抱歉给您带来不便、亲/哦/呢 on
trust paths). Full phrase lists and false positives: [`references/ai-tone-signals.md`](./references/ai-tone-signals.md).

## Workflow: five passes

1. **Read the room.** Who reads this, what are they doing, what should they do next? Read the
   surface's existing tone in `packages/shared/src/copy/toneMap.ts` and
   `docs/copy/brand-copy-strategy.md`.
2. **Mark, don't rewrite.** Put one sentence per row in a table: 原文 / 信号 / 它携带的事实 / 建议.
   A sentence that carries no fact but still sets a scene may stay; a sentence that only restates
   the previous one goes.
3. **Lock facts.** Write a fact ledger: numbers, dates, prices, eligibility, deadlines, who does
   what, refund/seat rules, promises. These may not change. If a fact is missing, do not invent
   it — ship the weaker true sentence or ask the owner.
4. **Rewrite in two moves.** Delete first (empty transitions, double emphasis, forced aphorisms,
   "不是…而是…" with no real contrast, closing summaries). Then say it: concrete moment, verb +
   object, one idea per sentence, brand warmth without extra particles on trust paths.
5. **Re-read aloud.** If it sounds like a person explaining something to a friend, ship. If it
   sounds like a brand deck or a customer-service script, go back to pass 2.

Rewrite depth: **L1** word swap · **L2** sentence rewrite · **L3** paragraph rewrite. Never L3 on
payment, refund, legal, safety, or eligibility copy. Per-surface limits:
[`references/scene-tiers.md`](./references/scene-tiers.md).

## Quick examples

| Before | After | Why |
|--------|-------|-----|
| 在这个快节奏的时代，我们致力于为都市青年赋能，打造高质量的社交体验。 | 周三下班后，六个人，一张桌。地点在南山，吃完各回各家。 | 删掉时代句和抽象动词；留下真实承诺（时间、人数、地点、低压力）。 |
| 您的报名已成功，请准时参加活动。 | 周六 19:00，南山区。桌已经排好了，提前十分钟到就好。 | 事实不变，但读者知道何时、何地、做什么。 |
| 很抱歉，操作失败，请稍后重试。 | 没成功，再点一次就好。 | 品牌错误句式；不假装道歉，只给下一步。 |
| 这不仅是一场饭局，更是一次重新认识城市的机会。 | 一顿饭，六个陌生人。吃完想再见的人，会在连接里出现。 | 删掉"不仅…更是…"的升华，换成具体机制。 |

Examples are illustrative, not shipping copy — verify product facts before reuse.

## Troubleshooting

**Every sentence became short and punchy.** That is a new template. Merge sentences that share a
subject; keep one longer sentence per paragraph.
**The copy lost warmth.** Warmth comes from noticing the reader's situation, not from particles.
Add a concrete detail or a permission ("不想说话也可以").
**I removed a necessary disclaimer.** Trust/safety copy is exempt from "delete the boring sentence".
Keep the reason and next step; cut only the apology padding.
**It still sounds like AI.** Look for unsourced specificity (invented time/weather/quote), three-item
lists, and a summary paragraph at the end. Delete the summary first.
**A fact is missing.** Do not invent it. Ship the weaker true sentence or ask the owner.

## Review checklist

- [ ] Every number/date/price/eligibility/commitment is unchanged
- [ ] No banned terminology (匹配/社交/灵魂/会员/圈子) and no machine explanation
- [ ] No fabricated proof, quote, or precise detail
- [ ] Tone matches the surface (trust paths: zero particles, clear next step)
- [ ] No three-item lists, no 首先/其次/最后, no closing 升华
- [ ] Read aloud once; a person could say it without embarrassment
- [ ] The photograph test passes: the sentence names an occasion/action/result, not a score with a degree word
- [ ] Domain gates still pass: `check-reading-copy.mjs` (reading), `check-flash-story.mjs` (flash)

## References

- [`references/ai-tone-signals.md`](./references/ai-tone-signals.md) — full taxonomy, phrase lists, false positives
- [`references/scene-tiers.md`](./references/scene-tiers.md) — per-surface tone, rewrite depth, examples
- [`references/before-after.md`](./references/before-after.md) — worked rewrites with fact ledgers
- `docs/copy/brand-copy-strategy.md` (canonical terminology/tone) · `flash-story-writing/references/de-ai-check.md` (story pass)
