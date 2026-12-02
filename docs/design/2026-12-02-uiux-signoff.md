# 2026-12-02 UIUX Signoff — Wave B 信息减法

> **Reviewer:** `uiux-design-reviewer` (designer's seat, review mode)
> **Date:** 2026-12-02
> **Scope:** Wave B 信息减法 (commits `1204cfbe1` / `4087db456`), the four screens listed below.
> **Rubric:** `screen-design-critique` seven dimensions; every finding is Observation → Problem → Fix and is labelled `Seen-in-render` / `Read-in-code`.

## ⚠️ Platform caveat — read before quoting this signoff

Every frame reviewed here is a **Taro H5 (web) capture at a 390 pt-class viewport (780 px wide PNG)**. **WeChat DevTools and real-device rendering are NOT verified in this signoff.** Native-only behaviours that decide several findings below — fixed-stage geometry, `<ScrollView>` padding, safe-area insets, platform `button[disabled]` colour, WXSS subpackage chunking, WeChat font loading — cannot be proven from these images. Anything that depends on them is marked **Not-captured** and must be re-checked before release (see §7).

---

## 1. Render evidence & coverage

| # | Screen | File | State captured |
|---|---|---|---|
| 1 | `squad-unboxing` | `.git/.orchestration/screenshots/2026-12-02/squad-unboxing-revealed.png` | Mid-reveal: 1 of 4 cards face-up, 3 face-down |
| 2 | `squad-unboxing` | `.git/.orchestration/screenshots/2026-12-02/squad-unboxing-revealed-soul.png` | All revealed + deck pocketed + soul paragraph + 今晚这桌 panel + confirm CTA |
| 3 | `onboarding/profile-review` | `.git/.orchestration/screenshots/2026-12-02/profile-review-completion.png` | Celebrating (success dwell, auto-advancing) |
| 4 | `event-detail` | `.git/.orchestration/screenshots/2026-12-02/event-detail-action-open.png` | Ended event, action bar `去评价`, FAQ accordion closed |

### Coverage gap (material — this is a partial signoff)

U2-1 asks for **default / empty / long-text / venue-unassigned** on the reveal surface. Two of four exist.

| Required state | Captured? | Consequence |
|---|---|---|
| squad default (mid-reveal) | ✅ | Judged |
| squad soul / complete | ✅ | Judged |
| squad **empty** (no soul mix / no role diagnosis) | ❌ | The `trimmedMix` empty branch and the "no diagnosis" branch are unjudged |
| squad **long-text** (clamp at 4 lines) | ❌ | The `-webkit-line-clamp: 4` fallback is the exact failure mode Wave B traded space against — unjudged |
| squad **venue-unassigned** (地点待定) | ❌ | The panel's "no venue" composition is unjudged |
| profile-review **resting** state (the state the subtitle was deleted from) | ❌ | The actual subtraction target is unjudged; only the celebrating flash was captured |
| event-detail **customer-service card** | ❌ (below the fold) | The demoted CS treatment cannot be signed off |
| Any **loading / error** state | ❌ | Unjudged |

**Consequence:** this document signs off **what is in the four frames**. It does **not** close U2-1 / U2-2 / U2-3 (U2-3, the results-page skill-card line break, has no capture at all here).

---

## 2. One-task / orphan audit (the question the batch was built on)

| Screen | One clear task? | Orphaned labels / whitespace? | Verdict on the subtraction |
|---|---|---|---|
| squad mid-reveal | ✅ "flip the remaining 3" | No orphan labels. Deck-to-bubble gap (~85 pt) reads as breathing. | Subtraction worked; the **action** was left under-weighted (S1-A) |
| squad soul | ✅ "confirm attendance" | `都认识了，就差一张桌子` is a 4th copy layer with no job (S2-B); top of the screen is a ~115 pt unowned band (S2-A) | Subtraction worked in the panel; one connective line survived |
| profile-review completion | ❌ no task by design (auto-advance) — but the screen **over-narrates** the state | Five/six stacked statements of two facts (P3-A); a ghosted `修改资料` action is readable (P3-C) | **Subtraction undone** at the exact moment it should pay off |
| event-detail | ✅ "去评价" / understand what this was | No orphans; but two state-irrelevant bands survive on an ended event (E4-B/E4-D) | Subtraction worked; the moved arrival note lost its state gate (E4-A) |

---

## 3. Screen verdicts

### 3.1 `squad-unboxing` — mid-reveal (1/4 open)

**Verdict: FIX-THEN-SHIP** (1 blocking P1)

**What is right.** The deck is unmistakably the hero: the face-up card carries the full identity (name → archetype → meta → interest), the three sealed cards keep the 悦聚 seal and `No.02/04` indexing, and the best-partner card is deliberately the largest in the hand — the "one card is different" tease is legible without reading the bubble. Cream panel, violet seals, 悦仔 voice: this could not be any other product.

| Dimension | Rating | Evidence |
|---|---|---|
| Visual hierarchy | minor | Deck lands first, correctly. But the state's only action is the weakest element on screen (S1-A). |
| Brand consistency | pass | Card system + mascot + palette are canonical. |
| Composition | pass | The fan reads as a dealt hand; even vertical rhythm deck → bubble → panel. |
| Typography | pass | Name / archetype / meta step is clean; no orphan glyph. |
| Colour | major | Reveal-chip text measures ≈3.8:1 (S1-A). |
| Affordance | major | Sealed cards have no motion-independent tap cue; the instruction lives in the dock chip (S1-A/S1-B). |
| Information density | pass | Four elements, one job. |

**S1-A — the only action looks like a hint** `Seen-in-render` `Read-in-code`
- **Observation:** the bottom bar contains exactly one element — `还有 3 位桌友未揭晓 · 轻点全部翻开` — rendered as a `rgba(primary, .08)` fill + `1rpx` `rgba(primary, .18)` border + `$color-primary` text at `$font-size-sm` (24rpx). The confirm state on the next screen uses a solid primary pill. Measured from tokens: `#8B5CF6` on the 8% tint ≈ **3.8:1** (below the 4.5:1 minimum for text this size).
- **Problem:** the screen has two candidate primaries — the sealed cards (tap to flip) and this chip (flip all) — and **neither claims the role.** The cards carry no label; the chip is styled as a secondary/disabled hint. A user who does not guess the card gesture has only a pale chip that reads "informational". The dock-chip language is shared with `收起卡牌` (a genuine escape hatch), so the same shape now means both "optional" and "the only way forward".
- **Fix (design intent):** pick one owner for the action. If the chip owns it, it must read as the state's action at a glance (filled primary treatment or an equivalent emphasis step) and its text must clear **4.5:1**. If the cards own it, the chip stays tonal and the deck must carry a persistent, motion-independent cue. **Acceptance:** in a greyscale render of this state, exactly one element above the fold reads as the action; chip text measures ≥4.5:1. Route: `wow-elements` (emphasis) + `design-system-governance` (dock-chip semantics) → `apps/mini-program/src/pages/squad-unboxing/index.scss` (`&__reveal-chip`, `&__reveal-chip-text`), `index.tsx` (L1143-1150).

**S1-B — sealed cards have no still-frame affordance** `Seen-in-render`
- **Observation:** the three face-down cards show the seal, the index, and nothing else. The only instruction on the screen is in the bottom chip, ~400 pt away.
- **Problem:** the `AC-02` heartbeat glow is the presumed cue. Under reduced motion (a supported path on this page) the deck becomes three inert rectangles; on a still frame we are already looking at that state.
- **Fix:** add one motion-independent affordance to the deck itself (a one-time inline hint anchored to the hand, or a persistent corner cue on the first sealed card). **Acceptance:** with `prefers-reduced-motion`, a first-time user can still tell the cards are tappable without reading the bottom chip. Route: `mini-program-frontend-excellence` → `TeammateCard.tsx` / `SquadDeckStage.tsx`.

---

### 3.2 `squad-unboxing` — soul / complete (all revealed, deck pocketed)

**Verdict: FIX-THEN-SHIP** (1 P1 composition + 3 P2)

**What is right — the specific question you asked.** The soul paragraph **does read as a complete thought**: `人到齐了！这一桌集齐了社牛柯基、寻宝狐和机灵海豚等多种能量，像老朋友的客厅，舒服又不乏惊喜。` renders as **three full lines, no orphan glyph, terminal full stop**, subject → evidence → image. The dropped `groupDynamics` beat is genuinely gone, and the `这桌配置` chips (1 气氛组 / 1 深度派 / 2 暖心派) still carry the same structure at a different granularity — so nothing is missing, and the table math (1+1+2 = 4 位同桌) checks out. This is the calmest this screen has looked.

**Is it still ceremonial?** Mostly. The confirm CTA is the strongest element and the 今晚这桌 panel is a proper "receipt" of the night. What the pocket costs is the **object**: the four faces collapse to a 40 pt avatar strip, so the peak image of the reveal (four people, one table) is never held in the settled state. Whether that is a loss depends on the hold after the last flip — which a still frame cannot show. **Verification item, not a finding:** confirm in DevTools that the fully-revealed fan is held for at least one beat before pocketing.

| Dimension | Rating | Evidence |
|---|---|---|
| Visual hierarchy | pass | Soul → panel → CTA is the correct order; the CTA owns the bottom. |
| Brand consistency | pass | The group-voice + role chips + 悦仔 dock is the most JoyJoin moment in the batch. |
| Composition | **major** | ~115 pt unowned band under the pocketed pill (S2-A); two hairlines in one panel (S2-C); diagnosis label hangs out of the text column (S2-D). |
| Typography | minor | Soul paragraph passes; the `这桌配置` row has two left edges. |
| Colour | pass | Chips (`$color-primary-dark` on 10% tint) clear 4.5:1. |
| Affordance | pass | Solid CTA, tonal `复制`, chevroned collapse pill — all legible as controls. |
| Information density | minor | One connective copy layer too many (S2-B). |

**S2-A — the top of the screen is an unowned band** `Seen-in-render`
- **Observation:** with the deck pocketed, the pill sits at the very top and the soul bubble begins ~115 pt lower. The band holds nothing: no title, no anchor, only the page gradient. The pocketed stage reserves `calc(148rpx + safe-area-inset-top)` while the pill itself is ~40 pt tall.
- **Problem:** on the most emotional screen of the flow, the first 14% of the viewport is a leftover reservation. It reads as a stage that did not finish collapsing, and it separates the "here is your table" beat from the object that represents it.
- **Fix (intent):** the pocketed header should hug its content, or the pill should be re-anchored to the panel it introduces, so the soul beat starts inside the first optical third. **Acceptance:** at 390×844 the gap between the pill's lower edge and the soul bubble's upper edge is no more than one standard section gap. Route: `ui-layout-audit` (exact spacer) + `wow-elements` (composition) → `pages/squad-unboxing/index.scss` (`&__stage-spacer` pocketed height, ~L207-219).

**S2-B — `都认识了，就差一张桌子` is a fourth copy layer** `Seen-in-render`
- **Observation:** a centred connective line sits between the 悦仔 bubble and the 今晚这桌 panel, on a screen whose subtraction goal was three copy layers. It also asserts a state the user has not reached, and it fails the charter's photograph test (no 场合 / 动作 / 结果 — it is atmosphere).
- **Problem:** it does the panel's job for it. The panel is already titled `今晚这桌` and follows the bubble by adjacency; the line adds a beat of reading with no new fact, and its centrality pulls the eye away from the left-aligned column.
- **Fix:** composition wants zero connective line here. If the line is kept, it belongs to brand copy as a section label, not a sentence. Route: `joyjoin-brand-guidelines` (delete-or-restate decision) + `taro-engineer` (removal) → `pages/squad-unboxing/index.tsx`.

**S2-C — two rules in one card** `Seen-in-render`
- **Observation:** 今晚这桌 now renders a hairline after the date block **and** a second hairline above the 主题 row, producing three bands.
- **Problem:** this is the "filing cabinet" pattern the visual canon warns about. The panel is the emotional receipt of the night; banding it makes it read as a table.
- **Fix:** keep one rule (the date block is the natural break) and group 主题 to the details run with spacing, or move 主题 above the rule. Route: `ui-layout-audit` → `SquadUnboxingTonightsPanel.tsx` + `index.scss` (`border-top`, ~L1102).

**S2-D — `这桌配置` hangs outside the text column** `Seen-in-render`
- **Observation:** the label is baseline-pinned to the chip row and starts ~16 pt to the left of the paragraph's text column, i.e. into the avatar gutter. The chips then float right.
- **Problem:** one footer row with two left edges. It reads as a misplaced caption rather than the bubble's evidence footer.
- **Fix:** align the label to the paragraph column, or drop it — the chips are self-describing counts. Route: `ui-layout-audit` → `index.scss` (`&__diagnosis`, `&__diagnosis-label`).

---

### 3.3 `onboarding/profile-review` — completion (celebrating)

**Verdict: FIX-THEN-SHIP** (2 blocking P1 + 1 non-blocking P1)

**What is right.** The completion mark is well made: a purple check in a soft halo, a display-font headline, a calm sub-line, and the entry card breathing through a scrim so the user keeps the object they just made. The colour and type are on-brand and legible. As a 720 ms beat it is recognisably a ceremony.

**Is it premium, or over-empty?** Both. The card is ~475 pt tall and holds a 48 pt mark and two lines — roughly 60% empty white. For 720 ms that emptiness is defensible as a beat; what makes it read unfinished is not the white space, it is that **six statements of the same two facts** are competing for it.

| Dimension | Rating | Evidence |
|---|---|---|
| Visual hierarchy | **major** | Five/six lines, two facts (P3-A) |
| Brand consistency | pass | Mascot + holo card + violet mark |
| Composition | minor | Over-empty celebration card (P3-E) |
| Typography | minor | Two near-equal headlines; ghosted body text readable through the scrim (P3-D) |
| Colour | pass | Check mark and copy clear contrast |
| Affordance | **major** | The ghosted `修改资料` is still a `role='button'` with an unguarded handler (P3-C) |
| Information density | **major** | The subtraction is undone inside the celebration (P3-A) |

**P3-A — the completion says the same thing six times** `Seen-in-render`
- **Observation:** in one frame: spine `装盒完成 · 等你确认`, title `你的 JoyJoin 入场卡已就绪`, bubble `入场卡已生效。去挑一场合拍的局`, overlay `入场卡已生效`, overlay `正在带你前往下一步`, bottom strip `· 正在前往下一步` + progress bar. That is **two facts ("done" / "moving on") told six times across four surfaces.**
- **Problem:** Wave B removed the subtitle because "the CTA already says it". The celebration then re-adds the same layer four times over, and because none of them is the task, the eye has no landing point. This is the one screen where the subtraction visibly does not pay off.
- **Fix (intent):** one statement of state, one of motion, maximum. Keep the bubble line (it names the next place); reduce the overlay to the mark plus one line; let the bottom strip be the progress bar with a single label. **Acceptance:** in the celebrating frame, `入场卡已生效` appears at most once and `前往下一步` at most once. Route: `frontend-hook-engine` (hierarchy) + `joyjoin-brand-guidelines` (which line survives) → `pages/onboarding/profile-review/index.tsx` (L795-796, L1224-1229, L1313+) and `index.scss` (`&__completion`).

**P3-B — `等你确认` survives into the confirmed state** `Seen-in-render` `Read-in-code`
- **Observation:** the macro-journey spine renders `装盒完成 · 等你确认` (step 3 is a static string in `BoxJourneySpine.SPINE_COPY`) while the card beneath says `入场卡已生效` and is auto-navigating.
- **Problem:** the header asks the user to confirm something they have already confirmed and cannot act on. On the single most scrutinised moment of onboarding, two adjacent elements disagree about whether the user still has a job. It is visible for `PROFILE_REVIEW_SUCCESS_DWELL_MS = 720` ms — short, which is why this is P1 and not P0, but it is the kind of contradiction users screenshot.
- **Fix:** give the spine a celebrating/confirmed variant (or drop the `等你确认` fraction once submitting), so the header and the card agree. **Acceptance:** in the celebrating frame, no visible string asks for an action the user has already taken. Route: `taro-engineer` + `design-system-governance` → `components/onboarding/BoxJourneySpine.tsx` (`SPINE_COPY[3]`).

**P3-C — the ghosted `修改资料` is still a live button** `Seen-in-render` `Read-in-code`
- **Observation:** the entry card under the scrim is dimmed to ~10%, but its `修改资料` action remains readable at the top of the 小档案 chapter — and it is rendered with `role='button'` and an `onClick` that calls `openEssentialEdit` with **no celebrating/submitting guard** (`index.tsx` L1022-1030, L285-287). The dim has no pointer blocking.
- **Problem:** a control that looks disabled but is not. A tap during the 720 ms dwell pushes `essential-data` while the completion redirect is in flight — the exact class of race the completion hook exists to prevent.
- **Fix:** hide chapter actions (and the dog-ear entry) while celebrating, or make the celebration layer swallow pointer events. **Acceptance:** during the dwell, no element under the scrim is focusable or tappable. Route: `taro-engineer` → `profile-review/index.tsx` (chapter action block + `openEssentialEdit`) and `useProfileReviewCompletion.ts`.

**P3-D — two near-equal headlines** `Seen-in-render` `Read-in-code`
- **Observation:** page title `你的 JoyJoin 入场卡已就绪` is `$font-size-lg` (32rpx) and the completion headline `入场卡已生效` is `$font-size-xl` (36rpx); the bubble body is 28rpx. With the subtitle deleted, the page title is now a lone line between the spine and the bubble at **1.14×** body size.
- **Problem:** the subtraction removed the title's supporting line without giving the title a step that lets it hold the top of the hierarchy. The mascot wins the first look (fine), then the eye skips the title.
- **Fix:** either restore a clear title step above the completion headline, or accept the mascot as the landing and demote the page title to a label. **Acceptance:** exactly one headline reads as the page's title in the resting state. Route: `design-system-governance` + `ui-layout-audit` → `profile-review/index.scss` (`&__title` L134, `&__completion-title` L212).

**P3-E — over-empty celebration card** `Seen-in-render`
- **Observation:** the completion surface is ~475 pt tall for a check + two lines.
- **Problem:** emptiness reads as "the screen ran out of content" rather than "a beat". It is the only state in the flow where the entry card's own art is hidden at the moment it is earned.
- **Fix:** let the ceremony use the object — keep a sliver of the card art or the seal in the completion composition, or collapse the card height during the dwell. Route: `wow-elements`.

---

### 3.4 `event-detail` — ended event, action bar open

**Verdict: PASS on the Wave B change** — removing the scrim, demoting the customer-service button and removing the row dividers all did what they were meant to do. Two P1 **state-truth** gaps ride along; they are pre-existing, exposed rather than created by this change.

**Did the hierarchy improve without weakening the CTA? Yes.** The bottom bar holds a single full-width solid-primary `去评价`; nothing on the scroll surface competes with it. The info card is visibly airier without per-row rules, and the time row now carries `建议提前 15 分钟到` as a sub-line instead of a separate layer, which is the right home for it. The hero reads as a warm title plate (correctly no longer pretending to be an image with a scrim). The customer-service card sits below the FAQ, outside the viewport — see the coverage caveat: **its demotion cannot be signed off from this capture.**

| Dimension | Rating | Evidence |
|---|---|---|
| Visual hierarchy | minor | CTA dominates (pass); terminal status is buried in the 4th info row (E4-C) |
| Brand consistency | pass | Warm title plate, violet badge, cream/violet system |
| Composition | pass | No dividers = a real improvement; no dead bands in the captured viewport |
| Typography | minor | 22rpx arrival note in tertiary grey (E4-A) |
| Colour | **major** | Arrival note measures ≈3.05:1 (E4-A) |
| Affordance | minor | The flow rail marks a false "current" step (E4-B) |
| Information density | pass | One job on screen; two state-irrelevant bands (E4-B/E4-D) |

**E4-A — `建议提前 15 分钟到` renders unconditionally, including after the event has ended** `Seen-in-render` `Read-in-code`
- **Observation:** the note is bound to the time value in the info card and renders whenever the card does (`index.tsx` L204). The captured event's 状态 row reads `已结束` — so the page instructs the user to arrive 15 minutes early for a finished event. It is also `$color-text-tertiary` (`#8E949E`) at `$font-size-xs` (22rpx) on white, i.e. **≈3.05:1** — the repo already ships `$color-text-tertiary-on-light` (`#626A75`) for exactly this case, and Wave B used it on the results page in the same pass.
- **Problem:** Wave B promoted the one piece of actionable arrival information into the most authoritative position on the page (directly under the start time), but gave it no state awareness and left it in the lowest-contrast token. On the terminal state it is both wrong and hard to read; on an upcoming event it is right but still hard to read.
- **Fix:** gate the note on event state (upcoming/ongoing only), and move it to the readable small-print token. **Acceptance:** an ended event renders no arrival instruction; on an upcoming event the note measures ≥4.5:1. Route: `taro-engineer` → `pages/event-detail/index.tsx` (L204) + `index.scss` (`&__info-note`); update the source-lock in `__tests__/eventDetailPage.test.ts` L208 in the same edit.

**E4-B — the "怎么参加" rail marks a false current step** `Seen-in-render` `Read-in-code`
- **Observation:** the first beat `订座` is rendered filled/violet while the other three are grey, on an event whose status is `已结束`. The emphasis is hardcoded: `index === 0 ? 'event-flow-strip__node--first' : ''` (`EventFlowStrip.tsx`).
- **Problem:** on a terminal event the rail says "you are here: step 1" on a journey that is over. It is a trust surface (the page's own comment forbids showing steps that do not exist for the event being read) and it pulls the eye to an action the user can no longer take.
- **Fix:** make the rail state-aware — on a terminal event, render it as a completed/neutral summary (all beats equal, no "current"). **Acceptance:** with `status = 已结束`, no beat is emphasised as current. Route: `taro-engineer` → `components/event-detail/EventFlowStrip.tsx` + `__tests__/eventFlowStrip.test.ts` (the L75 lock) — **feature is test-locked, move the lock first.**

**E4-C — terminal status is the least prominent fact** `Seen-in-render`
- **Observation:** `已结束` is the fourth and last row of the info card, in the same weight and colour as `人数`. The hero badge slot carries the event type (`饭局`).
- **Problem:** for a finished event, "this is over" is the first decision fact; the user currently has to reach row 4 — or read the CTA — to learn it. The type badge is the weaker fact in the strongest slot.
- **Fix:** promote the terminal status into the hero (as the badge or a sibling rail) and demote the type, so the state is legible before the card. Route: `wow-elements` + `design-system-governance` → `event-detail/index.tsx` (hero badge L190) / `index.scss` (`&__type-badge`).

**E4-D — a band that answers a question the user can no longer act on** `Seen-in-render`
- **Observation:** on the ended event, `到了现场，今晚会怎么过？` + `到场后跟着卡面走，想跳过都可以` + `具体安排` occupies ~100 pt between the rail and the FAQ.
- **Problem:** it is pre-event guidance rendered after the event. It adds height above the FAQ on the one screen state where the user is looking for what to do next.
- **Fix:** collapse or hide this band in terminal states. Route: `taro-engineer` → `EventActivityGuide` mount in `event-detail/index.tsx` (L248) — the guide/FAQ order is test-locked, so update the lock with the change.

---

## 4. Dimension roll-up

| Dimension | squad mid | squad soul | profile-review | event-detail | Notes |
|---|---|---|---|---|---|
| Visual hierarchy | minor | pass | **major** | minor | Two screens under-weight their own task (S1-A, P3-A) |
| Brand consistency | pass | pass | pass | pass | **Strongest dimension.** No banned visible vocabulary in any frame |
| Composition | pass | **major** | minor | pass | The pocketed band is the only structural failure |
| Typography | pass | minor | minor | minor | Headline steps at both onboarding screens are too close |
| Colour | **major** | pass | pass | **major** | Two informational lines under 4.5:1, both cheap token fixes |
| Affordance | **major** | pass | **major** | minor | **Weakest dimension.** Two elements look like the wrong thing |
| Information density | pass | minor | **major** | pass | The completion echo is the only density failure |

---

## 5. Prioritised fix list

### P0 — none

No finding in these four frames breaks usability outright, violates platform law, or is a Class A render defect (no clipping, overlap, text-on-text, or collapsed container is visible). I deliberately did **not** inflate the reveal-chip emphasis or the stale spine label into P0: both are read correctly, both are recoverable, and neither blocks the user's next tap.

### P1 — fix before the next phase (`5.2` protocol: P0/P1 不修完不进下一个 Phase)

| ID | Screen | Finding | Evidence | Fix owner / route | Blocks this merge? |
|---|---|---|---|---|---|
| S1-A | squad mid-reveal | Only action styled as a hint; 3.8:1 text; no clear action owner | Seen-in-render / Read-in-code | `wow-elements` + `design-system-governance` → `squad-unboxing/index.scss` `&__reveal-chip` | **Yes** |
| S2-A | squad soul | ~115 pt unowned band under the pocketed pill | Seen-in-render | `ui-layout-audit` → `squad-unboxing/index.scss` `&__stage-spacer` | No (fix this sprint) |
| P3-A | profile-review | Two facts told six times across four surfaces | Seen-in-render | `frontend-hook-engine` + `joyjoin-brand-guidelines` → `profile-review/index.tsx` L795/L1224/L1313 | **Yes** |
| P3-B | profile-review | `等你确认` survives into the confirmed state | Seen-in-render / Read-in-code | `taro-engineer` + `design-system-governance` → `BoxJourneySpine.tsx` | No (720 ms, one-variant fix) |
| P3-C | profile-review | Ghosted `修改资料` is a live, unguarded button under the scrim | Seen-in-render / Read-in-code | `taro-engineer` → `profile-review/index.tsx` L1022-1030 + `openEssentialEdit` | **Yes** |
| E4-A | event-detail | Arrival note renders on an ended event; 3.05:1 | Seen-in-render / Read-in-code | `taro-engineer` → `event-detail/index.tsx` L204 + `&__info-note` + test lock L208 | No (fix in the same PR — Wave B moved it) |
| E4-B | event-detail | Flow rail marks `订座` as current on a finished event | Seen-in-render / Read-in-code | `taro-engineer` → `EventFlowStrip.tsx` + test lock | No (pre-existing; track) |

### P2 — polish, may defer with a recorded owner

| ID | Screen | Finding | Route |
|---|---|---|---|
| S1-B | squad mid-reveal | Sealed cards have no motion-independent tap cue | `mini-program-frontend-excellence` → `TeammateCard.tsx` |
| S2-B | squad soul | `都认识了，就差一张桌子` is a 4th copy layer that fails the photograph test | `joyjoin-brand-guidelines` (delete / restate) |
| S2-C | squad soul | Two hairlines in 今晚这桌 | `ui-layout-audit` → `SquadUnboxingTonightsPanel` + `index.scss` |
| S2-D | squad soul | `这桌配置` label hangs outside the text column | `ui-layout-audit` → `&__diagnosis-label` |
| P3-D | profile-review | Page title 32rpx vs completion 36rpx: no title step | `design-system-governance` |
| P3-E | profile-review | Celebration card ~60% empty | `wow-elements` |
| E4-C | event-detail | Terminal status is the 4th info row, type occupies the hero badge | `wow-elements` |
| E4-D | event-detail | `到了现场…` band survives on an ended event | `taro-engineer` (test-locked order) |

### Deferred items with **no judgement** in this signoff

- **U2-2** (基础资料 bubble inset, event-feedback `__expander` flattening + `__purpose-hint` lock, results-page `__pokemon-corner-shine`): none of these screens were captured.
- **U2-3** (results-page skill-card line break): no capture at all.
- The customer-service card's new tonal treatment: **below the fold** in the only event-detail frame.

---

## 6. Verdict

**Fix-then-ship.** Three P1s block: **S1-A** (the reveal state's only action is styled as a hint and measures 3.8:1), **P3-A** (the completion screen tells two facts six times, undoing the subtraction at the exact moment it should pay off), **P3-C** (a ghosted `修改资料` remains a live, unguarded button during the completion redirect). All three are small, contained changes — one emphasis decision, one copy consolidation, one guard — and none requires re-architecting the subtraction.

The **strongest dimension is brand consistency**: all four screens are unmistakably JoyJoin, and the subtraction made them quieter without making them generic. The **weakest is affordance**: two elements tell the user the wrong thing about themselves — a primary action that looks like a hint, and a disabled-looking control that is live.

The **subtraction itself is a success on three of four screens.** `squad-unboxing` lost its redundancy and kept its ceremony; `event-detail` is visibly calmer with a stronger CTA; `profile-review` lost its subtitle exactly as designed. What is left is not missing information — it is emphasis, truthfulness and a little air.

---

## 7. What this signoff does **not** cover

1. **WeChat DevTools / real device.** All four frames are H5. Fixed-stage geometry, `<ScrollView>` padding, safe-area insets, the platform's own `button[disabled]` colour, WXSS subpackage chunking and brand-font landing are unverified. The pocketed-band finding (S2-A) in particular must be re-measured natively — H5 and WeChat compute `dvh` differently.
2. **The missing state set** (§1): squad empty / long-text / venue-unassigned, profile-review resting, event-detail with the customer-service card in view, and every loading/error state.
3. **Motion.** Whether the fully-revealed fan is held for a beat before pocketing, and whether the heartbeat glow genuinely supplies the flip affordance, cannot be judged from stills.
4. **Contrast figures** are computed from the token values in `apps/mini-program/src/styles/_variables.scss` against the rendered surface, not sampled from the PNG. Re-measure with a picker on device before treating a borderline value as final.

**Next required captures:** squad empty / long-text / venue-unassigned, profile-review resting, event-detail scrolled to the support card, plus one WeChat DevTools frame of each at 375×667. Then this signoff can be upgraded from partial to full.

---

## 8. 处置记录（2026-12-02 晚）

**Status: blocking P1s fixed in the working tree; H5 frames re-captured. Device/DevTools capture still pending, so this remains a partial signoff.**

| ID | Action | Evidence |
|---|---|---|
| S1-A | Reveal chip is now a filled `$color-primary-dark` action with white semibold text and a soft shadow; 88rpx min-height preserved. | `squad-unboxing/index.scss` `&__reveal-chip` / `&__reveal-chip-text`; re-captured `squad-unboxing-revealed.png` |
| P3-A | Bubble keeps the single state line `入场卡已生效。去挑一场合拍的局。`; overlay keeps the mark + `正在带你前往下一步`; bottom strip keeps only the progress track; `__completion-title` and its CSS removed; spine step 3 is now `装盒完成` with no `等你确认`. | `profile-review/index.tsx` / `.scss`; `BoxJourneySpine.tsx`; re-captured `profile-review-completion.png` |
| P3-C | `修改资料` and `完整小档案` are not rendered while `isCelebrating`; `openEssentialEdit` and `handleArchiveOpen` also fail closed in the handler. | `profile-review/index.tsx`; source-lock added in `profileReviewLayerContract.test.ts` |
| P3-B | `SPINE_COPY[3]` no longer carries `等你确认`. | `BoxJourneySpine.tsx` |
| E4-A | Arrival note is gated by `isTerminalEvent` (completed/cancelled/declined/archived) and uses `$color-text-tertiary-on-light` (`#626A75`). | `event-detail/index.tsx` / `.scss`; re-captured `event-detail-action-open.png` |
| E4-B | `EventFlowStrip` accepts `terminal`; ended events suppress the first-beat emphasis. | `EventFlowStrip.tsx`; `terminal={isTerminalEvent}` from `event-detail/index.tsx`; source-lock in `eventFlowStrip.test.ts` |

**Verification run:** `profileReviewLayerContract` + `eventDetailPage` + `eventFlowStrip` 40 tests PASS; `SquadDeckStage` + `layoutContract` 66 tests PASS; `npm run typecheck -w mini-program` PASS. H5 rebuilt with the local mock API before re-capturing all four frames.

**Still open:** S2-A (~115 pt unowned band under the pocketed pill, non-blocking P1) and all P2 items listed in §5.4; the missing state set in §7; WeChat DevTools/real-device verification. Do not upgrade this signoff to full until those captures exist.
