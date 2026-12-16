# Ten-day practice retro + docs sync — 2026-12-05 → 2026-12-15

> Scope: 19 commits on `main` (`d2bed79de` … `62d99d649`). Purpose: align docs with the code, and turn this window's mistakes into rules that survive the session that made them.
> Read this before starting ended-event, copy, reading-surface, or docs work. The durable subset also lives in `AGENTS.md` §12.

---

## 1. What shipped

| Area | Commits | Canonical doc |
|---|---|---|
| Admin console — dual signup granularity + single metric source | `d2bed79de`, `391a7b778` | `DEVELOPER_QUICK_REFERENCE.md` §Console Truth Contract; `docs/design/admin-console-redesign-20261022.md` |
| Ended event detail — its own three layers | `fdb36d310` | `docs/agent-context/mini-program-events.md` §Ended night (added by this pass) |
| Recap — snapshot at the tombstone seam + its page | `005f692c3`, `cce9f6c49` | `docs/design/2026-12-07-event-recap-snapshot-spec.md` (server); `docs/agent-context/mini-program-events.md` (client, added by this pass) |
| Ended table book — `TablemateRosterCard` + terminal `pool-group-detail` | `91d2c8ce1` | `docs/agent-context/mini-program-events.md` §Ended night (added by this pass) |
| Event-detail support row + screenshot harness | `736bf97c7` | none needed (layout fix); harness noted in `docs/agent-context/mini-program-events.md` |
| Profile — one 印章 card, pixel avatar deleted | `315fea247` | `docs/agent-context/mini-program-profile.md` |
| Global copy compression + 135-question feedback rewrite | `f7c488883` | `docs/design/2026-12-02-copy-charter.md`, `docs/design/2026-12-03-copy-compression-decision.md`, `docs/copy/brand-copy-strategy.md` |
| Reading surface — verdict, three beat groups, de-AI audit | `2d6d650f7`, `1c3d078cb` | `docs/design/2026-12-09-reading-copy-decision.md`, `docs/copy/de-ai-copy-audit.md` |
| Reading — tail line server-owned, model copy through the rhetoric gate | `5cef5cb6c` | `docs/design/2026-12-01-personality-reading-voice.md`, `AGENTS.md` reading contract |
| 12 archetype portraits + craft prompt v10 | `c3111d62b` | `.github/skills/archetype-portrait-authoring/SKILL.md` + 3 references |
| Test entry — one promise per screen; stems lose their full stops; 10 missing glyphs | `ed16514cf`, `c9b419b79`, `3ade7348c` | `docs/agent-context/onboarding.md`, `docs/agent-context/landing-page.md`, `docs/design/2026-12-02-copy-charter.md` |
| Reading — score block scrolls with the body, portraits become a page row | `e330c811a`, `65963a2c3` | `docs/design/2026-12-01-personality-reading-voice.md` |
| Admin users segmentation contract test | `62d99d649` | `docs/design/admin-users-segmentation-20261208.md` |

Doc coverage was verified commit by commit, against **every `*.md` in the repo**, not just `docs/`:

- **Carried its own doc:** `d2bed79de`, `391a7b778`, `005f692c3`, `315fea247`, `f7c488883`, `2d6d650f7`, `5cef5cb6c`, `c3111d62b`, `ed16514cf`, `c9b419b79`, `3ade7348c`, `65963a2c3`.
- **`fdb36d310`** touched only the copy-compression 4×5 baseline, not a domain doc — the ended page's three-layer anatomy was undocumented until this pass.
- **Zero docs (real gaps):** `91d2c8ce1` (1,529 insertions across 16 files — the largest commit of the window, and `TablemateRosterCard` appeared in no document at all), `cce9f6c49` (the recap page), `736bf97c7` (layout fix; acceptable, but the screenshot-harness change went unreported).

**A correction worth recording.** The first pass of this audit flagged `391a7b778` as undocumented because the grep was scoped to `docs/`. It was documented — in `DEVELOPER_QUICK_REFERENCE.md`, at the repo root, which is where the console truth contract lives. The audit was wrong in the same way the code was wrong in §3/M1: it trusted a convenient search scope instead of the place the fact actually lives. This pass therefore re-checked every commit against `git show --name-only | grep '\.md$'`.

**A second correction, on the same error.** The same pass then reported "10 unindexed docs" in `docs/README.md`. Measured properly, 323 of 409 docs are not linked from the index — because the index is **curated on purpose**: `archive/`, `proposals/`, `reports/`, `deliverables/`, `handoffs/`, `hiring/` and most `lovart-brief-*` files are deliberately excluded, and re-indexing them would restore the noise the index exists to remove. The real drift was narrower and worse: the **copy system** — now a first-class governance area cited from root `AGENTS.md` — had no index surface at all, `2026-12-07-event-recap-snapshot-spec.md` was unreachable from it, and one row advertised a version that no longer existed. Those are what this pass registered. "Not linked from the index" is not a defect; "a worker following `AGENTS.md` cannot reach the canonical doc" is.

**The pattern in all five, and it is one pattern.** Five judgements in this window failed the same way: the *population* was assumed instead of measured. `docs/` was assumed to be where docs live; 10 was assumed to be the count of unindexed files; `headlineHint` and the share analytics were judged by name; `verdictLine` was assumed to arrive because its derivation existed. Every one was cheap to measure and none was measured. The single rule covering all of them: **state the population before you count** — name the set, show how you enumerated it, then report the number. Two commands did the work when finally run: `git show --name-only <sha> | grep '\.md$'`, and a link-resolution pass over `docs/README.md` cross-checked against every `docs/…` path cited in `AGENTS.md`.

---

## 2. What we did well — keep doing it

1. **Questioned the requirement before building it.** The 2026-12-09 reading-copy audit produced four candidate clusters and concluded none deserved a project. `shareVariants` existed as two parallel sets (36 registry entries + 3 service fields) consumed by nobody; it was deleted instead of specced. Estimated saving: ~3.5 person-days of PRD for copy that never renders. The right first question was "does this need to exist", not "how should it read".

2. **Judged dead fields by their render point, then wrote the correction down.** Two conclusions in the same audit were wrong (`headlineHint` was rendering at `FinalStage.tsx:713`; the results page did have 10 share-analytics events) — both because the field was judged from its name. The decision doc keeps the error, the correction, and the new standard: 「判断一个字段「有没有人读」必须 grep 到 UI 渲染点，不能凭接口名推断」.

3. **Turned review comments into ratchets.** `check-reading-copy.mjs` went from 3 tables to 5, plus a correction-shape quota of 1, a condition-opener quota of 4, a cross-archetype repeated-dialogue check, and a dual misread quota. The point was not to remember the rules but to make the next violation fail a command.

4. **Refused to batch-rewrite 12 distinct lines into one template.** All 12 practice lines share the surface 「开口说一句」, and the temptation was to rewrite all 12. The audit noticed that the underlying actions genuinely differ (表达偏好 / 接受夸奖 / 推迟判断 / 说完半句 / 留下联系方式 / 具体化 / 确认听众 / 确认需求 / 承认不确定 / 降低标准 / 说出想要) and that unifying them would be 「为了不像模板，统一改成不像模板的另一种模板」. Deferred to the copy owner instead of executing.

5. **Removed a feature that failed its own premise, and said why.** The denial channel (「这三段不太像我」) shipped 2026-12-09 and was removed 2026-12-11: it asked for an evaluation while the reader was still reading, its receipt read like a system message, and the receipt lived only in the page instance — on re-entry the text returned to full ink, so 「先不算」 remembered nothing. Persistence (`user_persona_vetoes`) was shelved rather than faked with page state.

6. **Moved the tone gate to the server, where it cannot be bypassed.** The reading tail line is resolved server-side, and every model-authored string (`headline` / `socialRole` / `bestScene` / `microAction` / `shareLine` / `whyThisFits` / `expressionTags`) passes `lintReportCopy()` per field with a per-field curated fallback. A non-8-beat payload falls back to curated copy (`beat_contract`); `meta.fallbackUsed` counts as a parse failure so craft retries actually run.

7. **Superseded docs in the same commit as the change.** `c3111d62b` shipped the portrait skill, its three references, and five doc updates together. `5cef5cb6c` updated `AGENTS.md` and the voice spec together. No doc described the previous geometry after the commit landed.

8. **Recorded a deliberate deviation from design review, with the reason.** The reviewer asked for the aside group's body at `$font-size-sm` (24rpx); it was rejected because `_variables.scss` defines `sm` as the chips/label size and 24rpx body text hurts readability — indent (88rpx) carried the hierarchy instead, body stayed 28rpx. A deviation that is argued in writing is a decision; a silent one is a regression.

9. **Kept absence honest on a new surface.** `GET /api/pool-groups/:groupId/recap` answers 200 `{ recap: null }` for most tables, and the page renders 「这场没有留下回顾」 plus the table itself. It never 404s (absence and "no such table" must stay distinguishable) and never invents a recap to avoid looking empty. The AIGC badge is fail-closed: `aigc.aiGenerated` must be true or no badge renders.

10. **Gated the terminal page by deletion, not dimming.** On a finished night the booking journey, the on-site guide and the eight FAQ items are not redundant — they are false (the venue is known, the table sat, nobody can cancel). The whole card is removed behind `isPoolEvent && !isTerminalEvent`, and the facts card disappears because the date moved into the hero kicker and the address into the hero footer. A spent instruction has no job.

11. **Turned CI red into a narrower gate, not a deleted one.** `1c3d078cb` fixed a red build where a new ratchet false-positived an old fixture: the fixture was corrected and two copy regressions were fixed; the gate stayed.

12. **Kept "still manual" honest.** The copy-compression decision doc carries a section titled 「仍待人工执行（未通过，不得写成已通过）」 listing the 4×5 DevTools matrix, the two-device pass, the 5-second recall test, and the 2-week outcome baseline. None of them has been claimed as passed.

---

## 3. What went wrong — and the rule that prevents a repeat

| # | Mistake (evidence) | Why it happened | Recurrence lock |
|---|---|---|---|
| M1 | Two factual errors in the reading-copy audit: `headlineHint` declared dead (it renders at `FinalStage.tsx:713`), share analytics declared missing (10 events exist in `useResultShareActions.ts`). | A field's name was treated as evidence of its consumers. | Grep the TSX render point before calling a field dead or missing. Canonical statement: `docs/copy/de-ai-copy-audit.md` §1.2; method note: `2026-12-09-reading-copy-decision.md` §8.6. |
| M2 | The docs audit itself made the same class of error: `391a7b778` was flagged undocumented because the grep was scoped to `docs/`, while the doc was `DEVELOPER_QUICK_REFERENCE.md` at the root. | Convenient search scope was mistaken for the set of places a fact can live. | Audit doc coverage with `git show --name-only <sha> \| grep '\.md$'` — the whole repo, never a directory. |
| M3 | `verdictLine` shipped as a dead field: computed in `deriveSocialSnapshot` (`xiaoyueAnalysisService.ts:614`), declared on the interface (`:78-79`), absent from `XiaoyueAnalysisResult` (`:45-63`) → 12 verdicts, including the most falsifiable line in the system, never rendered. | The response type was never read end-to-end; the derivation was. | When a field is "computed but not arriving", the **response interface** is the contract — grep it, not the derivation. Adding it exposed three client type sites; the third (`FinalStage` inline prop type) only failed on the third typecheck run. |
| M4 | A new gate landed red: `1c3d078cb` had to fix a false positive against an old fixture plus two real copy regressions. | The gate was written against the rule, not against the existing corpus. | Run `check-reading-copy` (and `--report` for length gates) against the current tree **before** pushing a new ratchet. A gate that has never seen the corpus is an untested gate. |
| M5 | The denial channel was added 2026-12-09 and removed 2026-12-11 — a two-day surface that never persisted. | The affordance was designed from the interaction, not from the fact that its acknowledgment had nowhere to live. | A reply that cannot survive a re-entry is not a reply. Persistence is part of the feature, or the feature is a receipt. |
| M6 | `91d2c8ce1` — 1,529 insertions, 16 files, a new shared component (`TablemateRosterCard`) — shipped with a zero-line docs diff. The component appears in no document. | The commit was about UI; the docs habit was scoped to "features with routes". | A new shared component is named in `docs/agent-context/*` in the same PR. If a component has a `composition.test.ts`, it has a paragraph. |
| M7 | `cce9f6c49` shipped the recap page with no doc, while the server half had a full spec (`2026-12-07-event-recap-snapshot-spec.md`). The client contract — `eventRecap` route, null-is-success, honest empty state, 3-moment cap, fail-closed AIGC — was undocumented. | The spec was written for the server decision and never extended when the client half landed. | A spec that documents one half of a two-surface feature is half a spec. When the second surface lands, extend the spec or link a client doc from it. |
| M8 | `docs/README.md` drift, first mis-measured: the audit reported "10 unindexed docs" when 323 of 409 are unlinked by design (the index is curated), and the real drift was narrower — the whole copy system (`brand-copy-strategy`, `2026-12-02-copy-charter`, `2026-12-03-copy-compression-decision`, `de-ai-copy-audit`, `2026-12-09-reading-copy-decision`) had no index surface despite being cited from root `AGENTS.md`, and the reading row still advertised **craft prompt v9** after v10 shipped in `c3111d62b`. | Counting was done without first defining the population, so a curated index was graded as if it owed a complete one. `check-doc-mapping.mjs` verifies mappings and the six canonical root docs but never reachability, so nothing failed. | The index owes **reachability for canonical docs**, not completeness. Measured this pass: 36 docs cited from root `AGENTS.md` / `apps/mini-program/AGENTS.md` / `DEVELOPER_QUICK_REFERENCE.md` were unreachable from `docs/README.md` — including the **entire `docs/agent-context/` tree**, the docs agents are instructed to load on demand. Added an `### Agent context` table (21 files), an `### Cited directly by AGENTS.md` block (14 docs), a copy-system section (6), design notes (3) and a QA section (1), fixed v9 → v10, and added the retro. Result: 139 index links, 0 broken, 0 AGENTS-cited doc unreachable. The rule is now a command, not a checklist item: `scripts/check/check-doc-reachability.mjs` (in the guardrails chain) fails when a doc cited from `AGENTS.md` / `apps/mini-program/AGENTS.md` / `DEVELOPER_QUICK_REFERENCE.md` is missing or unindexed, or when an index link does not resolve; `scripts/check/check-doc-reachability.test.mjs` proves all three failure modes on a throwaway tree. |
| M9 | Version numbers in prose rot silently: `v9` in the index vs `v10` in `AGENTS.md` and the code. | A version number is read as a label, not as a fact with an owner. | Version numbers are contract text — bump them in the same commit as the version, exactly like a source-lock assertion. |
| M10 | `736bf97c7` changed `scripts/screenshot/generators-event-detail.mjs` and the page layout, with no note anywhere. A harness change is a change to the team's ability to *see* regressions. | A fix commit was assumed to be self-describing. | Screenshot-harness and verification-tooling changes get one line in the owning agent-context doc, even when the UI change is trivial. |
| M11 | The reading surface accumulated four commits in five days (`2d6d650f7` → `5cef5cb6c` → `c3111d62b` → `e330c811a`) with **zero device renders**; §10.5 lists seven states still unverified, including a hero that clipped once on 2026-11-30. | Source measurement was treated as verification, because it is fast and it always succeeds. | A surface rewritten three or more times in one week needs one rendered frame before the next commit. Source measurement proves geometry, not legibility. |
| M12 | The 4×5 (20-state) DevTools matrix, the two-device pass and the 5-second recall test have been open since 2026-12-04 and remain open at 2026-12-15. | A checklist item with no owner is a wish. | A verification item that survives two retros either gets an owner and a date, or is deleted. Keeping it listed while nothing moves trains the team to ignore the list. |

---

## 4. Anti-patterns to refuse on sight

- Declaring a field dead, or missing, without grepping its render point.
- Declaring a change undocumented after grepping `docs/` instead of the repo.
- Shipping a 1,500-line shared component in a commit whose docs diff is empty.
- Adding a cross-session promise (a receipt, a 「先不算」) backed by page-instance memory.
- Writing a new gate without running it against the existing corpus.
- Expecting a docs index to be complete, or gating only doc *mappings* while a canonical doc becomes unreachable. Reachability is the requirement; completeness is not (`npm run doc-reachability:check`).
- Reporting a count before naming the population it counts ("10 unindexed docs", when 323 of 409 are unindexed by design).
- Treating a version number in prose as a label instead of a fact.
- Mining `.git/.orchestration` for a session record: `events.jsonl` last wrote on 2026-11-10, and `loop-state.json` still says `state: implementing` for a task last touched 2026-12-10 07:42 with temp QA artifacts in `proposedFiles`. The durable record is the decision doc.
- Batch-rewriting varied lines into one template to look less templated.
- Removing a trust surface by dimming it instead of deleting it.
- Turning `{ recap: null }` into a 404 because an empty page felt worse than a lie.

---

## 5. Open items carried forward

| Item | Since | Owner |
|---|---|---|
| 4×5 (20-state) DevTools screenshot matrix for the compressed screens | 2026-12-04 | **unowned** |
| One iOS + one Android device pass, 8 key states per screen | 2026-12-04 | **unowned** |
| Reading surface: seven-state device sign-off (v2 normal, legacy prose fallback, empty reading, `isHeroFallback`, long-verdict wrap, atypical hybrid, reduce-motion) | 2026-12-10 | **unowned** |
| Three-screen 5-second recall ≥ 4/5 | 2026-12-04 | **unowned** |
| 2-week post-launch outcome baseline (< 100 samples → `INSUFFICIENT_DATA`) | 2026-12-04 | **unowned** |
| `user_persona_vetoes` persistence — shelved until a real cross-session entry exists | 2026-12-11 | product |
| `check-copy-ai-tone.mjs` is report-first and **not** in the guardrails chain; L2 rhetorical posture is hard-gated only on the reading surface | 2026-12-09 | copy |
| Unrendered copy burn-down: `archetypeSkills.fullEffect`, `insights.counterIntuitive`, `insights.scenarioSimulation`, `ARCHETYPE_COMPATIBILITY_DESCRIPTIONS` | 2026-12-09 | copy |
| `copy-length-report-baseline.json` re-freeze is review-only — a PR that regenerates it silently kills the net-character ratchet | 2026-12-04 | engineering |
| `docs/README.md` reachability has no automated check — nothing fails when a doc cited from `AGENTS.md` is absent from the index (completeness is *not* the goal; the index is curated) | 2026-12-15 | docs |

Closed by this pass: the last row became a gate — `npm run doc-reachability:check`, wired into `npm run guardrails`, with fixture tests that prove it fails on an unindexed citation, a missing doc, and a broken index link.

---

## 6. How to use this document

- **Touching ended events, the table book, or the recap** → `docs/agent-context/mini-program-events.md` §Ended night, then the recap spec.
- **Touching the reading surface or the 12 portraits** → `docs/design/2026-12-01-personality-reading-voice.md`, `docs/design/2026-12-09-reading-copy-decision.md`, `.github/skills/archetype-portrait-authoring/SKILL.md`. Run `check-reading-copy` and the two voice-contract tests before editing any copy table.
- **Touching user-facing copy of any kind** → `docs/copy/brand-copy-strategy.md`, then `docs/design/2026-12-02-copy-charter.md`, then `docs/copy/de-ai-copy-audit.md`. The protected list is the veto.
- **Touching the admin console** → `DEVELOPER_QUICK_REFERENCE.md` §Console Truth Contract. Never aggregate a console number inside a page-specific route.
- **About to call a field dead** → M1 and M3. Grep the render point and the response interface.
- **About to call something undocumented** → M2. Grep `*.md` across the repo.
- **Closing a docs pass** → this file's §1 audit method: `git show --name-only <sha> | grep '\.md$'` for every commit in range, then fix the index, then update `AGENTS.md` §12 with only the rules that generalize.

**Standing cadence.** Write the next one when any of these is true: 10 days have passed since the last retro; a release boundary was crossed; or a surface has been rewritten three or more times. The procedure is fixed and short — (1) `git log --since=<N>d --format='%h|%ad|%s' --date=short`, (2) per commit `git show --name-only <sha> | grep '\.md$'`, (3) read the decision docs the window produced, not the commit messages alone, (4) write §1 coverage verdict, §2 keep-doing, §3 mistake → recurrence lock, §5 open items **with owners**, (5) fold only the generalizable rules into `AGENTS.md` §12, (6) fix the index so every doc the retro cites is reachable. Steps 1–3 are the value: the retro is written from the decision docs, because that is where the reasoning survived — not from `.git/.orchestration`, which stopped recording on 2026-11-10.

This is a dated record, not a living doc: add a new retro file rather than rewriting history here.
