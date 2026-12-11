# Personality Engine Status — Agent Context

> Extracted from AGENTS.md §6. Load when modifying archetypes, assessment questions, matcher logic, or trait scoring. Skill: `personality-system`.

**Personality:** 12 archetypes, V4 adaptive assessment. `packages/shared/src/personality/` owns the engine.

## Profile resolver (2026-09-10)

`assessmentProfile.ts` is the single source of truth for config selection. Three exported functions:

| Function | Role |
|----------|------|
| `resolveAssessmentProfileId(env?)` | Maps `ENABLE_MATCHER_V2` → `"standard"` \| `"extended"` |
| `resolveAssessmentConfig(env?, overrides?)` | Returns the full `AssessmentConfig` for the resolved profile |
| `assessmentConfigForProfile(id)` | Direct lookup by profile ID (no env) |

**Legacy-naming trap:** `ENABLE_MATCHER_V2` does **not** toggle the matcher algorithm. MatcherV2 is always active. The env var selects the **session profile** — see `.github/skills/personality-system/references/engine-details.md` §Config variants.

## V4 measurement program (completed 2026-09-10)

12-item scientific upgrade program. Full plan: `docs/plans/2026-09-09-personality-engine-v4-upgrade-plan.md`.

| Item | Verdict | Flag state |
|------|---------|-----------|
| 11 E/P bank strengthening | M14 PASS (E r 0.612→0.763, P r 0.665→0.730) | live (bank content) |
| 12 confidence calibration | M15 PASS (raw 0.90 → true P 0.34, PAVA isotonic) | dark (`confidenceCalibration.ts`) |
| 6 recovery harness | Delivered; gate-wired | N/A |
| 7 adversarial suite | Delivered; quantified blind spots | N/A |
| 2 consistency pairs + neutral detector | ACs PASS (HC-extreme 100%→0%) | dark (`enableConsistencyFolding`) |
| 4 meta-consistency | M7 structural ceiling (self-inflation undetectable internally) | dark (`enableMetaConsistency`) |
| 3 trait shrinkage | Safe; honestly narrowed, K=75 | dark (`enableTraitShrinkage`) |
| 9 Monte Carlo groups | Baseline locked; M11 reformulated (calibration-anchored) | N/A |
| 5 composition gates | M9/M10 PASS (100% pass, +1.51pp) | dark (`compositionGatesEnabled`) |
| 8 boundary sweep | Baseline locked; M8 RED 3/24 cells | N/A |
| 10 derived chemistry | M12 FAIL (ρ=0.57, ceiling 0.69) | dark (`derivedChemistry.ts`) |
| 1 ipsative items | M4 FAIL ×2 (true no-op) | dark, mothballed |
| P3 CI gate | PASS 9 / KNOWN-FAIL 3 / REGRESSION 0 | `npm run gate:assessment` |

**Production profile:** `DEFAULT_ASSESSMENT_CONFIG` (10–16q, tiered off). `V2_ASSESSMENT_CONFIG` (12–20q, tiered on) is older, longer, and unvalidated — do not enable without A/B.

**Confidence calibration artifact:** `confidenceCalibrationArtifact.ts`, versioned `v1-20260909`. PAVA isotonic fit mapping raw confidence → true P(correct). Stored in `packages/shared/src/personality/`.

## Remote-validation harness (2026-09-11)

External validation is the gate that simulation cannot satisfy (simulated respondents come from the same model under test). Engineering counterpart: `scripts/simulate/analyze-remote-validation.ts` + `scripts/simulate/lib/remote-validation/`. Computes the four `scientific-foundation.md` pre-launch measurements: convergent validity (ACOEXP↔IPIP Big Five, r≥0.6 LOCKED), 4-week test-retest, vibe-composition→同频 regression, narrative A/B. Mapping + panel data contract + thresholds: `docs/strategy/remote-validation-harness.md`. Self-test: `npm run simulate:remote-validation:fixture` (9/9 planted-structure recovery checks). **It does not recruit participants** — the 300–500-person panel is an ops task. No flag may be enabled on simulation evidence alone.

## Baseline metrics (pre-V4, 2026-06-02)

- 12 centroids: **100% exact match**
- 33 boundaries: **66.7%** (30/45). Anchor option conflation bottleneck.
- **`applyMeasurementDriftCorrections`** in `adaptiveEngine.ts`: post-hoc promotion for rooster→corgi and koala→dolphin drift patterns.
- **`classifyFoxVsOctopus`** activated in matcherV2.ts confusion classifier.
- **Persona audit:** 13/33 boundary personas had wrong `expectedArchetype` — fixed.
- **Calibration Qs (Q51-Q54):** 4 pure single-trait questions, `enableCalibrationQuestions` flag. Needs shadow-mode data before production.
- **Results page:** Non-decisive matches show "隐约有[secondary]的影子" blend indicator.

## Question-bank debias + centroid recalibration (P5b/P5c, 2026-09-14)

**P5b debias landed (commit d5ab60f95):** every servable question×trait re-keyed zero-sum; uniform-random per-trait drift ≤0.7 (was +15), locked by `scripts/simulate/gate-random-drift.ts` in `npm run simulate:gate`. **Measurement scale semantics changed: measured trait vectors are now 50-centered** (random/neutral responding measures ≈50 on every trait), and the reachable measurement range is compressed (static per-trait ceilings ≈80–84 from mean max-option loadings).

**P5c full-scale recalibration landed (2026-09-14):** after a first attempt stopped at the radical-move guard (14/72 centroid coordinates needed >15pt moves), the scope was expanded to the whole matcher gate layer. The 12 registry centroids (`archetypeRegistry.ts`), all `matcherV2Gates.ts` signature thresholds/confusion-pair gates, and the `matcherV2.ts` confusion-classifier/veto user-trait thresholds were re-derived from the measured per-archetype distributions of the debiased pipeline (estimator: per-trait mean of K=80 idealized members per archetype, latent ~ N(old centroid, σ=10) truncated [5,95], clean end-to-end sessions; instrument `scripts/simulate/recalibrate-centroids.ts` + `evaluate-matcher-trial.ts`; evidence `scripts/simulate/data/centroid-recalibration-latest.json`). Gate topology, multiplier values, and classifier decision flow are UNCHANGED — only calibration constants moved. Each rule carries an old→new evidence comment. Verified on final state: centroid isolation 100% (12/12), drift gate green (bias-favorites spider 12.0%/koala 11.7%/dolphin 3.0% ≤ caps; the recalibration also collapsed the octopus center-basin — max random-arm share now hamster 19.3% ≤35%), adversarial suite 7/7 locked assertions, test-retest assignment consistency 100%, boundary end-to-end exact 42.2% (pre-debias 53.3% on a different persona draw; post-debias-pre-recalibration 35.6%; boundary personas are knife-edge by design — further fidelity recovery is external-validation work, not simulation work). `traitCorrection.ts` POPULATION_BASELINE re-fit to the debiased scale (capping still disabled). Latent per-trait recovery r stays 0.7–0.87 @16q clean — the information is intact; measurement range is compressed (ceilings ≈80–84/trait).

## 气场精读 reading contract (2026-12-01)

The results detail sheet ("气场揭晓 → 气场精读") is now generated against a single typed contract instead of a client-side keyword highlighter. Canonical references: `docs/design/2026-12-01-personality-reading-truth-pass.md` (problem, constitution R1–R10, implementation record) and `packages/shared/src/personality/readingBeats.ts` (the code).

- **Beats.** `READING_BEAT_ORDER` = `name / scene / reason / misread / condition / shape / order / practice`. Core and exit beats carry a 2-character micro-label (`名字 场景 原因 误会 条件 试试`) that replaces the bare `01/02/03` numerals; `shape` and `order` keep their label values in the data contract but render **no label** (2026-12-11 — `六维` / `顺序` read as headings for a chart, not for a person). `shape` (what the six axes look like side by side) and `order` (which one comes before which) are deliberately separate: merging them produced the longest beat on the card and deleted the only sentence that explained the grid above it.
- **Polarity is a property of the slot, not of the sentence.** `READING_BEAT_POLARITY` marks only `misread` as `caution`. A `caution` beat cannot carry an accent even if someone passes `emphasis` — this is the structural fix for 最费劲 rendering in brand purple, and it is locked by `packages/shared/src/personality/__tests__/readingBeats.test.ts`.
- **Emphasis is authored, never inferred.** The server emits `reading.beats[].spans[]` with `tone: plain | name | conclusion`. Only real speech (`“…”`) can be a `conclusion`, and only on an affirming beat. The archetype name is decorated, never underlined (it is not tappable).
- **Vocabulary.** `READING_TRAIT_LABELS` = 亲和力 / 开放性 / 责任心 / 稳定感 / 外向度 / 快乐值, matching the six-dimension grid. `情绪稳定性`, `外向性`, `正能量性` must not reappear in reading copy.
- **Gloss selection.** `buildTraitReading` reads each trait's **own** band (≥68 high, ≤45 low, else mid). The old code selected the gloss from profile-level `allHigh/allLow`, which is how a 63-scored top trait received a lukewarm mid gloss while being called `最省力`.
- **No deficit vocabulary.** `lintReadingCopy()` rejects the R5 word list, template residue (`这套方式` / `按场合调度` / `同一个走向` …), second-person judgement (`你太懒`, `你总是`; `你太会…` is praise and allowed) and exclamation marks. The server runs it before returning a fallback reading (warn-only); `scripts/check/check-reading-copy.mjs` runs the same rules over the curated tables in `npm run guardrails` (fail-closed, and it also asserts every `ARCHETYPE_READINGS` definition opens with the canonical card name).
- **Version stamp.** The payload carries `readingVersion` (`reading-v4`) plus structured `reading.beats`. There is no stored reading table — results live in a 1 h in-memory cache keyed by prompt versions — so the client's guard is shape-based: it renders structured beats only when the beat count and key order match `READING_BEAT_ORDER`, else falls back to the legacy prose tokenizer (which now maps deficit words to a muted `caution` tone).

## Dark flags (all default false in `types.ts`)

| Flag | Controls |
|------|----------|
| `enableIpsativeItems` | Ipsative item type (Item 1 — mothballed, no-op) |
| `enableConsistencyFolding` | Consistency pair detection + neutral detector (Item 2) |
| `enableTraitShrinkage` | Confidence-weighted trait shrinkage toward population mean (Item 3) |
| `enableMetaConsistency` | Self-image inflation detection (Item 4 — structural ceiling) |
| `compositionGatesEnabled` | Minimum-E, mean-A, spark, X-var gates on matched groups (Item 5) |
