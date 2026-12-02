# Scene Tiers

The same sentence can be right on one surface and wrong on another. Read the room before rewriting:
who is the reader, what are they doing, and what must they do next?

Tone modes come from `packages/shared/src/copy/toneMap.ts`; terminology and hard rules live in
`docs/copy/brand-copy-strategy.md`. This file adds rewrite depth and surface-specific traps.

| Surface | Tone mode | Depth | Reader state | Hard limit |
|---------|-----------|-------|--------------|------------|
| System UI | system-ui | L1 | Mid-task, wants to finish | Zero particles on trust paths; never change amounts/states |
| 悦仔 voice | yuezai-voice | L2 | Waiting, empty, or celebrating | ≤3 particles; action guidance mandatory |
| Social / game | social-game | L2 | In a group, may feel exposed | No ranking, no forced participation, names/roles exact |
| Notification / push | system-ui | L1–L2 | Glancing at a lock screen | Service-only; time/venue/action exact; no marketing |
| Trust-sensitive | system-ui | L1 | Anxious, comparing, deciding | Reason + next step + timeline; no softened consequences |
| Long-form | yuezai-voice or system-ui | L3 | Researching, deciding whether to join | Facts, inclusions, eligibility; no summary ending |
| Marketing / social | social-game | L3 | Scrolling, skeptical | Real proof only; one CTA; no invented quotes/numbers |
| Flash story | — | handoff | Reading a story | Use `flash-story-writing`; not this skill |

L1 = word swap · L2 = sentence rewrite · L3 = paragraph rewrite. **Never L3 on payment, refund,
legal, safety, or eligibility copy.**

## System UI

Buttons, labels, form hints, toasts, dialogs, settings.

- Verb first: 保存修改 / 去支付 / 重新排桌. A button is an action, not a topic.
- Keep the label and the resulting toast consistent; UI repetition is not redundancy.
- Errors: what happened + what to do next. No fake apology, no "请联系客服" unless there is a real
  channel and a real reason.
- Do not add personality where the reader is trying to complete a task.

## 悦仔 voice

Empty states, loading, success, celebration, gentle nudges.

- One mascot beat per screen, not a paragraph of cuteness.
- Empty state must include an action: 「悦仔还没找到适合你的局，先看看下周？」
- Warmth is situational, not decorative. A permission ("不想说话也可以") beats an exclamation mark.
- Never let the mascot joke about the reader's loneliness, appearance, spending, or failure.

## Social / game

Icebreaker prompts, recap cards, quip chips, group games.

- Group-safe: assume the most anxious person at the table is reading.
- No ranking, scoring, or "best/worst" framing unless the game explicitly owns it.
- Names, roles, and turn order are facts; do not paraphrase them.
- Do not force disclosure. An invitation is not a requirement.
- Keep safety boundaries (skip, pass, report) visible and unchanged.

## Notification / push

Subscribe messages, in-app notices, reminders.

- Service-only. No marketing, no "回来看看", no engagement bait in WeChat subscribe messages.
- Exact time, venue, and action. If the venue is not assigned, do not imply it is.
- One CTA. The deep link must match the sentence.
- No emoji in push copy; no invented urgency ("最后 3 个名额" only if true and sourced).

## Trust-sensitive

Payment, refund, cancellation, seat changes, bans, privacy, account deletion.

- Formal-warm, zero particles, no 亲/哦/呢/啦.
- State the consequence plainly: what happened, what it means, what happens next, by when.
- Never soften a deadline, fee, loss of eligibility, or refund condition.
- Keep legal references and eligibility wording exact; compress only the apology padding.
- If the reader must contact support, say how and when, not "如有疑问请随时联系".

## Long-form

Event detail, FAQ, landing pages, guides.

- Structure by the reader's questions, not by a corporate outline: what is this / who is it for /
  what happens / what does it cost / what if I cancel.
- One idea per paragraph. Concrete nouns. Numbers with sources.
- Say what is included and what is not; say who it is not for.
- End on the last concrete fact or the next action. No 升华, no "希望你能在这里遇见更好的自己".
- WeChat review vocabulary: 排桌/排桌完成/合拍度/活动画像/轮桌畅聊; avoid 匹配/社交/灵魂/撮合/AI.

## Marketing / social

Posters, Moments, Xiaohongshu, campaign pages.

- The hook is a concrete situation, not a pun: 「周三下班后，和不认识的人吃顿饭」 beats
  「解锁城市社交新方式」.
- One CTA. Do not stack QR code + "扫码报名" + "私信我" + "评论区见".
- Proof must be real: no invented testimonials, percentages, waitlists, or "本周最受欢迎".
- Keep the brand's warmth; cut the advertising breathlessness.

## Handoffs

- Terminology/brand dispute → `joyjoin-brand-guidelines` + `docs/copy/brand-copy-strategy.md`.
- Flash story episode → `flash-story-writing` (its `de-ai-check.md` is the domain gate).
- 气场精读 reading copy → `check-reading-copy.mjs` + `docs/design/2026-12-01-personality-reading-voice.md`.
- Copy that changes a price, refund, eligibility, or safety rule → route to the owning service
  first; copy must not invent policy.
