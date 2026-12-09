# 我的 → 入场卡 review mode (2026-12-08)

Decision record reconciling the PM and UI/UX plans. Status: **implemented 2026-12-08** (review mode, guard suspension, funnel suppression, card action bar, 我的 rows, shared retest gate). §10 R1 was resolved by taking over the two files from the concurrent pass with surgical edits only; R3 measured zero new over-length literals; R5 fixed.

UI/UX sign-off (**2026-12-08, second pass**) returned CHANGES REQUIRED on one honesty defect and approved the IA unchanged (five rows, two action zones). B1 — the settled card still replayed the 悦仔的观察 reveal and showed its feedback ask while page-level tracking was gated, confirming a write that never happened — is **fixed** via `settled` / `allowFeedback` on `InsightRevealCard`. Four non-blocking findings were also applied: bar verb `编辑资料` (one verb per destination; the onboarding chapter action keeps `修改资料`), quiet-verb padding `20rpx → 24rpx` (8rpx rhythm), Duo card top margin, and the settings edit row now emits `profile_menu_tap` so the R6 comparison is measurable.

Verification: `profileReviewModeContract.test.ts` (7 — new), `profileReviewLayerContract` + `entryCardFaceContract` (37, **unmodified**), `pages/profile/index.test.tsx` (45 — 2 new card cases + extended AC-8 order), focused cross-file run **94/94**, mini-program typecheck, `npm run guardrails` (12/12, **0 new over-length strings** — no baseline bump needed), `build:weapp` + `verify:subpackage-styles`.

R2 visual gate **captured** (H5 build against the mock shell, 390×844 @2x): 我的 with archetype (five rows, full card in first viewport), 我的 without archetype (`完成氛围测试`, brand seal), 我的 at 320×640 (0px horizontal overflow), 入场卡 review mode with archetype (`编辑资料` 232px + `重新测一次` 108px, 96rpx height; 0 skeletons, 0 feedback asks) and without archetype (retest absent). The Duo-present state is verified numerically — 24rpx gap between the entries card and the Duo card — but the H5 mock drops the card after ~1s (mock feature re-resolution, no app-side timer), so its captured frame has unloaded hero art; a real-device Duo check remains.

---

## 1. User request

> 这边缺失了回看 personality test result 和编辑已有信息的功能，让 UIUX visual designer and PM agent plan about the smooth integration with some of the existing components (so we dont need to build everything from scratch) to achieve this

> 要确保最少步骤达到，譬如点进去就是入场卡（same as before), but we got CTA button for user to 编辑 or redo personality test etc

Two jobs: re-read identity, and correct a wrong fact. Minimum taps. Destination is the **existing 入场卡** (`profile-review`), with the verbs living on the card. No new page, no new components.

---

## 2. Root cause — corrected

Both destinations are fully built and working:

- Reading: `pages/onboarding/personality-test/results/index.tsx` (+ `FinalStage.tsx` 61KB)
- Editor: `pages/profile-linked/edit-profile/index.tsx` (44KB)

The entries were deleted by **`9af81a83e`** (2026-12-02, "cut the profile tab to four blocks") — not by `315fea247` (12-07). That commit:

- narrowed `handleOpenPersonalityType`'s source union from `'v17_card' | 'fallback_row'` to `'fallback_row'`
- removed the tap + aria from `profile-identity-copy-card`
- removed three `navigateTo(editProfile)` call sites

`315fea247` (12-07) then rebuilt the hero as a printed pass and deliberately made it read-only. It deleted the shell that *hosted* the tap — it did not remove the feature.

Survivor today: `profile/index.tsx:433-449` `handleOpenPersonalityType('fallback_row')`, wired only when `profileRedesignEnabled === false` (`:687-698`). `docs/agent-context/mini-program-profile.md:10` still describes the pre-12-02 card as "the basic-profile hub: single tap opens the personality report" — the doc and the code diverged here.

**Loss if unfixed:** 100% of post-onboarding users cannot reach their card, reading, or editor from the tab that owns them; edit sits 2 taps inside 设置与服务 and is undiscoverable.

---

## 3. Decision

**One new URL state on the existing page:** `profileReview?mode=review`. No new route, no extraction, no new page.

**Mode switch — router param requests, server state vetoes:**

```ts
isReviewMode = router.params.mode === 'review' && (!nextStep || nextStep === 'discover')
```

- `mode=` is the established idiom — `personality-test/index.tsx:127` already reads `mode=restart`.
- The param *requests* a presentation; `auth.nextStep` *disposes*.
- A user whose completion failed can never land in review mode with no way to finish.
- No client-only flag can fake completion.

**Rejected:**

| Option | Why not |
|---|---|
| New `pages/profile-linked/entry-card` route | Duplicates 1,299 lines or extracts ~900; same subpackage, so no size win |
| Infer mode from `nextStep` alone | A failed-completion user would be trapped in review mode |
| Make the hero pass tappable | Reopens the 12-07 read-only decision and its Q1 lock (`profile/index.test.tsx:265-277`); 44pt over 34rpx text eats the name/meta rows; no visible affordance |

---

## 4. IA after the change

### 我的 (`pages/profile/index.tsx`)

```
TabPageNav 我的                                      [bell]
PASS  — untouched, NOT tappable
票夹  12 局可用 · ¥20 立减 · 5 天后过期      [ 选一场 ]
ENTRIES (one card, one hairline, 88rpx rows)
  我的入场卡                                        ›   1 tap
  回看氛围报告                                      ›   1 tap
  编辑资料                                          ›   1 tap
  我的故事                                          ›
    第 2 章 · 深夜食堂局
  设置与服务                                        ›
[Duo 同桌卡 — conditional, owns the only filled CTA]
```

Order: **card → reading → edit → history → settings** (explain me → remember me → correct me → configure me). The card row waits for a finished profile (`nextStep` absent or `discover`), the same condition the card uses to honour `?mode=review`; otherwise a mid-onboarding tap would promise a review and be replaced to the owed step.

### 入场卡 · review mode

```
nav title 入场卡
settled poster (no AnalyzingAnimation, no stagger)
chapters: identity / 小档案 / 想找 / 兴趣热量 / 悦仔的观察
card footer: 存下这张卡 · 完整小档案   (unchanged)
BOTTOM BAR
  [   编辑资料   ]  [ 重新测一次 ]
   primary solid      quiet, no fill
```

The bar's solid verb is `编辑资料` because it opens the profile editor; the onboarding chapter action keeps `修改资料` because it targets `essential-data`. One verb per destination.

### Step ledger (honest)

| Job | Today | After |
|---|---|---|
| Open 入场卡 | unreachable (ejects to Discover) | **1 tap** |
| Re-read report | unreachable | **1 tap** (row) |
| Edit a fact | 2 taps (undiscoverable) | **1 tap** (row) or **2 taps** via the card |
| Retest | unreachable | **2 taps** (open the card, then retest) |
| Full archive / share | onboarding only | 2 taps |

The report and the editor each own a row; the card still owns its own edit action so a user already reading the card does not have to leave it. Do not claim the card edit is 1 tap from 我的.

---

## 5. The one reconciliation — report row vs card CTA

The two agents disagreed:

- **UI/UX:** keep a `氛围报告` row. The card is the 小档案 poster; it does **not** contain the 八拍气场精读 or 图鉴编号. The card's action budget is 2.
- **PM:** no row. The card's `回看氛围报告` action covers it; a row re-creates the duplicate entrance being deleted.

**Resolution — both, minus the duplicate:**

| Surface | Owns |
|---|---|
| 我的 row `回看氛围报告` | opening the reading |
| 我的 row `编辑资料` | editing (1 tap; the card keeps its own edit action) |
| Card bottom bar `编辑资料` | editing without leaving the card |
| Card bottom bar `重新测一次` | retest |
| Card `存下这张卡` / `完整小档案` | share / archive (unchanged) |

The report is **removed from the card's CTA set**. One verb, one home; the card's budget returns to 2; the user's literal complaint (回看 the result) stays at 1 tap. This is the only place the plan overrides both agents.

---

## 6. Copy deck

| # | String | Chars | Budget | Source |
|---|---|---:|---|---|
| 1 | `我的入场卡` | 5 | title 14 | new |
| 2 | `打开我的入场卡` (aria) | 7 | — | new |
| 3 | `入场卡没有打开，请稍后再试` | 13 | toast 20 | new |
| 4 | `回看氛围报告` / `完成氛围测试` | 6 | title 14 | existing `getProfilePersonalityActionLabel` |
| 6 | `入场卡` (nav title) | 3 | title 14 | new |
| 7 | `编辑资料` (solid) | 4 | button 12 | existing settings row; onboarding chapter action keeps `修改资料` |
| 8 | `重新测一次` (quiet) | 5 | button 12 | existing `FinalStage.tsx:992` |
| 9 | `重新测一次？` | 6 | — | **verbatim** `results/index.tsx:272` |
| 10 | `当前结果和氛围卡会一起清空，确定重新开始吗？` | 22 | body (destructive exemption) | **verbatim** `:274` |
| 11 | `将重新开始一轮新的测试，确定吗？` | 16 | body 20 | **verbatim** `:275` |
| 12 | `重新开始` / `再看看` | 4 / 3 | button 12 | **verbatim** `:276-277` |
| 13 | `暂时无法重新开始，请稍后再试` | 14 | toast 20 | **verbatim** `:293` |
| 14 | `报告没有打开，请稍后再试` | 12 | toast 20 | existing `profile/index.tsx:445` |
| 15 | `测评没有打开，请稍后再试` | 12 | toast 20 | existing `:445` |
| 16 | `编辑资料没有打开，请稍后再试` | 14 | toast 20 | new |

Row 5 (`完成氛围测试`) is merged into #4: both states resolve from `getProfilePersonalityActionLabel`, so a 回看 that opens nothing is structurally impossible.

**Renames: none.** Never 人格测试 / 测评 / 心理测试 → always 氛围测试 / 氛围报告.

`profile-review/index.tsx` **is** scanned by `check-copy-length.mjs:57`, and guardrails runs `--fail-on-net-increase`. The shipped result measured **0 new strings over 28 characters** and a net decrease across the scanned corpus, so **no baseline file was touched** — the +5 prediction in the original plan was superseded by measurement. Do not shorten the destructive-confirmation copy to buy characters.

---

## 7. The three runtime blockers

Each is a one-line class, but each is fatal if skipped.

### B1 — completed users are ejected

`useAuthGuard.ts:19-25` puts `profile-review` in `ONBOARDING_STEPS`; `:98-101` sends `nextStep === 'discover'` to the Discover tab. Linking alone bounces to 发现.

```ts
suspendOnboardingRedirect: isSubmitting || isPageExiting || isCelebrating || isReviewMode
```

The hook already honours it at `:77-79`.

### B2 — a replay would corrupt the onboarding funnel

`useOnboardingAnalytics('profile-review', {enabled: !isLoading})` + `stepEnter` + `useStepAbandonGuard` write `step_enter` with no `step_completed`. `onboardingTerminalRepo.ts:87-110` turns that into a terminal step (`:29-36` lists `profile-review`), so every user who re-reads their card lands in 注册漏斗 churn and 卡壳用户.

Suppress in review mode:

| Call | Review mode |
|---|---|
| `useOnboardingAnalytics(..., {enabled})` | `enabled: !isLoading && !isReviewMode` |
| `analytics.stepEnter(...)` | early return |
| `useStepAbandonGuard(cb)` | **gate inside the callback** — the hook still fires on hide/unload |
| `markReviewCompleted` | never called |
| `useWelcomeGiftClaim` | `enabled: … && !isReviewMode` |
| Insight reveal/feedback handlers | early return |
| `stageDiscoverPrefetch` | suppressed (also saves a query) |

Contract: **zero `onboarding_analytics` rows with `step='profile-review'` originating from a review visit.** Honest nuance: for a session that already has `step_completed` for this step, the CTE's `completed` join neutralises a stray enter; the damage lands on review visits under a **new** session id (re-login, cleared storage, second device) and always inflates the step's `step_enter` denominator.

### B3 — the existing edit destination is also an onboarding page

`openEssentialEdit` (`:275-291`) points at `essentialData`, also in `ONBOARDING_STEPS` → same ejection. Review mode must go to `MINI_PROGRAM_ROUTES.editProfile`. Keep the onboarding destination in onboarding mode.

---

## 8. Retest — destructive, single gate

`results/index.tsx:255-300` is contract text: *"Every retest entry therefore shares one confirmation gate."*

**Extract** `confirmRestart` into a shared helper (`lib/personality/confirmPersonalityRetest.ts`) with `source: 'aside' | 'footer' | 'empty' | 'error' | 'card'`. Both surfaces call it. `losesResult` becomes an explicit set including `'card'`.

- Copy stays verbatim (§6 #9–13).
- Cancel leaves result + storage untouched.
- Modal failure fails closed, nothing cleared.
- On accept: clear result, `reLaunch` the test (`mode=restart`) — **`reLaunch`, not `navigateTo`**, so the stale review card leaves the stack. `redirectTo` would also drop the card but only to a single page; `reLaunch` is what shipped because the results page's own `handleRestart` already relaunches, and it guarantees no review card survives behind the test.
- No red button. The modal carries the destructive signal (`confirmColor: '#7C3AED'`, already the convention).

**No archetype → hide 重新测一次.** Nothing to redo; a visible-but-inert button is a lie.

---

## 9. Review-mode visual diff

Five conditional changes, no new surfaces, no new colours:

| # | Change | Mechanism |
|---|---|---|
| 1 | `入场卡已就绪` → `入场卡` | title text node (`:875`), drop `已就绪` |
| 2 | Remove `BoxJourneySpine` | step-progress indicator; there is no journey in a replay |
| 3 | Remove Xiaoyue coach bubble | first-time guidance copy |
| 4 | Completion bar → action bar | see below |
| 5 | Nav title `入场卡` | new `index.config.ts`; today the page inherits `JoyJoin` |

Also removed: gift region (no claim, no skeleton, no error), the 小档案 chapter's `修改资料` (duplicate verb).

**Action bar geometry** — same shell, same height, zero layout jump:

| Element | Spec |
|---|---|
| Shell | existing `.profile-review__cta`: `padding 16rpx 40rpx`, `border-top 1rpx`, `$color-surface`, safe-area |
| New row | one new class `&__cta-row`: `display:flex; gap:16rpx; align-items:stretch` |
| `编辑资料` | `Button variant='primary'`, 96rpx, `flex: 1 1 0`, `min-width: 0`, `width: auto`, `margin: 0` (Taro's button is block-width; basis must be 0), radius 48rpx |
| `重新测一次` | `flex: 0 0 auto`, **`width: 208rpx`** (five glyphs + 48rpx padding), 96rpx, no fill, no border, quiet secondary ink |
| Re-entry guard | both inert while the modal is open — a **module-level** lock with a 30s staleness window, not a component ref, because the gate is shared across surfaces and a page destroyed mid-modal must not wedge retest |

**Render catch (2026-12-08, H5 capture):** the first shipped bar used `flex: 1 1 auto` for the primary and let the quiet verb size itself. Taro renders `taro-button-core` block-width, so the quiet verb took the whole row and the primary measured **0px** — the DOM contained the 编辑资料 text (tests passed), but the bar showed only 重新测一次. Fixed by basis 0 + one explicit quiet width; the source-lock test now asserts those declarations. This is why the visual gate is a capture, not a DOM assertion.

**Ceremony: settle, do not replay.** Render in review mode with `isRevealReady` pinned `true` and the reading card rendered with `settled` (all rows painted, zero skeletons, zero stagger, no success haptic). `insightReplayNonce` still bumps on show; `settled` is what makes the bump invisible. The feedback ask is suppressed with `allowFeedback={false}` because the page gates its tracking in review mode — leaving it visible would confirm a write that never happens (UIUX sign-off B1). The 600ms `AnalyzingAnimation` gate exists for first reveal; for a deliberate revisit it reads as latency. `useResetOnShow` (`:236-243`) currently re-arms the ceremony on every show — review mode must opt out. "Same as before" is satisfied by the same page and poster, not the same 3–6s unboxing.

**Returning from edit:** `useDidShow` (`:295-298`) already invalidates auth + interests. Card updates in place. **No toast** — the changed facts are the confirmation. No replay.

---

## 10. Risks

| # | Risk | Mitigation |
|---|---|---|
| **R1** | **`profile-review` was dirty and being edited right then** | **Resolved 2026-12-08** — the file was taken over mid-refactor (1,381 lines) with `edit`-only surgical changes; the concurrent label/copy pass's content was preserved, not rewritten. Names, not line numbers, are the anchors |
| R2 | Source-scan layer contract breaks | `profileReviewLayerContract.test.ts:18-20` asserts `你的 <Text`, `<XiaoyueChatBubble`, `确认，去挑一场合拍的局` are **present in source**. Therefore gate these at **render**, never delete the strings, or the signed-off test fails for a non-defect. Succeeded — the layer contract passes unmodified |
| R3 | Copy gate net-increase | Resolved by measurement: guardrails reports `0 new` over-28-char strings, `26 protected` intact, total −168, so no baseline bump was needed. Do not shorten the destructive retest copy |
| R4 | Cold tap downloads the onboarding subpackage (no preload rule for `pages/profile`) | Ship without preload; measure cold-tap p95; add only if > 500ms |
| R5 | `profile_edit_save` is silently dropped | **Fixed.** The gap was 5 events wide, not 1: `profile_edit_tap`, `profile_edit_save`, and the `identity_stage_*` trio. Added to `PROFILE_EVENT_TYPES`, 5 never-emitted client values removed, and `profileAnalyticsAllowlistContract.test.ts` now gates client ⊆ server |
| R6 | Two edit entrances (card + settings) | Keep settings one release; measure `entry_card_edit` vs settings; retire as a follow-up |

---

## 11. Analytics (reuse only, zero server changes beyond R5)

| Event | Props | Answers |
|---|---|---|
| `profile_menu_tap` | `{menu:'entry_card'}` | Is the row found at all? |
| `profile_menu_tap` | `{menu:'entry_card_edit'}` | How often is edit taken from the card instead of leaving it? |
| `profile_menu_tap` | `{menu:'edit-profile', source:'profile_entries' \| 'settings'}` | Which edit entrance is used? R6 retires the loser |
| `profile_menu_tap` | `{menu:'entry_card_retest', outcome:'accepted'\|'cancelled'\|'failed'}` | Is the destructive path abandoned at the modal? |
| `profile_personality_action_tap` | `{source:'entry_row'}` | Does the 我的 report row convert? |
| `profile_edit_save` | `{fieldsChanged}` | Did the edit complete? (needs R5 fix) |

Hard invariant: **retest accepts ÷ modals shown = 1.0** — no bypass.

---

## 12. Acceptance criteria

- [ ] AC-1 我的 renders `我的入场卡` first in the entries list (above `回看氛围报告`) → `profileReview?mode=review`; emits `profile_menu_tap {menu:'entry_card'}`
- [ ] AC-2 我的 renders `氛围报告`, label and URL from **one** resolved `archetype` ternary: `回看氛围报告`→`personalityTestResults?source=profile` / `完成氛围测试`→`personalityTest?source=profile`. Never the word 回看 without a result
- [ ] AC-3 Row hidden while `nextStep` ∈ onboarding steps; visible when absent/`discover`
- [ ] AC-4 Completed user opening review mode is **not** sent to Discover / switchTab
- [ ] AC-5 Review visit emits **zero** onboarding-analytics events for `profile-review`
- [ ] AC-6 `编辑资料` (bar) and `编辑资料` (我的 row) → `editProfile`; on save `navigateBack` returns to the card and the card reflects the new value. Onboarding mode still shows `修改资料` → `essentialData?from=review&step=…`
- [ ] AC-7 Review bar = exactly one solid `编辑资料` + quiet `重新测一次`; no `确认…`, no celebration strip, no 小档案 chapter action, no report CTA on the card
- [ ] AC-8 Retest uses the shared gate; cancel changes nothing; modal failure → toast, nothing cleared
- [ ] AC-9 Gift region not rendered, no claim request
- [ ] AC-10 Settled card on first show **and** on return from edit (no `AnalyzingAnimation`, no stagger, no skeleton, no success haptic) and **no feedback ask** (`allowFeedback={false}`)
- [ ] AC-11 No archetype → 重新测一次 hidden; card still renders identity/小档案/兴趣
- [ ] AC-12 `index.config.ts` title `入场卡`
- [ ] AC-13 `typecheck` + `build:weapp` + `verify:subpackage-styles` + `guardrails` green (0 new over-length strings; no baseline change)
- [ ] AC-14 DevTools 375×667 and 320px: review first viewport shows card top + fixed bar; no horizontal overflow; back returns to 我的
- [ ] AC-15 `profileReviewLayerContract.test.ts` + `profile/index.test.tsx` Q1 (`:265-277`) still pass **unmodified**
- [ ] AC-16 The card row is hidden while `nextStep` is an onboarding step; both self-service rows hide with the redesign flag
- [ ] AC-17 `InsightRevealCard` gains `settled` / `allowFeedback`, defaults preserve onboarding behavior, and the new review-presentation tests pass

---

## 13. Open questions — resolved defaults

| Q | Default | Rationale |
|---|---|---|
| Ceremony replay? | **Settle** | Minimum-steps mandate; a returning user wants the card |
| Keep a secondary `氛围报告` row? | **Yes** (§5) | The reading is not on the card; it is the user's literal complaint |
| Card primary button? | `编辑资料` | It opens the profile editor; `修改资料` stays on the onboarding chapter because that one targets `essential-data`. One verb per destination |
| Retire the settings `编辑资料` row now? | **Keep one release** | Measure, then retire |
| Ship the `profile_edit_save` allowlist fix here? | **Yes** | Otherwise edit completion is unmeasurable, and the event has been dropped since it was written |

---

## 14. Sequencing

1. **Wait** for the in-flight `profile-review` refactor to land (R1).
2. Rebase + re-grep every anchor in this doc.
3. Shared retest helper extraction (§8) — independent, can start now.
4. `profile_edit_save` allowlist fix (R5) — independent, can start now.
5. 我的 rows + handlers + tests (AC-1..3).
6. `profile-review` review mode: mode switch, guard suspension, funnel suppression, bar, gesture (AC-4..12).
7. Rendered verification: 4 states (with archetype / without / retest modal open / returned from edit) × 375 + 320.
