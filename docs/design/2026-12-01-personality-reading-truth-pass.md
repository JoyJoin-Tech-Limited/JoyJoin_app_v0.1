# 气场精读 Reading Truth Pass

> Status: **superseded on structure, 2026-12-01**. The owner reviewed both this draft and the
> applied voice rewrite and chose **eight beats** (`docs/design/2026-12-01-personality-reading-voice.md`).
> The 8→6 proposal in §S1 below is **rejected — do not implement it**. Everything else here still
> holds and has shipped: canonical archetype names in the reading, one ruler for the fallback and the
> model, band-aware glosses, deficit vocabulary banned from copy, and polarity-aware emphasis
> (`caution` tone, no accent for a weak spot). Kept for the reasoning trail only.
> Status line as originally written: **draft 2026-12-01**, awaiting owner approval.
> Scope: 气场精读 detail sheet — reading beats (copy), emphasis rendering, trait naming, and the two
> server copy paths (LLM prompt + deterministic fallback).
> Trigger: owner review of the 人脉蛛 reading, 2026-12-01. Two complaints: some beats read as
> non-sequiturs, and `最费劲` is rendered in the brand accent although it is not a positive.
> Files in scope:
> `apps/mini-program/src/pages/onboarding/personality-test/results/{readingEmphasis.ts,FinalStage.tsx,index.scss,resultHelpers.ts}`,
> `apps/server/src/xiaoyueAnalysisService.ts`,
> `packages/shared/src/personality/{archetypeNames.ts,traitDisplayConfig.ts}`.

---

## 1. What "提炼不智能" actually decomposes into

The complaint is not one defect. Reading the shipped surfaces plus the 2026-12-01 screenshot gives
four independent failures. Fixing only the purple will not fix the other three.

| # | Failure | Evidence |
|---|---|---|
| A | **Color is lexical, not semantic.** `readingEmphasis.ts` matches `/最省力\|最费劲\|都在高位\|整体偏低/` and paints every hit with one accent token. "省力" and "费劲" are opposite valences receiving identical emphasis. | `readingEmphasis.ts:40`, `index.scss` `--band` |
| B | **The copy contradicts itself.** 正能量性 63 is ranked #1 and therefore called `最省力`, but the gloss attached is the *mid* gloss ("你不打鸡血，也不泼冷水") because the gloss is chosen by profile-level `allHigh/allLow`, not by that trait's own band. | `xiaoyueAnalysisService.ts` `buildTraitReading` |
| C | **Structure carries filler.** Beat 07 says the trait ordering "和「人脉蛛」是同一个走向" — but the archetype is *derived from* that same ordering, so the sentence is a tautology. One beat (the six-trait lens) does three jobs in 100+ characters, while listing three trait names contributes no information. | `tensionLine`, `traitLens` |
| D | **Names and copy drift.** 9 of 12 `ARCHETYPE_READINGS.definition` strings still open with a V1 name (织网蛛 / 开心柯基 / 太阳鸡 …) that no longer matches the card title (人脉蛛 / 社牛柯基 / 小太阳鸡). Separately, three dimensions carry two names each on one screen: 稳定感 vs 情绪稳定性, 外向度 vs 外向性, 快乐值 vs 正能量性. | `archetypeNames.ts` vs `ARCHETYPE_READINGS`; `resultHelpers.ts:77` vs `traitLabels` |

**Additional finding (new, and it explains "突兀" better than any single word).** The screenshot's
beat 07 ends with `补一句“我刚才是慢的”`, and beat 07's framing is `和「人脉蛛」是同一个走向`. Both
phrases are **explicitly banned twice in the current prompt** (`xiaoyueAnalysisService.ts:959`,
`:1016`, `:1019`). They appear nowhere else in the repo, so the served text cannot be produced by
the current code paths — it came from **an older deployed build**, not from a stored row (see the
correction below). Two consequences:

1. Nothing in the product is stale *data*; the stale window is deployment lag. There is therefore no
   regeneration job to run — the fix is to stamp readings with a version so a stale payload is
   detectable on read, and to stop the old phrasing from being *renderable* once the new copy lands.
2. The deterministic fallback is written to a *different* quality bar than the prompt: it uses the
   very phrasings the prompt bans (`同一个走向`, `按场合调度`). Whichever path a user hits, they
   should get the same standard — today they do not.

> **Correction (verified during implementation).** Earlier drafts of this doc assumed a stored
> reading table needed re-validation. There is none: `generateXiaoyueAnalysis` keeps results only in a
> module-level `analysisCache` with a 1 h TTL whose key already embeds
> `XIAOYUE_PERSONA_PROMPT_VERSION` + `XIAOYUE_CRAFT_PROMPT_VERSION`, and the client holds the payload
> in React state only. A TTL-expired cache entry regenerates on the next request, so the screenshot
> was produced by an old *deploy* serving old *code*. T2 below is re-scoped accordingly.

---

## 2. Copy constitution — positive, non-judgmental, still falsifiable

This is the anchor for every rewrite below. "正能量" here does **not** mean praise inflation; it
means the reader finishes the paragraph without being graded. Ten rules, each enforceable.

| # | Rule | Bad | Good |
|---|---|---|---|
| R1 | Describe **how it works**, never **how good it is** | 开放性最费劲 | 开放性这一项，你先看值不值得动 |
| R2 | A low end is a **conditional switch**, not a gap | 你不打鸡血 | 你不靠热闹推进，靠的是话说得准 |
| R3 | Rankings must be labeled as **within you** | 最省力 / 最费劲 | 六项里，这两项你最常动用 |
| R4 | Negation may target the **label or the misreading**, never the reader | 你不太会…… | 「人脉蛛」的重点不在认识多少人 |
| R5 | Banned words: 最费劲、短板、不足、欠缺、差、弱、缺陷、比不上 | — | — |
| R6 | Cost must be paired with **what it buys** | 这套方式的代价是…… | 你先把自己交出去，别人才敢放松 |
| R7 | No empty praise; **specific beats adjective** | 你共情力很强 | 你会记得谁上次说过想认识谁 |
| R8 | Advice must **point back to a concrete behaviour** already described, or be deleted | 热起来之后补一句…… | 介绍完先去倒杯水，让那两个人自己接下去 |
| R9 | Never tell the reader what to value; only explain his mechanism | 你应该多表达 | 你表达的那一下通常很短，但够用 |
| R10 | One beat, one job. If a sentence needs "and also", it is a second beat | — | — |

R5's word list and R3's phrasing become code constants (see §4.5), not prompt-only wishes.

**Design consequence:** once R1–R3 hold, the concept "最费劲" disappears from the product. There is
no weak word left to mis-color. The purple problem is solved at the copy layer, and the emphasis
layer only has to stop guessing (§4).

---

## 3. Improvement items

Grouped by layer. Every item is independently valuable; unless noted, items do not depend on each
other. "Gate" is how it is proven, not how it is estimated.

### L1 — Truth (facts that are currently wrong)

| ID | Item | Current | Target | Gate |
|---|---|---|---|---|
| T1 | Archetype name interpolation | 9/12 definitions hardcode a V1 name | `definition` starts from `ARCHETYPE_BY_ID[id].nameCn`; no literal archetype name in copy modules | contract test: every `ARCHETYPE_READINGS` entry's `「…」` equals canonical `nameCn` |
| T2 | Reading version stamping | A payload written by an older deploy is indistinguishable from a current one | Payload carries `readingVersion`; client only renders the structured beats when the version and shape both match, else falls back to prose; old phrasing is unreachable once copy is rewritten | server test: fallback includes `readingVersion`; client test: mismatched/7-beat payload falls back |
| T3 | Fallback and prompt share one bar | Fallback uses phrasings the prompt bans | Extract `READING_LINT_RULES`; both paths run the same lint before returning | `npm run lint:reading-copy` fails on `同一个走向` / `按场合调度` / `我刚才是慢的` |
| T4 | Gloss uses its own band | A 63 gets the mid gloss | `topBehaviour` / `quietBehaviour` chosen by each trait's own band; `allHigh/allLow` only opens the beat | unit test: 63 > 68? no → high-gloss; snapshot asserts no 最省力+中段组合 |
| T5 | Relative rank is stated as relative | `最省力` reads as absolute | `六项里相对` + no absolute degree words | copy lint bans 最/极/非常/超级 outside fixed phrases |
| T6 | One vocabulary for six dimensions | 3 name sets across 3 surfaces | Single source: `亲和力 / 开放性 / 责任心 / 情绪稳定 / 外向性 / 积极情绪` | shared constant consumed by grid + server; snapshot compares |

### L2 — Structure (what the eight beats are)

| ID | Item | Current | Target |
|---|---|---|---|
| S1 | Beat count | 8 beats, one of them tautological | 6 beats: 名字 / 场景 / 原因 / 误会 / 条件 / 试试. Drop the "ordering matches archetype" beat entirely |
| S2 | Beat label | Numbered 01–07, no denominator | Each beat carries a 2–4 char micro-label (名字·场景·原因·误会·条件·试试). Label replaces the bare number |
| S3 | Length ceiling | Beat 06 runs 100+ chars doing 3 jobs | ≤ 3 sentences, ≤ 60 chars per beat; the six-trait lens is split or trimmed to one distinguishing line |
| S4 | Six-trait coverage | All six enumerated, three of them just named | Only traits with a distinguishing role are named; the rest collapse to one clause ("其余几项看场合") |
| S5 | First screen | All 7 beats dumped in one scroll | First 3 beats visible, remaining 3 behind 「再看三条」 |
| S6 | Advice beat | Generic, state-keyed, disconnects from the reading | Template must reference a behaviour named in beats 02–04; if no anchor exists, omit the beat |

### L3 — Emphasis (how the eye is led)

| ID | Item | Current | Target |
|---|---|---|---|
| E1 | Polarity | One `--band` token for both valences | `--band-strong` (accent) only for the beat's conclusion; `--band-weak` = ink + hairline underline, never accent |
| E2 | Source of emphasis | Client regex over prose | Server emits `spans[]` with `tone` + `polarity`; client renders, never guesses. Regex retained only for legacy payloads |
| E3 | Density | 5 highlighted runs in one paragraph | Max 1 emphasis per beat, max 3 per screen |
| E4 | What may be emphasized | Any word matching the list | Only the beat's conclusion clause (last clause of the beat) |
| E5 | Name affordance | Underline on a non-tappable word = fake link | Either tappable (opens archetype intro) or plain quotes with no underline |
| E6 | Fallback behavior | Unknown phrasing → zero emphasis, silently | Unknown phrasing → plain text; intentional, documented, and counted in telemetry so copy drift is visible |

### L4 — Voice (how it reads)

| ID | Item | Target |
|---|---|---|
| V1 | Remove manual-speak: 按场合调度 / 这套方式 / 关系条件 / 在人群里，你趋向于先 | Rewritten as behaviour sentences |
| V2 | Every beat contains one photographable object (cup, phone, empty chair, the two minutes of waiting) | Enforced by prompt + lint (object-noun presence check) |
| V3 | Sentence rhythm: at least one ≤ 8-char sentence per beat | lint: max sentence length + presence of a short sentence |
| V4 | No exclamation marks, no 但是/不过/然而 negation (already in prompt) | lint both paths |
| V5 | Assert, don't hedge: no 你可能/也许 as an opener | lint |

### L5 — Gates (how regression is prevented)

| ID | Item | Target |
|---|---|---|
| G1 | `scripts/check/check-reading-copy.mjs` in the guardrails chain | Banned words, polarity, beat length, canonical-name consistency, absolute-degree words |
| G2 | Golden snapshots: 12 archetypes × {single, blend, low-confidence} | `__snapshots__/readingBeats/*.snap`, regenerated deliberately |
| G3 | Rendered-state gallery for all 12 archetypes | One screenshot per archetype, plus max-length and empty-emphasis variants |
| G4 | Judgment-word scan | Second list (judge lexicon) separate from R5, catches new phrasings |
| G5 | Prompt ↔ fallback parity test | Same input through both paths must both pass G1 and produce the same beat count/labels |
| G6 | Readability report | Sentence-length distribution, emphasis density, duplicated-sentence detection, printed per PR |

---

## 4. Target spec

### 4.1 Beat table (replaces the 8-beat prompt)

| Beat | Label | Job | Length |
|---|---|---|---|
| 01 | 名字 | What the label means, before the animal image. Falsifiable, not a restatement | ≤ 50 |
| 02 | 场景 | What others perceive first, as one photographable scene | ≤ 55 |
| 03 | 原因 | Where attention goes / what decides whether to invest | ≤ 60 |
| 04 | 误会 | The misreading others make, then what is actually happening | ≤ 55 |
| 05 | 条件 | What makes it sustainable — no advice, no next step | ≤ 55 |
| 06 | 试试 | One action that points back to 02–04 | ≤ 45 |

Beat 04 is where "not judging" is load-bearing: the misreading belongs to *others*, and the
correction restores the reader. That is why this beat can carry a cost without grading anyone.

### 4.2 Worked example — 人脉蛛 (A52 O46 C53 E53 X59 P63)

> **名字**　「人脉蛛」的重点不是认识很多人，而是让本来不认识的两个人真的接上。
> **场景**　一桌人坐下，你先看谁和谁能聊到一块，然后把话头递过去，自己往后退半步。
> **原因**　你判断这条线值不值得牵，看的是这两个人之间有没有那件共同的事，不是他们各自多好玩。
> **误会**　别人以为你只是在张罗场面。你记得的其实是，谁上次说过想认识谁。
> **条件**　让你愿意一直牵下去的，是他们后来自己聊起来了，不用你在中间传话。
> **试试**　介绍完先去倒杯水，把接下来的两句留给他们。

Check against the constitution: no degree words (R5), no trait is called deficient (R2), the only
ranking-free statement is the definition (R3), the cost in 04 lands on the misreader (R4), and 06
points at 02 (R8).

### 4.3 Emphasis contract (additive to the payload)

```ts
type ReadingTone = 'plain' | 'conclusion' | 'name';
type ReadingPolarity = 'affirming' | 'neutral' | 'caution';

interface ReadingSpan { start: number; end: number; tone: ReadingTone; polarity: ReadingPolarity }
interface ReadingBeat { id: 'name'|'scene'|'reason'|'misread'|'condition'|'practice'; label: string; text: string; spans: ReadingSpan[] }

interface XiaoyueAnalysisPayload {
  // ...existing fields unchanged
  readingBeats?: ReadingBeat[];   // optional: legacy payloads keep using `analysis`
  readingVersion?: number;
}
```

Rules the client enforces (not the server):

- `polarity === 'caution'` never receives accent colour.
- At most one `tone: 'conclusion'` span per beat; if the server sends more, render the first only.
- `tone: 'name'` renders with no underline unless the beat is tappable.

### 4.4 Client rendering

`renderReadingBeat` switches from "tokenize the prose" to "render the spans, or fall back to the
legacy tokenizer". The legacy tokenizer keeps working for payloads generated before this pass
(old deploys, in-flight caches) but gains polarity: `最费劲`-family maps to `caution`, so those
readings stop being mis-colored immediately, before any new generation is served.

### 4.5 Constants

- `READING_BANNED_WORDS` — R5 list.
- `READING_JUDGE_WORDS` — G4 lexicon (你没那么…／你不太…／缺乏／偏…).
- `TRAIT_LABELS_CANONICAL` — six canonical names, single source.
- `READING_BEAT_ORDER` — `['name','scene','reason','misread','condition','practice']`.

---

## 5. Dependency order

Not an effort estimate — a build order, because later items assert against earlier ones.

1. **Truth first** (T1, T4, T6, G1). These are bugs: wrong names, contradictory gloss, three
   vocabularies. They can ship without touching layout.
2. **Emphasis polarity** (E1, E2-lite, E6). Ships with (1) and immediately fixes the screenshot's
   purple even for stored readings.
3. **Structure** (S1–S6, E3–E5). New beat contract + labels + fold.
4. **Voice** (V1–V5) + prompt v2 + fallback rewrite. Both paths must satisfy G1/G5 before merge.
5. **Version stamp + galleries** (T2) + G2/G3. The stamp makes a stale payload identifiable on the
   client, so the fallback path is a deliberate decision rather than an accident.
6. **G4/G6** monitoring last, so they measure the finished state rather than a moving target.

---

## 6. Acceptance

- No beat contains a banned word, a degree word, or a trait named as deficient (G1).
- Every archetype's beat 01 opens with the canonical card name (T1 contract test).
- A 63-scored top trait never receives a mid-band gloss (T4 test).
- On the screenshot's exact profile, the purple lands on zero weak statements; `最费劲` does not
  exist in the output at all.
- Golden snapshots for 12 archetypes + blends are reviewed by a human once (G2), then locked.
- Twelve rendered states captured (G3), including the longest beat and a zero-emphasis payload.

---

## 7. Out of scope

- The six trait scores, thresholds (`TRAIT_ALL_HIGH = 68`, `TRAIT_ALL_LOW = 45`) and any scoring
  change. This pass changes wording, structure and rendering only.
- The archetype card, poster, share card and 最强项 dot. `topTraitKeys` behaviour is unchanged.
- Population norms. Without norm data, no copy may imply a population percentile.

## 8. Open questions

1. Should `--band-weak` keep an underline at all, or is a weight change enough? (Underline currently
   reads as a link — see E5.)
2. Do we ship the fold (S5) for everyone, or only when the payload has ≥ 6 beats?
3. Beat labels in Chinese are new visible copy — do they need a brand-copy review before merge?

---

## 9. Implementation record (2026-12-01)

Shipped in one pass (user: 「直接全都做了吧」). Where the build diverged from §3, the reason is
recorded here rather than silently dropped.

**Landed**

- **Contract** — `packages/shared/src/personality/readingBeats.ts` is the single source for beat
  order, labels, slot polarity, span building, canonical trait names, and `lintReadingCopy()`. Server,
  client and the guardrail script all import it (the guardrail script re-derives the word lists from
  the module source, because `scripts/check/*.mjs` cannot import TypeScript).
- **Truth** — `buildTraitReading` picks each gloss from that trait's **own** band (≥68 high / ≤45 low /
  else mid), so a 63 no longer receives the mid gloss. `最省力 / 最费劲` are gone from all output;
  ranking is stated as `六项里，X 和 Y 最明显`.
- **Vocabulary** — three alternate name sets collapsed to `亲和力 / 开放性 / 责任心 / 稳定感 / 外向度 /
  快乐值`, matching the grid the reader already sees. `情绪稳定性`, `外向性`, `正能量性` no longer
  appear in any reading string.
- **Names** — verified on disk: `ARCHETYPE_READINGS` now uses the canonical names in all 12 entries
  (the T1 defect was already fixed in the tree before this pass).
- **Emphasis** — the client no longer infers emphasis from vocabulary. Server sends
  `reading.beats[].spans[]`; `caution` beats (the 误会 slot, always) are structurally unable to carry
  an accent. The legacy tokenizer still runs for pre-pass payloads and maps deficit words to a muted
  `caution` tone instead of the brand accent.
- **Structure** — micro-labels replace bare numerals (core + exit beats only; shape and order render no
  label, 2026-12-11); the practice beat is per-archetype (anchored to that archetype's mechanism)
  instead of state-keyed; the tautological `同一个走向` line was replaced by a timing statement
  (`别人先看见的是 X；Y 要等<条件>，才看得见`) that no longer re-explains the archetype name, and the
  middle three dimensions are no longer named without being described.
- **Gates** — `scripts/check/check-reading-copy.mjs` in `npm run guardrails` lints every curated
  reading string (12 archetypes × 7 fields, plus state practice copy) with the shared rules, asserts
  every definition opens with the canonical card name, fails on a reused sentence across archetypes,
  and prints a readability line (chars per archetype, fields over the 60-char ceiling);
  `readingBeats.test.ts` locks span polarity and the linter's teeth;
  `apps/server/src/__tests__/readingBeatsGolden.test.ts` snapshots all 12 curated readings, so any
  copy change shows up as a diff someone has to approve. When the live model payload does not match the
  beat contract, `parseAnalysisResponse` logs `reading payload does not match the beat contract` with
  the observed and expected beat counts, so copy drift is countable instead of invisible.

**Deviations**

- **S1 (6 beats) → 8 beats.** Merging `shape` and `order` into `reason` produced the longest beat on
  the card (~140 chars doing four jobs) and deleted the only sentence that explained the six-dimension
  grid above it. They stay separate: `shape` (what the six axes look like side by side) and `order`
  (which one comes before which).
- **S5 (fold after 3 beats) → rejected.** Measured: the whole reading is a few hundred characters and
  the sheet already scrolls; a 「再看三条」 control hid content behind a tap without saving space.
  Rationale lives in a comment at the render site so it is not re-litigated.
- **E1 (`--band-strong` / `--band-weak`) → `--conclusion` / `--caution`.** The tones describe what the
  span *is*, not how loud it is; "strong/weak" invited exactly the valence blur that caused the bug.
- **T2 re-scoped** — see the correction in §1.
