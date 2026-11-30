# Personality Test Q1 Option Refresh + Bank Audit

> Status: **owner-approved 2026-11-30**, implemented in the same change set.
> Scope: Q1 only for bank edits; the rest of the 177-item bank is audited and deferred.
> Predecessor: `docs/design/2026-10-14-personality-test-content-refresh-pr1.md` (PR1 re-dressed
> Q1's scenario but froze option text + scores). This pass fixes the mismatch PR1 deliberately
> deferred. It is a separate amendment to the PR1 plan, **not** the tail re-dress PR2 named in
> that doc.

---

## 1. Why Q1 had to change

PR1 moved Q1 from a 居酒屋/同事 frame to a 电梯/邻居 frame, but kept the old options
byte-identical. The result was a scene and an answer set from two different eras:

| Problem | Evidence |
|---|---|
| Three of four options are declines | 旧 A 去 / 旧 B 看安排 / 旧 C 有约 / 旧 D 累 — the response space is 1 yes + 3 no |
| The most common mainland urban move is missing | 「先加微信 / 拉我进群，人先认识，局再说」 has no option |
| Old scores contradict the new neighbor semantics | 旧 A carries A−1, E−2 (enthusiasm coded as low affinity / low stability); 旧 C carries A+3 (polite decline coded as high affinity) |
| Wording is translated / literary | 「小馆」「一起来吗」；real speech is 馆子/小店、你也来？ |

**Design rule for the new set:** four MECE responses on two axes — 人去不去 × 局去不去:

1. **去** — 「好啊，我放个包就来。」
2. **人先认识，局再说** — 「行，加个微信，有局叫我。」
3. **礼貌拒绝 + 回请** — 「今晚有约了，改天我请。」
4. **边界拒绝** — 「谢谢啦，我晚上想自己待会儿。」

No option is a disguised duplicate; every option is a real thing a 25–32yo in 北京/上海/广州/深圳
could say to a neighbor in an elevator.

---

## 2. Shipped Q1

**Scenario** (29 code points, client clamps at 2 lines):
「搬来第一周，同层邻居拎着菜进电梯：晚上几家凑一桌，你也来？」

**questionText** (not rendered by `MascotQuestionHeader.tsx` while a scenario exists):
「你会怎么回？」

| Opt | Text | Trait scores | Response family |
|---|---|---|---|
| A | 好啊，我放个包就来。 | A−1 C−1 E−2 O+3 X+3 P+1 | 去 |
| B | 行，加个微信，有局叫我。 | A+1 C+2 E0 O−1 X−1 P−1 | 人先认识，局再说 |
| C | 今晚有约了，改天我请。 | A+2 C0 E+1 O−1 X0 P+1 | 礼貌拒绝 + 回请 |
| D | 谢谢啦，我晚上想自己待会儿。 | A−2 C−1 E+1 O−1 X−2 P−1 | 边界拒绝 |

Per-trait net: **A 0 · C 0 · E 0 · O 0 · X 0 · P 0**, total **0**.
This is stricter than the earlier total-zero draft: the P5b debias lock
(`questionBankDebias.test.ts`) requires every question×trait option loading to sum to zero,
so the final scores were re-centered trait by trait while keeping option semantics. The
regenerated bank audit's `inflationScore` is a separate positive-drift × imbalance dispersion
metric; with all per-trait nets at zero Q1 is no longer a ranked outlier. The
`Minor rebalancing needed` action string is emitted for every question, not just Q1.

**Feedback** (`feedback.ts` Q1):

- A 「包一放就下楼，你是那种先答应再说的行动派。」
- B 「人先加上，局可以慢慢来——这是你的社交节奏。」
- C 「拒绝还给下次留了门，这话说得有分寸。」
- D 「能把“我想自己待会儿”说出口，也是一种边界感。」

**Watch item:** D carries A−2 while its feedback praises the boundary. That is intentional
(affinity measures social warmth, not moral worth), but if the T+7 read shows D is chosen
disproportionately by otherwise high-A users, revisit the A−2 to A−1 rather than touching
the option text.

---

## 3. Bank audit — what else needs work

Method: extracted all 177 items from `questionsV4.ts` and read scenario + options; the UI
renders **only `scenarioText` when present**, so hidden `questionText`/option mismatches are
not user-facing. Priority is based on the visible surface, anchor status, and cultural fit.

| Priority | Item | Finding | Recommendation | Status |
|---|---|---|---|---|
| **P0** | Q1 | Frozen 居酒屋-era options under a neighbor scenario | Shipped above | **Fixed** |
| **P1** | Q99 | 「新搬到一个社区，邻居们组织了一个欢迎聚会。」 — Western-style welcome party, rare in mainland tier-1; the construct (join vs avoid a new-group gathering) is fine | Replace with a mainland frame, e.g. 「刚搬进新小区，楼栋群里有人张罗周末在楼下聚一次。」 | **Fixed in P1/P2 pass** |
| **P1** | Q2 | Anchor; A and C are near-duplicates (both O+2/C−2/E−1/P+1); 团建 is workplace rather than daily | Keep the 团建 frame (PR1 owner decision); differentiate A/C by rewording A, because score variants changed adaptive termination | **Fixed in P1/P2 pass** |
| **P2** | Q3 | Anchor; D is an emotion (「感到烦躁」) rather than an action; A is extreme (「越多人越开心」) | Copy polish only; scores are load-bearing, so measure before changing | **Fixed in P1/P2 pass** |
| **P2** | Q12 | A 「刺激！雨中玩耍别有风味。」 is literary/translated | 「也行，雨中玩一次挺特别。」 | **Fixed in P1/P2 pass** |
| **P2** | Q33 | 「咕哝」 is literary; C 「理直气壮地回一句你也撞到我了」 is unnatural dialogue; feedback belonged to a food question | Natural conflict scene + conflict-specific feedback | **Fixed in P1/P2 pass** |
| **P2** | Q37 | 「当朋友问你我该不该换工作/结束一段关系？」 — missing quotes/punctuation; 「结束一段关系」 is clinical | 「朋友发来消息：「我该不该换工作？」「要不要分手？」」 | **Fixed in P1/P2 pass** |
| **P2** | Q70 | 「一个很刺激但略有风险的新活动」 is vague; A/C feedback assumed a height/jump activity | Keep the intentional ambiguity, fix wording + feedback | **Fixed in P1/P2 pass** |
| **P2** | Q26 | 「如果把你放在一个10人的社交圈子里，」 is abstract, not a scene; D/E feedback keys shifted | Concretize + action-shaped options + restore E | **Fixed in P1/P2 pass** |

The P1/P2 items shipped together in
`docs/design/2026-11-30-personality-p1-p2-content-pass.md` as a second, separately measured
pass. Q1 shipped first so its own T+7 read is not mixed with the batch.

**Not changing:** Q5 全家福 (family, not urban-youth daily, but universal and high-signal),
Q6 聚餐店, Q7 生日礼物, Q8 团队游戏, Q150 买错票, and the strong daily-life tail around
Q136–Q153. They are already mainland-native and/or load-bearing anchors.

---

## 4. Scenario verdict — is there a more daily mainland frame?

The approved elevator + 拎着菜 + 几家凑一桌 version is the best balance of:

- **daily mainland life** — 电梯、拎菜、楼下凑一桌 are recognizable in all four tier-1 cities;
- **in-person body language** — the invite is face-to-face, not a group chat;
- **photographability** — a specific moment someone can picture;
- **universality** — no city-specific venue, no trend-dependent activity.

Alternatives considered and rejected:

| Alternative | Why not |
|---|---|
| 快递柜/驿站取件 + 楼下烧烤 | Very daily, but narrower (烧烤/小区配置) and adds a second prop |
| 社区团购群/楼栋群拼单 | Very mainland, but group-chat removes the in-person beat and overlaps Q2/Q6's digital frame |
| 露营/飞盘 | Trend-worn; dates the item |
| 居酒屋/小馆 | The old residue this change removes |

---

## 5. Measurement & rollback

- **Baseline before deploy:** Q1 option distribution from `assessment_answers` for the target
  environment (question_id indexed). Record SQL + timestamp + N. If N < 30, the T+7 read
  becomes the baseline of record.
- **T+7 / T+14:** option distribution, 换一题 skip rate, first-question dwell, completion rate,
  cohort archetype share.
- **Triggers:** completion drop > 3pp, skip-rate doubling, or archetype share shift > 3pp on
  Q1 → content-only revert.
- **Rollback:** `git revert` of the Q1 block + feedback entry. No flag, no schema, no client
  release needed for the revert to take effect on the next server/shared build.

---

## 6. Files touched

- `packages/shared/src/personality/questionsV4L1.ts` — Q1 scenario/question/options/scores
- `packages/shared/src/personality/feedback.ts` — Q1 A–D feedback
- `docs/systems/PERSONALITY_TEST_SYSTEM.md` — Q1 example
- `scripts/simulate/data/question-bias-audit.json` — regenerated artifact
- this doc + Sprint Contract
  `.git/.orchestration/sprints/sprint-contract.20261130_personality_q1_option_refresh.md`

**Not touched:** engine, matcher, config, `contentExperienceMap.ts` (Q1 domain/motif unchanged),
`idleWhispers.ts` (category unchanged), server routes, mini-program, schema.
