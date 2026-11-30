# Personality Test P1/P2 Content Pass

> Status: **owner-approved 2026-11-30**, implemented in the same change set.
> Scope: the P1/P2 items from the Q1 audit — Q99, Q2, Q3, Q12, Q26, Q33, Q37, Q70.
> Predecessor: `docs/design/2026-11-30-personality-q1-option-refresh.md` (Q1 shipped first).
> Sprint Contract: `.git/.orchestration/sprints/sprint-contract.20261130_personality_p1p2_content.md`.

## 1. Why this pass exists

The Q1 audit found a bank-wide pattern: many scenarios were re-dressed over time while their
options and feedback stayed frozen from an older frame. Q1 was the visible failure. The audit's
P1/P2 shortlist is the rest of the mismatch that is worth fixing without re-authoring the bank:

- **P1 Q99** — a Western-style 「欢迎聚会」 that almost never happens in mainland tier-1
  compounds.
- **P1 Q2** — an anchor whose A/C options were near-duplicates on five of six traits, so the
  item could not separate "easygoing" from "novelty-seeking".
- **P2 Q3/Q12/Q26/Q33/Q37/Q70** — visible copy that reads literary, translated, abstract, or
  simply unnatural; Q33's feedback was orphaned from a food question; Q26/Q37 had shifted
  feedback keys; Q3/Q70 feedback described behaviour the option did not contain.

The construct of every question is unchanged. **No question changes scores in the shipped
version:** Q2 was evaluated for a score change to remove the A/C duplication, but the variants
changed adaptive termination, so all loadings were reverted to their original byte-identical
values. Every item keeps its original scores.

## 2. Q99 — mainland neighbor frame (scenario only)

| | |
|---|---|
| Before | 新搬到一个社区，邻居们组织了一个欢迎聚会。 |
| After | 刚搬进新小区，楼栋群里有人张罗周末在楼下聚一次。 |

Options, scores, question, and feedback are unchanged. The construct is still "join vs avoid a
new-group gathering"; the frame is now 楼栋群 + 楼下聚, which is recognizable in all four
tier-1 cities and does not require a Western-style hosted party.

## 3. Q2 — differentiate A/C (anchor, text only)

**Before:** A 「我都可以！哪个都好玩！」 and C 「要不试试最特别的那个？」 both carried
`O+2 / C−2 / E−1 / P+1`; only A differed by one point. The item could not tell "go along with
the group" from "chase the novel option".

**After (shipped):**

| Opt | Text | A | C | E | O | X | P |
|---|---|---|---|---|---|---|---|
| A | 我都行，你们定就好。 | +1 | −2 | −1 | +2 | 0 | +1 |
| B | 我查下距离和评分，做比较表？ | 0 | +4 | −1 | −2 | 0 | −1 |
| C | 要不试试最特别的那个？ | −1 | −2 | −1 | +2 | 0 | +1 |
| D | 我想去能安静聊天的地方。 | 0 | 0 | +3 | −2 | 0 | −1 |
| **Net** | | **0** | **0** | **0** | **0** | **0** | **0** |

A now reads as deferential and warm; C reads as novelty-seeking. The visible choice is no
longer a near-duplicate, even though the loadings stay frozen.

**Why scores stayed frozen:** two score variants were tested. The first moved A/C on A/O/X;
the second moved only A/C on X. Both preserved zero-sum, but both changed adaptive termination
in the bank-level locks: `metaConsistency.test.ts` flagged a trait-faithful session, and
`traitShrinkage.test.ts` terminated a scripted long session early and changed the paired
session sequence. That is a real user-facing regression (fewer questions, different result
shape), not a snapshot to update. Score recalibration of an anchor needs its own simulation
pass; it is **not** bundled with a copy refresh.

## 4. Q3 — natural spoken responses (text only)

| Opt | Before | After |
|---|---|---|
| A | 太好了！立刻调整计划加入，越多人越开心 | 行，计划挪到明天，今晚去凑热闹。 |
| B | 明确拒绝聚会，坚守自己的计划 | 这次不去了，我就按原计划来。 |
| C | 尝试把朋友拉入你的计划，或另约时间 | 要不你们来我这边？或者改天再约。 |
| D | 感到烦躁，需要时间消化这个冲突。 | 有点烦，先缓一缓再回他。 |

Scores unchanged. Feedback B is corrected from 「临时改约？那可不行…」 (which describes
changing an appointment) to 「说好的事你会照做，临时插进来的局很难打动你。」 (which
describes declining a new invite).

## 5. Q12 — one literary line (text only)

A 「刺激！雨中玩耍别有风味。」 → 「也行，雨中玩一次挺特别。」 Scores unchanged; the
existing feedback 「下雨了反而更好玩…」 still matches.

## 6. Q26 — concrete scene, action-shaped options (text only)

| | |
|---|---|
| Before scenario | 如果把你放在一个10人的社交圈子里， |
| After scenario | 朋友组的局来了十来个人，大半你不熟。 |

Options become actions instead of slash-separated role labels:

- A 负责热场，张罗大家玩起来。
- B 张罗人、对接资源，让局顺起来。
- C 聊得深，顺便给大家科普。
- D 先在边上看着，偶尔搭两句。
- E 不抢话，但一直在场。

Scores unchanged. Feedback now covers A–E: D is the observer line and E is the steady-anchor
line, fixing the old shift where D's text was actually E's and E was missing.

## 7. Q33 — natural conflict scene + correct feedback (text only)

| | |
|---|---|
| Before scenario | 在狭窄的过道，你不小心和迎面走来的人撞了一下，对方看起来心情不好并咕哝了一句不客气的话。 |
| After scenario | 过道里不小心撞到人，对方皱着眉嘟囔了一句。 |

Options:

- A 赶紧说声不好意思，先走开。
- B 心里不爽，但忍住了没接话。
- C 回一句「明明是你先撞的」。
- D 道个歉，再看看对方有没有事。

Scores unchanged. **All four feedback strings are replaced** — the previous strings (「说尝就
尝」「做功课之后再行动」「不是我的菜」「友情值拉满」) belonged to an old food question and never
described this scenario.

## 8. Q37 — quoted, natural wording + feedback repair (text only)

| | |
|---|---|
| Before scenario | 当朋友问你我该不该换工作/结束一段关系？这类重大人生抉择时， |
| After scenario | 朋友发来消息：「我该不该换工作？」「要不要分手？」 |

Options:

- A 帮ta把利弊一条条列出来。
- B 先问ta到底怎么想，不急着给建议。
- C 讲讲自己或别人的类似经历。
- D 直接说我的看法，不绕弯子。
- E 让ta跟着感觉走，我都支持。

Scores unchanged. Feedback now covers A–E: D is the blunt-advice line, E is the
support-without-deciding line, fixing the old shift where D's text was E's and E was missing.

## 9. Q70 — natural wording + feedback that does not invent an activity (text only)

| | |
|---|---|
| Before scenario | 朋友说发现了一个很刺激但略有风险的新活动。 |
| After scenario | 朋友说发现了个新玩法，挺刺激，但也有点风险。 |

Scores unchanged. The scenario stays deliberately vague so the item measures novelty-seeking vs
caution, not preference for a specific activity. Feedback A/C no longer assume a height/jump
activity:

- A 第一个说走就走的人，通常是你。
- C 在旁边给大家拍照加油，也是一种参与。

## 10. Feedback coverage fixes

| Question | Before | After |
|---|---|---|
| Q3 B | 临时改约？那可不行，信用这东西你在意。 | 说好的事你会照做，临时插进来的局很难打动你。 |
| Q26 D/E | D carried E's line; E missing | D observer line + E steady-anchor line |
| Q33 A–D | Food-question feedback | Conflict-specific feedback |
| Q37 D/E | D carried E's line; E missing | D blunt-advice line + E support line |
| Q70 A/C | Assumed a height/jump activity | Activity-neutral lines |

**Still open (not this pass):** Q7/Q16/Q20/Q34/Q51/Q56/Q57 missing E, Q60 missing F, and
`Q_PLAYFUL_SLIDER` key mismatch. These are recorded as a separate feedback-coverage follow-up;
they are not user-visible mismatches of the same severity as Q33.

## 11. Measurement & rollback

- **Baseline:** Q1/Q2/Q99 option distributions and completion/skip rates from
  `assessment_answers` for the target environment; record SQL, timestamp, and N. If N < 30,
  the T+7 read becomes the baseline.
- **T+7 / T+14:** Q2 option distribution (A vs C separation), Q99 distribution, Q3/Q12/Q26/Q33/
  Q37/Q70 option distributions, first-question-to-completion rate, and archetype share.
- **Triggers:** completion drop > 3pp, skip-rate doubling, or Q2/Q99 archetype share shift
  > 3pp → revert the affected block.
- **Rollback:** content-only `git revert`; no flag, schema, or client release is required.

## 12. Files touched

- `packages/shared/src/personality/questionsV4L1.ts` — Q2/Q3/Q12
- `packages/shared/src/personality/questionsV4L2.ts` — Q26/Q33/Q37
- `packages/shared/src/personality/questionsV4Extended.ts` — Q70
- `packages/shared/src/personality/questionsV4Advanced.ts` — Q99
- `packages/shared/src/personality/feedback.ts` — Q3/Q26/Q33/Q37/Q70
- `apps/mini-program/src/pages/onboarding/personality-test/idleWhispers.ts` — Q33 comment only
- `scripts/simulate/data/question-bias-audit.json` — regenerated
- this doc + Sprint Contract

**Not touched:** engine, matcher, config, `contentExperienceMap.ts`, server routes, schema.
