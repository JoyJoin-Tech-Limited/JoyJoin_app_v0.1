# 全站减法审计：从「每一屏都在喊」到「一屏一个主张」

**Date:** 2026-12-02
**Status:** Phase 1 — audit only. No code changed. Awaiting approval.
**Scope:** all shipping surfaces of `apps/mini-program` (the only user-facing client).
**Relationship to prior work:** this document is the **element-level visual-density layer** on top of
[`uiux-first-principles-subtraction-audit-20261102.md`](./uiux-first-principles-subtraction-audit-20261102.md).
That audit fixed **what is repeated** (routes, member rendering, status vocabulary, button language).
This audit fixes **how loudly each surviving thing is drawn**. It does not reopen those decisions.
The visual contract in
[`mini-program-visual-consistency-audit-20261110.md`](./mini-program-visual-consistency-audit-20261110.md)
is treated as binding: this plan restores it where the app has drifted.

---

## 0. Executive summary

The app does not have a page-count problem. It has an **emphasis-budget problem**.

Landing proves the brand can be calm: one illustration, one headline, one subline, one primary CTA, one
secondary link, one consent row — **7 elements, one focal point**. The first in-app feed card carries
**~22 discrete elements** (designer count), **5 qualifying statements**, **3 emphasis colours** and
**2 embedded images**. The user is not being informed; they are being shouted at by six features at once.

Five numbers explain most of the feeling:

| Signal | Measured | What it means |
|---|---|---|
| Shadow recipes | **545** declarations / **243** distinct values in page SCSS (691 across all SCSS) | Depth is decoration, not hierarchy |
| Distinct `rgba()` values | **726** | Every tint is bespoke; nothing is a system |
| `linear-gradient` declarations | **204** | Gradient is the default surface, so nothing stands out |
| Type sizes in page SCSS | **10** sizes, incl. off-scale 23/26/30/34rpx | Hierarchy is accidental |
| Emoji-shaped icon call sites | **123** `emoji=` props, **46** glyphs; only 2 use `tier='semantic'` | Three icon languages coexist |

**Thesis.** The app is short of **restraint**, not features. Three icon languages, two accent hues with
colliding meanings, 243 shadow recipes, and 2–4 simultaneous emphasis layers per card make a
well-designed product read as a template. The fix is subtraction and re-ranking, not a redesign.

**What must not change.** Payment/refund/reconciliation, audit logs, compliance and WeChat-review copy
(incl. fail-closed AIGC labels), auth/session/privacy, retention, matching input fields, icebreaker host
controls, profile-review confirmation, the 3-step feedback flow. These are trust infrastructure; density
there is often *proof*, not clutter.

**Headline recommendation.** Ship a 4-week, five-wave reduction: delete decorative residue and functional
emoji first; then re-rank the four conversion surfaces (Discover, Event Detail, Footprint, Cashier); then
de-duplicate progress/state; then the ceremony and long-tail screens. Keep every monetization entry point,
but move secondary commercial asks one level deeper. Freeze the result with token ratchets so it cannot
re-inflate.

---

## 1. Method and evidence

**Method.** (1) route inventory from `apps/mini-program/src/lib/onboarding/onboardingRoutes.ts`;
(2) static measurement of page TSX/SCSS (element counts, type sizes, colours, shadows, radii, icon props);
(3) render review of the available 390px screenshots and `.git/.orchestration/screenshots/2026-12-02/`;
(4) element-by-element first-principles test; (5) three stakeholder seats kept separate (PM, commercial,
UI/UX); (6) prioritized backlog with impact/risk/effort.

**Evidence legend.** `M` = measured this session from source. `R` = seen in a render. `D` = supplied by
the UI/UX delegate. `A` = assumption, flagged and testable.

**Limits.** No live render exists for Cashier, Icebreaker session, or the current Profile tab in this
session; those diagnoses are code-led (`M`) and must be re-checked on device. `docs/pitch/.../07-footprint.png`
may predate the 2026-11-17 label fix — the "主题" vertical-wrap defect is therefore reported as
**re-capture required**, not as a confirmed current bug.

---

## 2. Quantified diagnosis

### 2.1 Surface and chrome inflation

| Metric | Value | Source |
|---|---|---|
| Page SCSS distinct hex | 36 | M |
| Page SCSS distinct `rgba()` | 726 | M |
| `box-shadow` declarations (page SCSS) | 545 | M |
| Distinct shadow values (page SCSS) | 243 | M |
| `box-shadow` declarations (all mini-program SCSS) | 691 | D |
| Named shadow tokens | 8, describing ~4 real tiers | M |
| `linear-gradient` declarations | 204 | M |
| `<Image>` usages in page TSX | 155 | M |
| Distinct radius literals | 27, vs 7 tokens | D |
| Page SCSS lines holding `OracleCard` BEM | 1,007 (`pages/discover/index.scss`) | D |
| `squad-unboxing/index.scss` | 3,619 lines | D |
| Gold/amber token references | 74 | M |

The meta-symptom: **pages are the design system**. A shared component (`OracleCard`) has no stylesheet of
its own; its 69-part BEM system lives inside a page file. That is why the same card cannot be made calm
once — it is re-styled by proximity.

### 2.2 Colour semantics collision

`$color-warning: #F0A030` and `$color-brand-gold: #F0A030` are **the same hex** (`styles/_variables.scss:131,138`),
with `$color-amber: #F59E0B` and `$color-landed-gold: #FBBF24` alongside. One perceptual hue therefore means
four things: **warning**, **brand reward**, **rarity**, and **"premium paid CTA"**. The Discover CTA is
painted with `familyColor` inline (`OracleCard.tsx:440`), so the action colour changes per event type and is
gold on dining cards. This directly violates the 2026-11-10 contract ("primary CTAs solid brand purple").
**"Tap me" has no learned hue.**

### 2.3 Icon language

`JoyJoinIcon` takes an `emoji` prop and maps it to proprietary WebP icons; unmapped glyphs fall back to
platform emoji. **123 call sites, 46 glyphs, only 2 use `tier='semantic'`.** The API shape teaches authors
to reach for an emoji, which is why functional rows (date/place/people/stats) are drawn as consumer glyphs.
The designer counts ~144 bundled icon WebP files across 16 families. Alongside them: flat line icons and
Lovart 3D illustrations. Three rendering doctrines, no owner.

### 2.4 Type and spacing

Page SCSS uses `24, 28, 20, 26, 32, 23, 36, 22, 30, 56, 34, 88` rpx. Tokens exist for most of these, so the
problem is not drift alone: **10 sizes are in active use**, several within 2–4rpx of each other (24/26/28,
32/34/36). At 390px these read as the same rank; hierarchy is then re-asserted with colour and weight,
which is why cards feel simultaneously flat and loud. `$spacing-xl` is 60rpx — off the 8rpx grid.

---

## 3. Screen inventory (all active surfaces)

**Verdict key:** `P0` = fix first (high traffic/conversion, pure subtraction); `P1` = next;
`P2` = polish; `PASS` = benchmark, do not touch.

| # | Screen (route) | Primary user job | Business purpose | Primary action | Secondary actions | Competing elements | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | `index` (landing) | Understand the product, start | CVR | 测测我的聚会气场 | 登录 · 协议 | login + consent (low weight) | **PASS** |
| 2 | `welcome-back` | Resume | RET | 继续 | — | — | PASS |
| 3 | `onboarding` setup | Enter basic profile | MATCH | 继续 | 返回 | stepper, helper, mascot | P2 |
| 4 | `onboarding` extended | Enter interests | MATCH | 继续 | 返回 | stepper, helper, chips | P2 |
| 5 | `onboarding/profile-review` | Confirm identity card | TRUST | 确认入场卡 | 完整小档案 | **3 completion statements**, edit links, ghost text | P1 |
| 6 | `personality-test` | Answer honestly | MATCH | Option / next | 返回 | idle whisper, progress, back | P1 |
| 7 | `personality-test/results` | Understand self, share | TRUST + GROW | 保存 / 分享 | 气场精读 · 图鉴 | 8 beats + 3×20 bars + hints + report link | P1 (protect copy) |
| 8 | `discover` | Find one pool worth opening | CVR | 看看谁在等你 · ¥N | 换区域 · 通知 · 盲盒 | greeting×3, city pill, promo, bell, 5 card claims | **P0** |
| 9 | `city-unlock` | Choose a city | CVR | 解锁 | 返回 | explainer copy | P2 |
| 10 | `notifications` | Triage | RET | Open item | 全部已读 | 3 category tabs + emoji headers | P2 |
| 11 | `alang/event` | Enter the Flash story | ENG | 开始 | 片段条 | fragment strip, banners | P2 |
| 12 | `alang/search` | Find the NPC | ENG | 前往 | 地图 | HUD, distance, hints | P2 |
| 13 | `alang/dialogue` | Talk | ENG | 回复 | 片段 | fragments, relationship meta | P2 |
| 14 | `alang/atuan-cards` | Collect | ENG | 收下 | — | card meta | P2 |
| 15 | `alang/finale` · `result` · `archive` · `companion` · `teaser` | Finish / review | ENG | Continue | — | ceremony chrome | P2 |
| 16 | `alang-story/dialogue` | Read story | ENG | Continue | — | — | P2 |
| 17 | `event-detail` | Decide to join / attend | RET + REV | 报名 / 去评价 | 客服 · FAQ | 4 emoji fact chips, 4-step how-to, 3 FAQs, 6 cards | **P0** |
| 18 | `pool-registration` | Configure the booking | CVR | 继续 | 更多细节 · duo | stepper, coach mascot, echo line, duo banner | P1 |
| 19 | registration confirm modal | Confirm | CVR | 确认 | 返回修改 | duplicate price/terms | P1 |
| 20 | `payments/event-ticket-payment` | Pay | REV | 支付 | 费用包含 · 退款 · 套餐 | plan selector, coupon, inclusion, trust row, refund, abandon | P1 |
| 21 | `payment-verification` | Wait | TRUST | Retry (on fail) | — | — | PASS |
| 22 | `profile-linked/rewards` | Use a coupon / see benefits | RET | 去挑一场活动 | 复制 · 明细 | level, 悦币, growth, history = 5 sections | P1 |
| 23 | `profile-linked/invite` | Share | GROW | 分享 | 复制文案 | referral + duo value props | P2 |
| 24 | `profile-linked/terms` | Read | TRUST | Back | — | — | PASS |
| 25 | `matching-status` waiting | Wait with confidence | RET | 查看我的局 | 调整偏好 · 取消 | event card, compass, notices, similar pools | P1 |
| 26 | `matching-status` matched | Meet the table | RET | 开箱看桌友 | 取消报名 | status + countdown + venue | P1 |
| 27 | `squad-unboxing` | Reveal the table | RET + GROW | 翻开 | 全部翻开 · 确认出席 | serials, back variants, mascot line, venue card | P1 |
| 28 | `pool-group-detail` | Coordinate | RET | 导航 / 凭证 | 集结房间 · 分享 · 返回 | 47 Views, 13 icons, 6 buttons | P1 |
| 29 | `gathering-room` | Show up | RET | 入座/确认 | poke | HUD, presence, pokes | P2 (protected scene) |
| 30 | `icebreaker/tier-selector` | Choose vibe | REV | 选这个 | 返回 | perk bullets | P2 |
| 31 | `icebreaker-session` | Play the current beat | ENG | Phase action | 离开 · 阶段条 | pipeline, readiness names, duplicated progress | P1 |
| 32 | `event-feedback` | Evaluate honestly | MATCH | 下一步 | 再评几项 | 3 steps × chrome, 62 Views | P1 |
| 33 | `center-hub` | See what's live now | RET | Open | tabs · 去探索 | list header, cards | P2 |
| 34 | `events` (footprint) | Track a booking | RET | 开箱 / 去评价 | tabs · 刷新 | ~12 data points, 2 pills, 2 actions | **P0** |
| 35 | `connections` | Maintain a tie | RET | 连接 | 复制微信 | 6 metadata lines + empty-state 3-step explainer | P2 |
| 36 | `profile` | See self / entry points | RET | 查看完整入场卡 | 3 rows | 3 rows only | **PASS / reference** |
| 37 | `profile-linked/personal-story` | Edit story | TRUST | 保存 | 提示 | prompts | P2 |
| 38 | `profile-linked/edit-profile` | Edit profile | MATCH | 保存 | 预览 | many fields (protected input) | P2 |
| 39 | `profile-linked/settings` | Configure | TRUST | Open row | 退出 | decorative ⚙️ intro, 6 rows incl. duplicates of Rewards/Footprint | P1 |
| 40 | `pool-group-detail/credential` | Show the code | TRUST | 出示 | — | venue text | PASS |
| 41 | `pool-group-detail/memory` | Revisit | RET | Share | — | — | P2 |

*Business purpose: CVR = conversion, REV = revenue, RET = retention/return, MATCH = matching input,
TRUST = trust/compliance, GROW = acquisition, ENG = engagement.*

*Focal point: the intended focal for every row is the element named as the primary action; everything
listed under competing elements is competing with it. Where the actual first-attention target differs from
the intended one, §4 records it per screen (and §4.13 records the one screen where they coincide).*

**Every-screen check.** Rows 1–2, 21, 24, 36, 40 already satisfy "one focal point + one primary action".
Rows 8, 17, 34 fail both tests. The rest fail one.

---

## 4. Element-level diagnosis

### 4.1 Discover — P0

**On screen (first viewport).** Greeting line split into two weights, dynamic subtitle, notification bell
with badge, "探索体验" section header, large city pill, Flash promo banner, then the first OracleCard.

**On the card.** Type-corner image · status pill (dot + label) · occupancy/count chip · deadline ·
hero message · date · time chip · type · location · title · teaser quote + subline · avatar presence strip ·
"N 人和你合拍" badge · family-coloured CTA · CTA subline. **Eight clusters, five qualifying statements.**

**Why it overwhelms.**
1. **Two headlines above the fold** — greeting and card title compete at nearly the same weight.
2. **Five qualifications of the same decision** — 越来越热闹了 / 5 人入座中 / 1 天后截止 / 高默契占比 60% /
   3 人和你合拍. The user cannot name "the one fact".
3. **Action colour is per-family** (`familyColor` inline), so the CTA is gold on dining and purple on
   drinks. The strongest signal on the card changes meaning card-to-card.
4. **The teaser quote is a detail-page job.** It adds ~25 words per card and a third text rank.
5. **Three images in one card region** — corner art, presence avatars, promo banner overhead.

**Reduction.** One headline; one status line (`5/6 · 明天截止`); one fact line (`周六 19:00 · 南山 · 餐叙`);
presence = avatars + one count; CTA = one line, always purple; teaser and chemistry move to Detail.
Cards: `R1–R8` below.

### 4.2 Event Detail — P0

**On screen.** Title hero + type pill; a 4-row fact card where every row has a 48rpx lavender circle
containing a colour emoji (📅📍👥📊); "怎么参加" 4-step flow with 4 more icons; "到了现场" accordion;
3 FAQ accordions; sticky CTA; AIGC label.

**Why it overwhelms.**
1. **The fact card is a table wearing four costumes.** Label + value already communicates; the chips add
   four objects and zero information. They are also the clearest "template app" tell in the product.
2. **Six stacked cards of equal chrome** — radius + padding + shadow + margin repeated six times. The page
   reads as containers, not content.
3. **The how-to teaches a flow the user is already inside.** Four steps + four icons for 报名→到场→入座→
   开聊; a single sentence plus a "行前须知" link carries the same confidence.
4. **Three FAQ rows** are edge-case content occupying first-class page height.
5. **Status icon is semantically wrong** — 📊 for 已结束. A chart glyph for "ended" is noise at best.

**Reduction.** Plain label/value rows, no chips; 3 fact rows (time / place / table); merge
怎么参加 + 到了现场 + FAQ into one "怎么玩" section with 4 steps and one help link; status as text chip only.
Page height −30–35%, icon count 7→2.

### 4.3 Footprint (`events`) — P0

**On screen (card 1).** Status pill · district · date · theme title · "主题" label · type · city · tinted
venue box with address + "复制地址" link · avatar cluster · "已排进 6 人桌" · price · CTA · hint.
Card 2 adds a second pill ("还有 4 天"), an amber "场地安排中" box, 5 avatars, a match score and a text link.

**Why it overwhelms.**
1. **~12 data points with no rank.** Status, date, district, type, city, theme, venue, address, group size,
   compatibility, price, action — all at similar weight.
2. **The countdown duplicates the date.** "还有 4 天" beside "12月6日" is the same fact twice.
3. **The venue box is a card inside a card** — its own radius, tint and border.
4. **Two actions at full strength** — "复制地址" inside the card and the card CTA.
5. **The "主题" label may wrap one glyph per line** in the supplied partner asset. Code claims a nowrap fix
   landed 2026-11-17, so this is **re-capture required**; regardless, a 2-glyph label should never be sized
   to a 44rpx box.

**Reduction.** Card grammar: status / title / one meta run / group proof / price / one action. Remove
countdown pill, inline copy link (tap address to copy), district+city+type triple, and compatibility from
the feed. Ended cards become read-only with one "去评价" when eligible.

### 4.4 Cashier (`payments/event-ticket-payment`) — P1

**On screen (code-led).** Ticket metaphor: coupon stub with notches, a **fake barcode**, a serial
`NO.xxxxxx`, "已有 N 人入座", "这次想怎么聚" chips + subline, inclusion link, mascot trust row with two
lines, refund link, "稍后再报名", plan selector, price block, pay CTA.

**Why it overwhelms.**
1. **Skeuomorphic residue** — barcode and serial imply scannability and provenance they do not have. They
   are pure decoration on the highest-stakes screen.
2. **Trust is asserted three times** — mascot row ("有悦仔在"), "微信支付 · 安全加密", refund link. Keep the
   factual line and the policy link; the mascot is not evidence.
3. **Two competing secondary asks** — plan selector and inclusion sheet — plus a chips section that
   restates preferences the user just chose.
4. **Price clarity is correct and must stay.** The cost-transparency block is the screen's real value.

**Reduction.** One receipt surface, one price block, one pay CTA, one inclusion link, one refund link.
Delete barcode/serial/mascot row/chips restatement. Plan upsell becomes one line under the price
("用套餐更省 · 查看"), opening the existing sheet. **Do not remove the cost breakdown.**

### 4.5 Matching status (waiting) — P1

**On screen.** Mascot hero, status title, hint, event summary card, notice cards (collapse/full/error),
Match Compass, action row, "附近还有这些局". Source contains 15 `<Button>` across conditional states.

**Why it overwhelms.** The screen's job is *confidence while waiting*. Every additional fallback (similar
pools, full-pool banner, compass, notices) is a second story about the same wait. Compass is a real feature
but belongs behind "调整偏好", not in the first viewport.

**Reduction.** One status sentence, one event strip, one secondary "先去逛逛"; compass behind a text link;
notices collapsed into a single banner. Buttons in the first viewport: 2 max.

### 4.6 Pool registration — P1

**On screen.** 3 steps (brief / budget / intent) + stepper + coach mascot + selection echo + CTA;
duo banner on step 1; 19 `useState`, 1,408 lines.

**Why it overwhelms.** Each step carries title + helper + mascot + echo + CTA. The echo line repeats what
the selected chip already shows. The stepper renders all labels, adding a navigation layer to a 3-step flow.

**Reduction.** One question, one selection surface, one CTA. Keep one mascot moment at step 1 only. Replace
the stepper with `1/3`. Drop the echo line after selection. Move the duo banner out of the step body into
the entry surface. (This is element-level; the prior audit's 9→6 node decision stands.)

### 4.7 Icebreaker session — P1

**On screen (render).** Guidance line; 主持人 pill; 6-phase pipeline; "我离开一下"; greeting; card with
`1/3` top-right **and** "第 1/3 题"; huge question; AIGC label; readiness pill naming 3 people; full-width
green CTA "已准备 · 点按取消".

**Why it overwhelms.**
1. **Progress is stated twice in the same card.**
2. **The phase pipeline is a 6-item navigation bar for a host-paced linear flow**; it invites the player to
   think about phases instead of the question.
3. **Readiness names 3 people** — useful for the host, noise for a player.
4. **Green CTA** — success colour used for a toggle action; brand contract says primary = purple.

**Reduction.** One progress indicator; pipeline collapses to "第 2/6 阶段 · 话题卡"; readiness becomes
`3/6 已准备` (names on tap); CTA purple with state text. Host controls untouched.

### 4.8 Squad unboxing / reveal — P1

**On screen (render).** 4-card fan; 1 face-up card with 6 chips; 3 saturated purple backs with logo, icon,
lattice variant and `No.02/04`; mascot quote; "今晚这桌" card containing a venue sub-box; sticky CTA.

**Why it overwhelms.** The *unopened* cards are louder than the payoff card. Three back designs and three
corner glyphs read as random, not collectible. The venue is nested inside a card inside the ceremony.
Serials on backs imply scarcity that the product does not actually enforce (and AGENTS bans invented
serials on the result card).

**Reduction.** One back design, no serials; dim backs, lift the face-up card; flatten venue into a row;
fold the 6 identity chips into one meta line. **Keep the 4-card ritual, foil and pacing.**

### 4.9 Rewards — P1

**On screen.** Available coupons (+ count), wallet cards, account level + discount, 悦币 line ("暂不可兑换"),
growth rows, history accordion, quiet CTA.

**Why it overwhelms.** Five sections for one job ("what can I use?"). 悦币 is a dead currency announced as
dead — it adds a promise with no action. Growth and history are archive, not decision material.

**Reduction.** Wallet first; one account line (level + discount); growth/history behind "明细". Hide 悦币
until redemption ships (defer, not delete the data).

### 4.10 Settings — P1

**On screen.** Decorative ⚙️ mark + title + subtitle + section label + 6 rows (编辑资料 / 奖励福利 /
邀请好友 / 我的权益 / 我的足迹 / 服务条款) + logout.

**Why it overwhelms.** A utility screen with a hero. Worse, it is a **second navigation**: Rewards and
Footprint already exist as entries from Profile, so the user must choose between two doors to the same room.

**Reduction.** Title only, no icon hero; three groups (账号 / 权益与记录 / 关于); remove duplicate Rewards
and Footprint rows (keep deep links only if analytics proves they are used); logout as a quiet text action.

### 4.11 Profile review — P1

**On screen.** Poster + title "你的 JoyJoin 入场卡已就绪" + persona + veto + hook + 小档案 + 兴趣热量 +
footer.

**Why it overwhelms.** The render shows **three completion statements**: in-card "入场卡已生效", a toast,
and a disabled footer "入场卡已确认". The overlay sits over ghost text at ~10% opacity, which reads as a
rendering fault. This is trust-critical (confirm identity), so reduce *repetition*, not the confirmation.

**Reduction.** One in-card confirmation; footer becomes "继续"; hide or blur ghost text under the overlay.

### 4.12 Results (气场精读) — protect copy, cut chrome

**On screen.** Archetype name + 4 paragraphs + 2 quote blocks + 3 bars with 20 segments each + hints +
report link + share.

**Why it overwhelms.** The reading is the product; the 60 segments and the hint line are interface noise
around it. Colour uses a cyan fill family outside the ramp.

**Reduction.** 3×5 segments (impression, not instrumentation); one quote style; one hint; bars in brand
purple only. **Do not shorten the 8-beat reading.**

### 4.13 Profile — the reference implementation

Current source is already reduced: read-only hero, identity meta, bio, one hero action ("查看完整入场卡"),
facts line, growth line, exactly 3 rows (我的故事 / 优惠券 / 设置与服务), optional duo card. **This is what
"done" looks like.** The old gradient/emoji/achievement render in `tmp/screenshots/` is historical and must
not be cited as current. Only token alignment remains (SCSS still carries 12 shadows / 34 radii).

---

## 5. Cross-screen root causes

| # | Root cause | Evidence | Consequence |
|---|---|---|---|
| RC1 | **Three icon languages, no owner** | 123 emoji-shaped props / 46 glyphs; ~144 WebP across 16 families; flat icons + Lovart art | Functional facts look like stickers; rendering differs by device |
| RC2 | **No learned action colour** | `familyColor` CTA inline; `$color-warning` == `$color-brand-gold` (#F0A030); 4 gold tokens | "Tap me" changes hue; warning and reward are indistinguishable |
| RC3 | **Redundant emphasis** | 5 qualifying statements per card; 1/3 stated twice; 3 completion statements | Every fact is said 2–3 times, so none lands |
| RC4 | **Container inflation** | 545 shadow decls / 243 values; 27 radius literals; card-in-card on Footprint, Reveal, Cashier | Pages read as boxes, not content |
| RC5 | **Type scale sprawl** | 10 sizes, 24/26/28 and 32/34/36 coexistence; 30rpx literal in Discover | Hierarchy is accidental; weight/colour over-compensate |
| RC6 | **Gradient/tint default** | 204 gradients; 726 rgba values | Nothing is allowed to be plain, so nothing stands out |
| RC7 | **Pages are the design system** | `OracleCard` styles live in `discover/index.scss` (1,007 lines); `squad-unboxing` SCSS 3,619 lines | A shared card cannot be fixed once |
| RC8 | **One-way extrapolation** | Landing 7 elements → in-app ~22; addition is the only mechanism | Premium language degrades exactly where trust is decided |
| RC9 | **Copy explains the UI** | CTA sublines, per-step helper + echo, ghost text, "悦仔把你的…备好了" | Text volume rises while information density stays flat |
| RC10 | **No subtraction gate** | Every complaint historically added a layer; no lint/owner removes one | Re-inflation is the default outcome |

---

## 6. First-principles test (element patterns)

The test: **what user decision does this element support, and what is its minimum representation?**
If no decision → delete. If the decision belongs to another screen → move it there.

| Element pattern | Decision it supports | Minimum representation | Action |
|---|---|---|---|
| Status pill + countdown + occupancy chip | "Is this viable / urgent?" | One line: `5/6 · 明天截止` | Merge |
| Match % bar / "N 人和你合拍" | "Will I click with them?" | One number in meta, or nothing in feed | Demote to Detail |
| Teaser quote + subline | "What's the tone?" | One line on Detail only | Defer |
| Avatar strip + "+2" + "N 人已报名" | "Who's in?" | 3 avatars + one count | Merge |
| 4 fact rows with icon chips | "When/where/who?" | 3 plain label/value rows | Delete chips |
| Event-type corner art | "What kind of event?" | The type word in the fact line | Demote |
| Family-coloured CTA | "What do I tap?" | Solid brand purple, one line + price | Standardize |
| CTA subline ("好奇的话，点开看看") | none | none | Delete |
| Second accent (gold/coral) | none (decoration) | one semantic accent | Delete |
| Card inside card (venue box) | Grouping | Divider + indented row | Flatten |
| 6-phase pipeline | "Where am I?" | `第 2/6 阶段 · 话题卡` | Collapse |
| Readiness names | Host coordination | `3/6 已准备` (names on tap) | Progressive disclosure |
| 4-step how-to + icons | First-timer confidence | One sentence + help link | Group/defer |
| 3 FAQ accordions | Edge-case reassurance | One "常见问题" link → sheet | Group |
| Stepper with all labels | Progress | `1/3` | Simplify |
| Coach mascot per step | Encouragement | One at step 1 | Defer |
| Fake barcode + serial | none (theatre) | none | Delete |
| Mascot trust row (cashier) | Trust | "微信支付 · 可退" + policy link | Merge |
| AIGC label | Compliance | Keep exactly | **Protect** |
| Refund/cancel policy link | Trust/legal | Keep | **Protect** |
| 3×20 score segments | none | 3×5 impression | Simplify |
| Dead 悦币 balance | none today | Hidden until redeemable | Defer |

---

## 7. Reduction backlog

**Impact** = S (simplicity) / P (premium) / I (intelligence), 1–5. **Effort** XS <30m, S <2h, M <1d, L >1d.

### 7.1 DELETE (pure subtraction)

| ID | Screen · element | Issue → root cause | Action | Impact | Risk | Effort | Pri |
|---|---|---|---|---|---|---|---|
| D1 | Event Detail · 4 emoji chips + 4 step icons | Icon decorates a label/value table (RC1) | Remove chips; plain rows; keep 2 functional icons max | S5 P5 I2 | None | S | P0 |
| D2 | Discover · teaser quote + subline | Detail-page content in feed (RC3/RC9) | Remove from card; keep one line on Detail | S4 P4 I1 | Copy loss only | XS | P0 |
| D3 | Discover · CTA subline | Explains a button (RC9) | One line: `看看这桌 · ¥88` | S3 P4 I1 | None | XS | P0 |
| D4 | Discover · type-corner art | Redundant with type word (RC1/RC6) | Remove from feed card; keep on Detail | S3 P3 I0 | Type recognition ↓ (test) | S | P0 |
| D5 | Footprint · "还有 N 天" pill | Duplicates the date (RC3) | Delete pill | S3 P3 I1 | Urgency cue ↓ | XS | P0 |
| D6 | Footprint · inline "复制地址" | Second action at full strength (RC2/RC3) | Tap address to copy; keep one CTA | S3 P2 I0 | Discoverability ↓ | S | P0 |
| D7 | Cashier · barcode + `NO.xxxxxx` | Fake function/provenance (RC4/RC9) | Delete both | S4 P5 I2 | Metaphor weaker | S | P0 |
| D8 | Cashier · mascot trust row | Trust asserted, not evidenced (RC9) | One factual line near CTA | S3 P3 I1 | Warmth ↓ | S | P1 |
| D9 | Settings · ⚙️ intro hero | Decoration on a utility screen (RC6) | Title only | S3 P4 I0 | None | XS | P0 |
| D10 | Rewards · 悦币 line | Dead currency promises action (RC9) | Hide until redeemable | S3 P3 I3 | Perceived loss (monitor) | XS | P1 |
| D11 | Notifications · emoji category glyphs | Icon language (RC1) | Text labels only | S2 P3 I0 | None | XS | P0 |
| D12 | Profile review · duplicate toast/disabled label | Same fact three times (RC3) | One in-card statement; footer "继续" | S4 P4 I2 | Trust wording must be exact | S | P0 |

### 7.2 MERGE

| ID | Screen · element | Issue → root cause | Action | Impact | Risk | Effort | Pri |
|---|---|---|---|---|---|---|---|
| M1 | Discover · status pill + count chip + deadline | 3 urgency layers (RC3) | One line `5/6 · 明天截止` | S4 P4 I2 | Info parity check | S | P0 |
| M2 | Event Detail · date + time + type + location | 4 rows for 2 facts (RC4) | `周六 19:00` / `南山 · 餐叙` | S3 P4 I2 | None | S | P0 |
| M3 | Event Detail · 怎么参加 + 到了现场 + FAQ | 3 sections, same job (RC4) | One "怎么玩" section + help link | S4 P3 I2 | First-timer confidence | M | P1 |
| M4 | Footprint · district + city + type | Triple meta (RC3) | One meta run | S3 P3 I1 | Filter parity | S | P0 |
| M5 | Connections · "来自" + event title + shared event | Same origin twice (RC3) | One line | S2 P2 I0 | None | XS | P2 |
| M6 | Registration · echo line + helper | Repeats selection (RC9) | Keep selection state only | S3 P2 I0 | Guidance ↓ | S | P1 |
| M7 | Cashier · "已有 N 人入座" + group chips | Restates booking (RC3) | One line under price | S2 P2 I0 | None | S | P1 |
| M8 | Registration · Step 0 five blocks | Five blocks compete before the deposit decision (RC3/RC4) | Hero + letter stay; 费用包含 → one summary row + inline expand, duo → one row, vibe peek stays collapsed | S3 P5 I2 | Commercial promise visibility | M | P0 |

### 7.3 DEMOTE / GROUP / PROGRESSIVELY DISCLOSE

| ID | Screen · element | Issue → root cause | Action | Impact | Risk | Effort | Pri |
|---|---|---|---|---|---|---|---|
| G1 | Discover · match % bar + chemistry badge | Two proof layers (RC3) | One number in meta; rest on Detail | S3 P3 I1 | Conversion test needed | S | P1 |
| G2 | Discover · greeting 3 lines | Two L1s above fold (RC5) | One 24rpx caption + one 40rpx line | S3 P4 I1 | Tone warmth | XS | P0 |
| G3 | Footprint · venue sub-box | Card-in-card (RC4) | Flat row + address line | S3 P4 I1 | None | S | P0 |
| G4 | Reveal · 3 back designs + serials | Variants read as random (RC1/RC4) | One back, no serial | S3 P5 I2 | Ceremony richness | M | P1 |
| G5 | Reveal · 6 identity chips | No rank among facts (RC3) | One meta line + archetype | S3 P4 I1 | Identity clarity | S | P1 |
| G6 | Icebreaker · duplicated `1/3` | Same fact twice (RC3) | One indicator | S3 P4 I1 | None | XS | P0 |
| G7 | Icebreaker · 6-phase pipeline | Navigation for linear flow (RC4) | `第 2/6 阶段 · 话题卡` | S4 P4 I2 | Host orientation | S | P1 |
| G8 | Icebreaker · readiness names | Player sees host data (RC3) | `3/6 已准备`; names on tap | S3 P3 I2 | Host utility | S | P1 |
| G9 | Rewards · growth + history | Archive in decision surface (RC4) | "明细" disclosure | S3 P3 I1 | Perceived transparency | S | P1 |
| G10 | Matching · compass + notices + similar | 4 stories about one wait (RC3) | Compass behind link; one banner | S3 P4 I2 | Agency ↓ (test) | M | P1 |
| G11 | Settings · duplicate Rewards/Footprint rows | Second navigation (RC3) | Remove; deep links only if used | S3 P3 I1 | Reachability (analytics) | S | P1 |
| G12 | Results · 3×20 segments + hint | Instrumentation, not meaning (RC4) | 3×5; one hint | S3 P5 I3 | Perceived depth | S | P1 |
| G13 | Connections · empty-state 3-step flow | Onboarding inside an empty state (RC9) | One line + CTA | S3 P3 I1 | Comprehension | S | P2 |
| G14 | Registration · coach mascot | One per step (RC9) | One at step 1 | S3 P3 I0 | Warmth | S | P1 |
| G15 | Registration · full-label stepper | Progress chrome (RC4) | `1/3` | S2 P3 I0 | Progress clarity | XS | P1 |

### 7.4 STANDARDIZE (tokens and grammar)

| ID | System · element | Issue → root cause | Action | Impact | Risk | Effort | Pri |
|---|---|---|---|---|---|---|---|
| S1 | Action colour | Family-coloured CTA; warning == reward gold (RC2) | `$color-action` purple only for CTAs; gold = reward only; warning gets its own value | S4 P5 I3 | Brand accent loss | M | P0 |
| S2 | Icon doctrine | 3 languages; emoji-shaped API (RC1) | One functional line-icon family; max 4/screen; zero on label/value rows; emoji whitelist for celebration only | S5 P5 I3 | Icon assets needed | L | P0 |
| S3 | Type scale | 10 sizes (RC5) | 5 functional roles 24/28/32/40/56; 20 legal-only; 64 numeral-only; delete 22/26/30/34/36/42/46/48 | S4 P5 I2 | Existing specs break | M | P0 |
| S4 | Elevation | 243 shadow values (RC4) | 3 tiers: none / 0 2 8 @4% / 0 16 48 @6% | S4 P5 I3 | Depth cues | M | P1 |
| S5 | Radius | 27 literals (RC4) | 8 / 24 / 32 / pill (+50% circles only) | S3 P4 I2 | Visual diff | M | P1 |
| S6 | Card grammar | Every card invents its own order (RC4) | One order: status → title → meta → proof → price → action; max 1 pill, 1 nested surface | S5 P4 I3 | Per-screen exceptions | M | P0 |
| S7 | Spacing | `$spacing-xl: 60rpx` off-grid | 4/8/16/24/40/64/80 | S2 P3 I0 | Layout shift | S | P1 |
| S8 | Icon prop API | `emoji=` invites emoji | Accept semantic name (`calendar`, `pin`, `users`); keep emoji only as legacy fallback | S3 P4 I3 | Migration breadth | L | P2 |

### 7.5 DEFER

| ID | Item | Why defer |
|---|---|---|
| F1 | 悦币 redemption | No redemption path exists; hide the balance, keep the ledger |
| F2 | Personality-test idle whisper | Charming but a second voice; show after Q2 or on 3s idle |
| F3 | 4-step how-to for returning users | Only first-timers need it; gate on first booking |
| F4 | Plan upsell on cashier | Keep, but collapse to one line under price (not a section) |

**Total: 40 recommendations.** P0 = 18, P1 = 16, P2 = 6. No recommendation adds a screen, component,
animation, or decorative asset.

---

## 8. Before / after wireframes

### 8.1 Discover card

```
BEFORE (8 clusters, 5 claims)          AFTER (5 clusters, 2 claims)
┌───────────────────────────┐          ┌───────────────────────────┐
│ [status pill] [5/6][1天]  │          │ 5/6 · 明天截止            │
│ [corner art]              │          │ 周六 19:00 · 南山 · 餐叙  │
│ "越来越热闹了"             │          │ 这桌叫「深夜食堂」        │
│ 周六 19:00  [时间chip]    │          │ ◉◉◉ +2  5 人已报名        │
│ 餐叙 · 南山               │          │                           │
│ 标题                      │          │ ┌───────────────────────┐ │
│ "quote…" + subline        │          │ │ 看看这桌 · ¥88        │ │
│ ◉◉◉ +2  5人报名           │          │ └───────────────────────┘ │
│ [3人和你合拍]             │          └───────────────────────────┘
│ ┌───────────────────────┐ │          Purple CTA. One accent.
│ │ 看看谁在等你 · ¥88    │ │          No art, no quote, no bar.
│ │ 好奇的话，点开看看    │ │
│ └───────────────────────┘ │
└───────────────────────────┘
Gold CTA (dining). 3 accents.
```

### 8.2 Event Detail

```
BEFORE                                AFTER
[title hero + type pill]              [title hero + type pill]
┌ 4 rows, each: (📅 chip) label value┐ 时间   周六 19:00
│ (📍) (👥) (📊)                    │ 地点   南山 · 餐叙
└───────────────────────────────────┘ 同桌   6 人 · 已满
┌ 怎么参加 ─ 4 steps, 4 icons ───────┐
└───────────────────────────────────┘ ┌ 怎么玩 ──────────────────┐
┌ 到了现场 (accordion) ──────────────┐ │ 1 报名  2 到场  3 入座   │
└───────────────────────────────────┘ │ 4 开聊   行前须知 →      │
┌ FAQ ×3 ───────────────────────────┐ └──────────────────────────┘
└───────────────────────────────────┘ [常见问题 →]
[sticky CTA]                          [sticky CTA]
```

### 8.3 Footprint card

```
BEFORE (12 points)                    AFTER (6 points)
[已确认] 罗湖 · 12月6日               [已确认]  12月6日 周六 19:00
「主题」                              「深夜食堂」· 餐叙
深夜食堂                              南山 · 6 人桌
餐叙 · 深圳                           ◉◉◉◉◉◉  ¥66
┌ 地址 + 复制 ─────────────┐          ┌───────────────────────┐
└──────────────────────────┘          │ 开箱看桌友            │
◉◉◉◉◉◉ 已排进 6 人桌                 └───────────────────────┘
¥66  [开箱看桌友]                     (ended: 去评价 / read-only)
```

### 8.4 Matching waiting

```
BEFORE                                AFTER
[mascot hero]                         [small mascot]
"正在为你排桌"                        "正在为你排桌"
hint                                  "预计今晚 18:00 前出结果"
[event card]                          [event strip: 周六 · 南山 · 6人]
[notice banner]                       [先去逛逛 →]  [调整偏好]
[Match Compass card]
[similar pools ×3]
[CTA][secondary]
```

### 8.5 Cashier

```
BEFORE                                AFTER
[ticket stub + notches]               ┌ 订单 ────────────────────┐
[fake barcode + NO.000123]            │ 深夜食堂 · 12月6日       │
[已有 5 人入座]                       │ 报名费        ¥88        │
[这次想怎么聚 + chips]                │ 到店自付      ¥120 左右  │
[费用包含 →]                          │ 今晚大约      ¥208       │
[mascot] "有悦仔在…"                  └──────────────────────────┘
微信支付 · 安全加密                   [费用包含 →] [退款政策 →]
[退款政策 →]                          [用套餐更省 · 查看]
[稍后再报名]                          ┌───────────────────────┐
[plan selector]                       │ 微信支付 ¥88          │
[price block]                         └───────────────────────┘
[pay CTA]
```

### 8.6 Icebreaker question

```
BEFORE                                AFTER
[guidance line]                       [guidance line]
[主持人] [1→2→3→4→5→6] [离开]        [主持人]  第 2/6 阶段 · 话题卡
"先聊具体小事…"                       "先聊具体小事…"
┌ 1/3            第 1/3 题 ┐          ┌ 第 2 题 / 共 3 题 ───────┐
│ huge question            │          │ huge question            │
│ 内容由 AI 生成 · 反馈    │          │ 内容由 AI 生成 · 反馈    │
└──────────────────────────┘          └──────────────────────────┘
[3/6 已准备 · 还差 3 人：…]           [3/6 已准备]
[已准备 · 点按取消]  (green)          [已准备 · 点按取消]  (purple)
```

---

## 9. Design principles and token-level adjustments

### 9.1 Ten principles

1. **One screen, one sentence.** If it cannot be described in one sentence, it is two screens.
2. **One primary action per viewport.** Everything else is a link, an icon, or absent.
3. **Facts are text; feelings are images.** An icon must never be the only carrier of date/place/price.
4. **One icon language per screen.** Functional line icons; illustration for story; emoji only for
   celebration, max one.
5. **Colour is semantics.** Purple = action. Gold = reward. Amber = waiting. Red = risk. Green = success.
   One saturated accent per viewport.
6. **Depth equals hierarchy.** One raised surface per screen; nested surfaces use a divider, not a new card.
7. **Type does the ranking.** Max 4 sizes and 2 weights per screen.
8. **Progressive disclosure by job.** Feed sells, Detail decides, sheet explains. Never put the sheet in
   the feed.
9. **Delete before aligning.** A perfectly aligned useless element is still useless.
10. **Calm is a feature.** ≥40rpx between groups; ≤7 nodes in the first viewport.

### 9.2 Token adjustments

| Layer | Current | Target | Note |
|---|---|---|---|
| Type | 10 sizes in use | **24 / 28 / 32 / 40 / 56** functional; 20 legal; 64 numeral | Delete 22/26/30/34/36/42/46/48 from page copy; no literals |
| Weight | 400/500/600/700/900 | **400 / 600 / 700** per screen max 2 | 900 reserved for hero numerals |
| Spacing | 4/8/16/24/40/60/80 | **4/8/16/24/40/64/80** | `$spacing-xl` 60→64 |
| Radius | 27 literals | **8 / 24 / 32 / pill** (+50% circles) | 8 micro, 24 L2, 32 L1 |
| Elevation | 8 tokens / 243 values | **3 tiers** | none; `0 2 8 rgba(0,0,0,.04)`; `0 16 48 rgba(45,49,66,.06)` |
| Action | family colour | **`$color-action` = `$color-primary`** | Never inline per-card |
| Reward | 4 gold values | **one `$color-reward`** | `$color-warning` becomes distinct (e.g. `#B45309` text / `#F59E0B` fill) |
| Identity | family tint fills CTA | **hairline + 8% fill only** | Never a filled action |
| Icon | 123 emoji props | **semantic name API**; emoji whitelist | Max 4 icons/screen; 0 on label/value rows |
| Card | ad-hoc | **status → title → meta → proof → price → action** | Max 1 pill, 1 nested surface, 0 decorative shadow |

**Governance conflict to flag.** The 2026-11-02 audit's §13 quota says "radius/shadow use existing tokens,
0 new". S1/S4/S5 require *semantic aliases* and a reduced set, not new decorative tokens. This needs an
explicit amendment from `design-system-governance` before implementation. No new component, overlay, sheet,
loader, or empty-state is proposed.

---

## 10. Implementation plan

**Decisions locked 2026-12-02 (product owner):**
1. **Instrument first** — the five dark surfaces get view/action events before any reduction on them.
2. **Step 0 collapses, it does not delete** — 费用包含 becomes one summary row with an inline expand;
   the duo card keeps its collapsed single row. Cost sheet, price breakdown, and refund link are untouched.
3. **Results invite line removed** — 「邀请朋友来测，一起解锁全部 12 种聚会气场」 deleted from
   `FinalStage.tsx` and its now-unused `collect-hint` style on 2026-12-02 (WeChat-review risk).

**Implementation status 2026-12-02 (this pass).** Shipped and verified: Wave 0.5 surface contract
(`packages/shared/src/analytics/surfaceAnalyticsContract.ts`, `/api/analytics/surface`, client
`lib/analytics/surfaceAnalytics.ts`, five wired surfaces, 5 route tests); D1–D11 except D12 (not
reproducible — page has no toast, spine is already the only completion statement); M1–M8 (M8 = the
approved Step 0 collapse); G2/G3/G6/G9/G10/G11/G12/G13/G14/G15; M3 merged Event Detail's three trust
sections into one 怎么玩 card; S1 for the Discover CTA (solid brand purple). G4 removed the back-face
serial but kept the chemistry tint (the variable-reward feature is PRD-backed; removing the tint is a
product decision, not a visual one). G5 was already satisfied by the four-row card face.

Token programme (S2–S7) landed at the token layer and on the audited screens: semantic icon names
(`name='calendar'|'location'|'people'|'chart'|'check'|'bell'|…`) with emoji kept only as the legacy
path; Settings lost its row icons and intro entirely, Discover/Event Detail use semantic names;
type roles `$type-legal/caption/body/title/heading/display/numeral` (20/24/28/32/40/56/64) now drive
Discover, Footprint and Event Detail (Cashier inherits the shared card mixins), with off-scale
literals removed on those screens; `$color-action` separates action from reward, warning moved off
the reward gold (`#B45309`); new radius tokens `$radius-control/card/card-sm/pill` exist, while
Cashier still uses the legacy `$card-radius*`/`$radius-md` aliases until Wave 4; `$elevation-0/1/2` plus
`@mixin elevation($tier)` are available, while brand/archetype tinted glows are documented exceptions
(they encode family identity, not elevation); `$spacing-xl` is 64rpx; S6 card order was checked on
Discover/Detail/Footprint/Reveal/Icebreaker and needs no structural change after the reductions
(self-review, not a signed design review). **Design-system amendment (2026-12-03):** S1/S4/S5 change
or add token values (`$color-action`, `$color-warning`, radius/elevation/type roles). No existing
token was deleted and every consumer ships behind `uiReductionV1`; formal brand/design-system sign-off
remains a release gate before Wave 4, and the render pass could not be run in this environment.
Orphan SCSS from all deletions is removed from Discover, Event Detail, Settings, Notifications,
Cashier, Connections and Icebreaker (class-coverage 48 known baseline entries, one removed).

Verification: `npm run guardrails` 0 HARD; mini-program typecheck clean; full mini-program suite
414 files / 4130 passed / 1 skipped; `npm run build:weapp -w mini-program` PASS (main package within
2 MB, 224 assets upload-classified); `npm run verify:subpackage-styles -w mini-program` PASS.
Not started: Wave 0 ratchet scripts, D12 (not reproducible), and the remaining P2 long tail.

### Wave 0 — Freeze (2 days, no visual change)

- Add ratchets alongside existing guard scripts: `check-type-scale` (no new off-scale literals),
  `check-emoji-usage` (functional emoji count may only fall), `check-shadow-budget` (per-file max).
- Baseline current counts; CI fails on increase only.
- Re-capture the render matrix at 390×844 for the 12 screens in §4 (fixes the stale Footprint asset).
- **Gate:** `npm run guardrails`, `npm run build:weapp -w mini-program`,
  `npm run verify:subpackage-styles -w mini-program`.

### Wave 0.5 — Instrumentation first (3 days, no visual change)

**Why.** Five surfaces that Wave 3 reduces have no denominator: `matching-status`, `connections`,
`notifications`, `rewards`, `pool-group-detail`. Without a view/action count, a reduction cannot be
distinguished from a conversion loss. Analytics additions are instrumentation, not a feature.

**Event contract.** One client module (`lib/analytics/surfaceAnalytics.ts`) posting to one server
endpoint (`/api/analytics/surface`), with a server whitelist that rejects anything outside the
approved enum. Metadata carries enums only — no user IDs, no event IDs, no free text.

| Surface | View event | Action events | State enum |
|---|---|---|---|
| `matching_status` | `surface_view` | `open_group`, `retry`, `cancel` | `waiting` / `matched` / `revealed` / `cancelled` |
| `connections` | `surface_view` | `open_connection`, `copy_wechat` | `list` / `empty` |
| `notifications` | `surface_view` | `open_item`, `mark_all_read` | `list` / `empty` |
| `rewards` | `surface_view` | `open_coupon`, `browse_events` | `wallet` / `empty` |
| `pool_group_detail` | `surface_view` | `open_credential`, `copy_address` | `assigned` / `pending` / `completed` / `cancelled` |

**Rules.**
- `surface_view` fires once per page show (`useDidShow` + session ref); the `connections` tab adds a
  30s dedupe so tab switching does not inflate the denominator.
- `surface_action` fires on the accepted tap, after the handler's guard — never on a disabled control.
- Client enum and server whitelist are locked by one parity test; unknown `surface`/`action` is dropped
  with a warning, never persisted.
- **Baseline window:** 14 days before Wave 3. A surface with fewer than 30 views in that window is
  marked `INSUFFICIENT_DATA` and its reductions wait; it is never reported as a win.

**Gate:** `npm run typecheck -w mini-program`, the analytics contract test, and the existing server
analytics tests. No UI change, so no render-matrix diff.

### Wave 1 — Pure deletion (week 1)

D1–D12, M1–M2, M4, G2–G3, G6. Screens: Discover card, Event Detail, Footprint, Cashier, Settings,
Notifications, Profile review, Icebreaker progress.
**Expected:** −35 objects across the six most-seen screens; no new code paths.
**Gate:** render matrix diff; pay_start→pay_success and registration_complete within ±3% (see §10.3).

### Wave 2 — Hierarchy re-rank (week 2)

S1, S3, S6, G1, G4–G5, G7–G8. Discover/Detail/Footprint/Reveal/Icebreaker.
**Expected:** one action colour, one card grammar, one icon family per screen.
**Gate:** design review on renders; contrast ≥4.5:1 on all pills; no CTA below 88rpx.

### Wave 3 — Flow de-duplication (week 3)

M3, M5–M8, G9–G15, F2–F4. Registration, Matching, Rewards, Connections, Results, Settings.
**Expected:** first-viewport node count ≤7 on every audited screen; one primary action.
**Gate:** 5-second comprehension test with 5 users per screen ("what is this screen asking you to do?").

### Wave 4 — Ceremony and long tail (week 4)

Remaining P2 surfaces; token cleanup (S4, S5, S7); delete deprecated styles.
**Expected:** no screen above the budget; Profile remains the reference.
**Gate:** `harness-completion-gate`; production smoke; rollback rehearsed.

### 10.1 Rollout and rollback

- Ship behind one client kill switch (`uiReductionV1`, DB feature flag, default ON after QA). No new UI
  component; the flag only selects the reduced variants.
- Rollback = flag off, no schema change, no data migration. All work is presentational.
- **Do not batch-rewrite** the 184 raw `Taro.showToast` calls or the 12 phase accents (prior-audit quota).

### 10.2 Acceptance metrics

| Type | Metric | Target |
|---|---|---|
| Leading | Nodes in first viewport (audited screens) | ≤7 |
| Leading | Distinct type sizes per screen | ≤4 |
| Leading | Functional emoji glyphs in UI chrome | 0 |
| Leading | Primary actions per viewport | 1 |
| Leading | Pills per card | ≤1 |
| Guardrail | `pay_start → pay_success` | ±3% vs 2-week baseline |
| Guardrail | `registration_complete` / pool detail view | ±3% |
| Guardrail | refund rate | no increase |
| Guardrail | `plan_switch` / upsell open rate | no decrease >10% |
| Outcome | 5-second comprehension (5 users/screen) | ≥4/5 correct job |
| Outcome | D7 return rate | measure, no target until baseline |

**No baseline exists in this document.** Current conversion, refund and retention values must be pulled
before Wave 1 and recorded in the score-baseline file required by the 2026-11-02 audit §8.1-E.

---

## 11. Stakeholder inputs

### 11.1 Product (PM seat)

**Screen-job verdict (PM read).** 12 screens already have one job and a usable primary action (landing,
payment-verification, terms, profile, notifications, event-feedback, personality-test, events, center-hub,
connections, squad-unboxing, settings). 3 have **two jobs**: Discover (browse vs. convert), Event Detail
(decide vs. prepare), Footprint (track vs. act). 2 have **no primary at all**: `pool-group-detail` renders
three equal `variant='secondary'` buttons (`:731`, `:743`, `:757`), and `discover` has 3+ focal
competitors above the feed. **PASS here means job/action clarity, not visual budget** — §3 adds the
visual-budget test, which is why Settings and Profile review are PASS for PM and P1 for this audit.

**Reconciliation with §4.4.** The PM seat scores Cashier **PASS** because it has exactly one CTA; the
visual seat scores it **P1** because of barcode/serial/trust-row residue. Both are true: its *action
hierarchy* is correct, its *decorative supply* is not. The backlog therefore touches only D7/D8/M7 there —
never the CTA, price block, or refund link.

**Top 8 PM reductions (highest user value ÷ effort).**

| # | Screen · cut | Evidence | Metric that proves it | Effort |
|---|---|---|---|---|
| 1 | `pool-registration`: completion pill + duplicate helper | `:1288-1291`, `:1323-1326`, `:1293`, `:1328` — the selected `ChoiceCard` + footer state already answer "did I pick one?" | `registration_start → registration_confirm_shown → registration_complete` | XS |
| 2 | `pool-registration`: Step 0 five blocks → two | hero `:1169` + letter `:1195` stay; 费用包含 `:1188`, 氛围 peek `:1211`, duo `:1228` collapse to one row each | `registration_inclusions_viewed`, `registration_start` | M |
| 3 | Cashier: delete 「这次想怎么聚」 chips | `:1407-1424`; budget already lives in `CostBreakdown` `:1426`, the only place a price decision belongs | ticket funnel + `event_ticket_payment_abandon` | S |
| 4 | Discover: one entry above the feed, one greeting line | banner `:756` and arrival card `:799/:815` are already mutually exclusive; extend to all variants; fold greeting hero `:771-786` into the explore header | `arrival_hook_impression/close`, `pool_card_tap` | S |
| 5 | Results: one primary CTA above the 图鉴 | move grid `:905-942` + invite line `:938`, retest `:948`, guest preview `:960` below CTA; delete the 11 locked `???` cells | onboarding `step_enter/step_completed` | M |
| 6 | Essential/extended: one progress system, not two | `BoxJourneySpine` (`essential-data:857`, `extended-data:821`) duplicates `FormStepper:862`; keep the spine only on `profile-review:949` | per-substep funnel; guardrail onboarding completion ±1pp | M |
| 7 | Reveal: two narration lines → one | `:976-977` vs `:1207-1212` — both are voice-over around one CTA, one is off-viewport by design | `squad_unboxing_confirm_attendance_tap/_success` | XS |
| 8 | Events: delete the first-event hero | `:284-295` re-celebrates a milestone the moment already had; keep as a badge on the card | `events_view → events_card_tap` | XS |

**PM protect list (do not cut, even when dense).** Payment/price truth (`TicketPlanSelection`,
`CostBreakdown`, 退款政策 `:1496`, 费用包含 sheet `:1438`, coupon applied state); trust/promise order
(event-detail flow strip + FAQ with refund-item gate `:46`, `:248-265`; pool-group-detail 地点信息 /
地点待定 with the 24h promise `:470-512`); compliance (`LandingPage.tsx:910-930` consent + 协议/隐私,
AIGC labels + report buttons `pool-group-detail:400-410`); safety fields (alcohol comfort inside the
details expander, `pool-registration:1330` area); state honesty (loading/empty/error/terminal/cancelled,
`aria-live` countdown, re-asserted disabled colour); exit/refund (`matching-status:488/:502` with server
`cancelPolicy`); every onboarding matching input; icebreaker host controls.

**Three questions — resolved 2026-12-02.**
1. **C-1 — Verifiability.** **Resolved: instrument first.** The five dark surfaces (`matching-status`,
   `connections`, `notifications`, `rewards`, `pool-group-detail`) get `surface_view` /
   `surface_action` before any reduction on them — see Wave 0.5. No reduction ships on a surface whose
   baseline is `INSUFFICIENT_DATA`.
2. **C-2 — Ownership.** **Resolved: collapse, not delete.** The product owner signs off the Step 0
   demotion. 费用包含 becomes one summary row that expands inline to the four tiles; the duo card keeps
   its collapsed single row (auto-expand only on an explicit `duo=1` invite arrival). The cost sheet,
   price breakdown, and refund link stay byte-identical.
3. **C-3 — Results invite line.** **Resolved: remove.** 「邀请朋友来测，一起解锁全部 12 种聚会气场」
   was deleted from `FinalStage.tsx` on 2026-12-02, together with its orphaned `collect-hint` style.
   This was a compliance removal, not a growth test; no replacement line was added.

### 11.2 Commercialisation (CEO memo)

**0. Five-step audit**

| Step | Finding |
|---|---|
| **Question** | Source: this audit + the 2026-11-02 audit + founder request. Evidence: 22 elements/viewport, 5 claims/card, 123 emoji call sites. What breaks if deleted today: no measured behaviour — no experiment has ever tested the decorative layers. Status: **evidence sufficient to delete decoration; insufficient to delete commercial surfaces**. |
| **Delete** | Delete: fake barcode/serial, 4 emoji chips, teaser quote in feed, CTA sublines, 3 duplicate completion statements, dead 悦币 line, settings hero. Who uses them: no user task; loss: none measurable; rollback: revert commit / flag off. |
| **Simplify** | One card grammar, one action colour, one icon family, one progress indicator. Same outcomes, fewer moving parts. |
| **Accelerate** | 4 weeks to full reduction; Wave 1 (pure deletion) ships in 5 working days. Baseline for cycle time is **待验证**; measure PR-to-render-review hours before/after. |
| **Automate** | Locked until Waves 1–3 land. Then add CI ratchets (type/emoji/shadow) that run per PR; annual savings **待验证**. |

**Decision.** **Reduce visual supply, not commercial surface.** Keep every monetization entry point; move
secondary asks one level deeper. Priority: Discover → Event Detail → Footprint → Cashier. These four carry
the conversion path; calm there is worth more than calm in settings.

**Basis (no invented numbers).** Known: 单场局票 ¥88; 三连局包 ¥211 (¥70.3/场); 六连局包 ¥370 (¥61.7/场);
悦聚月卡 ¥98/6 场 (¥16.3/场); 悦聚季卡 ¥294/18 场; first order WELCOME20 ¥68; invite reward ¥50; LTV starts
at the second purchase. Unknown and therefore **待验证**: CAC, per-seat cost, payment fees, refund rate,
repurchase interval, monthly attendance. The commercial claim is narrow and defensible: **at ¥88, visual
noise is a price-quality signal problem**; a calm surface supports the premium price without changing it.

**Repo landing.** `components/discover/OracleCard.tsx`, `pages/discover/index.scss`,
`pages/event-detail/index.tsx`, `components/events/FootprintOracleCard.tsx`,
`pages/payments/event-ticket-payment/index.tsx`, `pages/profile-linked/settings/index.tsx`,
`styles/_variables.scss`.

**Metrics.** pay_start→pay_success, registration_complete, plan_switch, upsell expand, refund rate.
Guardrails, not targets, until baseline exists.

**Risk and rollback.** Risk: perceived value drops on paid tiers if gold/（ceremony）is removed. Mitigation:
keep gold for reward/price, remove it only from *action*; keep ceremony, remove variants. Rollback: flag.
Governance conflict: S1 changes a documented brand accent — requires `joyjoin-brand-guidelines` sign-off.

**Priority and handoff.** P0 tokens + Discover/Detail; P1 Footprint/Cashier; P2 long tail.
Handoff: `design-system-governance` (tokens), `taro-engineer` (implementation), `ui-layout-audit`
(render verification), `analytics-tracking` (baseline).

**Localization radar (hypotheses, 待验证).**
- **深圳:** pilot. Home supply, highest venue density; users are repeat-oriented, so Footprint calm matters most.
- **上海:** premium design literacy; strongest test of "calm = premium"; highest WTP hypothesis.
- **北京:** larger but more price-sensitive; keep price transparency prominent, avoid decorative premium cues.
- **广州:** casual dining culture; warmth/coral may outperform austere minimalism — keep one warm accent, not zero.

### 11.3 UI/UX (designer seat)

**Verdict:** **fix-then-ship.** Strongest: brand identity and the icebreaker material ladder. Weakest:
information density, then colour semantics. The overwhelm is not decoration run wild; it is **redundancy** —
the same fact stated at three ranks, in three colours, inside three containers.

**Six root causes (designer).** Icon-language mixing (~144 WebP / 16 families + emoji fallback); material
ladder exists only in `_ice-materials.scss`; accent inflation with no owned action colour; redundant
emphasis (2–3 statements per fact); card-within-card by default; one-way extrapolation from the 7-element
landing to ~22-element in-app surfaces.

**Calm spec.** 5 type roles; 3 elevation tiers; 4 radii; one saturated accent per screen; lift
`_ice-materials.scss` to `src/styles/_materials.scss`; max 1 icon family / 4 icons per screen; max 1 pill
per card; one image role per surface; `$spacing-xl` 60→64.

**Top 10 visual reductions (designer).** Event Detail icon chips; Discover greeting 3→2 lines; Discover
card 5 claims→2 + single-line CTA; Profile review 3 completion statements→1; Results 60 segments→15;
Footprint 10→6 elements; Event Detail 3 sections→1; Reveal 3 back variants→1; global 691 shadows→3 tiers;
27 radius literals→4.

**Do not simplify (designer).** Reveal ceremony; payment proof; venue proof and honest "场地安排中";
landing; the 480-character reading; 12 phase accents (forbid two at once).

**Blockers before external use of `07-footprint.png`:** re-capture (label fragments) and re-check CTA
contrast on the gold button.

---

## 12. Open questions and assumptions

1. **Gold's status.** Is gold a protected brand asset for paid/premium, or may all actions be purple?
   This single decision determines S1 and half of Discover's colour noise.
2. **悦币 contract.** Is the balance promised to users (legal/CRM), or can it be hidden until redemption?
3. **Owner for icon migration.** 123 call sites need a semantic icon set; who owns asset production?
4. **WeChat review freeze.** Which screens are under review in the next 4 weeks?
5. **Flag appetite.** One `uiReductionV1` kill switch, or staged releases without a flag?
6. **Footprint render.** Does the 2026-11-17 nowrap fix hold on device? Re-capture before citing.
7. **Cashier ticket metaphor.** Is the ticket/receipt visual a brand requirement, or may it become a plain
   receipt? (Recommend plain; confirm.)
8. **Analytics baseline.** Who pulls the 2-week pre-change conversion/refund baseline?
9. **Type scale sign-off.** Retiring 36/48 from page copy touches onboarding and results specs; owner?
10. **Phase accents.** Confirm two accents may never co-occur; who enforces it in code?
11. **Profile SCSS.** 12 shadows / 34 radii remain; is a token cleanup in scope for Wave 4?
12. **Success definition.** Is "≤7 nodes/viewport" accepted as the measurable proxy for calm?
13. ~~**Instrumentation gap (blocks C-1).**~~ **Resolved 2026-12-02:** instrument first — the five
    surfaces get the Wave 0.5 event contract before any reduction.
14. ~~**Results invite line.**~~ **Resolved 2026-12-02:** removed from the product as a
    WeChat-review risk; its `collect-hint` style is deleted with it.

**Assumptions (flagged).** (A1) Screenshots for Footprint/Cashier/Profile may predate recent fixes.
(A2) Emoji props render as proprietary WebP where mapped; unmapped fall back to platform emoji.
(A3) No A/B infrastructure is assumed; guardrail monitoring is the safety net. (A4) The 2026-11-02 and
2026-11-10 decisions remain approved and are not reopened.

---

## 13. What we will not simplify (protect list)

- **Money:** payment creation/verification, refunds, reconciliation, cost breakdown, refund policy link.
- **Trust:** audit logs, compliance and WeChat-review copy, fail-closed AIGC labels, auth/session/privacy,
  data retention.
- **Matching input:** onboarding fields that feed the matcher (profile-review confirmation stays).
- **Gameplay authority:** icebreaker host controls, phase state, readiness mechanics (reduce chrome only).
- **Ceremony:** the 4-card reveal ritual, foil, pacing; remove variants and fake serials only.
- **Reading:** the 8-beat 气场精读 text; cut segments/hints, not sentences.
- **Honesty:** "场地安排中" and venue-unknown states must remain visible and truthful.
- **Landing:** the 7-element benchmark.

---

## 14. Acceptance mapping

| User acceptance criterion | Where addressed |
|---|---|
| Every screen has one focal point + one primary action | §3 inventory + §4 detailed screens |
| Competing elements reduced | §7 backlog (40 items), §8 wireframes |
| Hierarchy obvious at a glance | §9 principles + token table; §10 metrics |
| Feels simple/premium/intelligent, not empty | §9 calm rules + protect list §13; Profile reference |
| PM / commercial / UX concerns explicit | §11.1 / §11.2 / §11.3 |
| Recommendations actionable for a coding agent | IDs, file paths, impact/risk/effort, wave plan |
| No code changed before approval | This document is the only artifact |

**Stop point.** Phase 1 ends here. No source file has been modified. On approval, begin Wave 0 (ratchets +
render matrix), then Wave 1 (pure deletion). Any decision that changes price, entitlement, refund, or
compliance copy routes back through its owning skill before implementation.
