#!/usr/bin/env node
/**
 * verify-subpackage-styles.mjs
 *
 * Subpackage style splitting (Taro/vite chunk graph) can silently move a
 * component's WXSS into a chunk the page never loads — WeChat applies only the
 * page's own WXSS plus the app.wxss chain. This regression blanked the
 * my-image stage for all 11 non-spider archetypes (2026-07-21): the V2
 * composite rules were chunked into a subpackage WXSS file the page never
 * loaded.
 *
 * The fix is to `@use` the component SCSS inside the page SCSS so the rules
 * are compiled into the page WXSS itself. This script fails the build when a
 * required selector is missing from the page WXSS, so the regression cannot
 * come back silently.
 *
 * Run after `npm run build:weapp` (it reads dist/ output).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST_ROOT = path.resolve(__dirname, '..', 'dist')

const REQUIREMENTS = [
  {
    // Blank-stage trap (2026-07-23) and its 2026-11-17 re-shape: the identity
    // scene sizes itself with `height: 100%`, which only resolves against a
    // parent with a definite height. The stage used to declare an explicit
    // `height`; it now sizes from content (`min-height` floor) and gives the
    // scene a definite box via an absolutely-positioned `inset: 0` art layer.
    // Guard the arrangement, not the old literal: base stage rule + art
    // backdrop + content column must all reach the profile page WXSS.
    page: 'pages/profile/index.wxss',
    selectors: [
      'profile-page__identity-stage{position:relative;display:flex',
      // 2026-12-07 pass revamp: the hero is one object (art window → seal →
      // body → stub). These four are the composition's structural rules — a
      // style-split that drops any of them blanks the pass on device.
      'profile-page__identity-stage-window{position:relative',
      'profile-page__identity-stage-scene{position:absolute',
      'profile-page__identity-seal{position:relative',
      'profile-page__identity-body{',
      // P6 profile first-visit guidance tip (2026-09-11): GuidanceTipCard
      // carries no TSX-side SCSS import; its rules are @use'd by the page
      // SCSS and must reach the profile page WXSS — same subpackage
      // style-splitting trap guard as the families above.
      'guidance-tip-card__row{',
      'profile-page__guidance-dock{',
      // Component-level defense for the same trap: the scene root
      // (IdentityStageScene) inherits the host's computed min-height so future
      // min-height-only hosts stay open. This used to be asserted on
      // `common.wxss` because the scene was imported by two pages; after the
      // 我的形象 page (`pages/profile-linked/my-image`) was removed on
      // 2026-12-02, 我的 is its only importer, so the rule now compiles into
      // THIS page chunk — assert it here, where the scene actually renders.
      '.identity-stage{position:relative;width:100%;height:100%;min-height:inherit',
    ],
  },
  {
    // 桌友 card-deck reskin (2026-08-15): TablemateCard styles are @use'd by
    // the matching-status page SCSS so the 桌友卡 carousel rules compile into
    // the subpackage page WXSS — the shared component's own chunk may never
    // load there (same style-splitting trap as the incidents above).
    page: 'pages/matching-status/index.wxss',
    selectors: [
      'tablemate-card__art{',
      'tablemate-card__temp-chip{',
      'matching-status__overlay-member-carousel',
      // 成员详情浮层 (2026-08-16): the reveal overlay + squad card open
      // TablemateDetailSheet; its rules are @use'd by the page SCSS and must
      // reach this subpackage page WXSS.
      'tablemate-sheet__surface{',
      // ConnectionPointPill styles are co-compiled through TablemateCard's own
      // @use; guard the pill tiers so a chunking regression can't blank them.
      'pill--common',
      'pill--rare',
      'pill--epic',
      // 排桌中… vacated-seat placeholder (post-reveal Phase 0, 2026-08-27):
      // VacatedSeatCard has no TSX-side SCSS import; its rules are @use'd by
      // the page SCSS and must reach this subpackage page WXSS.
      'vacated-seat-card__core{',
      'vacated-seat-card__label{',
    ],
  },
  {
    // 桌友 card-deck reskin: pool-group-detail moved into its own subpackage
    // (2026-08-16, main package 2048KB source-size budget), so its page WXSS
    // needs the card + pill rules co-compiled from the deck strip — the shared
    // component chunk may never load inside the subpackage.
    page: 'pages/pool-group-detail/index.wxss',
    selectors: [
      'tablemate-card__art{',
      'tablemate-card__temp-chip{',
      // 已结束桌友册 (2026-12): full-width identity card + inline panel.
      'tablemate-roster-card__face{',
      'tablemate-roster-card__panel--open{',
      'pool-group-detail__deck-track',
      // 成员详情浮层 (2026-08-16): deck card taps open TablemateDetailSheet.
      'tablemate-sheet__surface{',
      'pill--common',
      'pill--rare',
      'pill--epic',
      // 排桌中… vacated-seat placeholder (post-reveal Phase 0, 2026-08-27) —
      // same @use-in-page discipline as matching-status above.
      'vacated-seat-card__core{',
      'vacated-seat-card__label{',
      // 场地专属优惠票券卡（venue-deal S3, 2026-11-14）— 同 @use 合编译纪律。
      'venue-deal-card__value-text{',
      'venue-deal-card__perforation{',
      'venue-deal-card--locked',
    ],
  },
  {
    // 同桌凭证出示页（venue-deal S4）— 页面自己的样式必须随该子包页发布。
    page: 'pages/pool-group-detail/credential/index.wxss',
    selectors: [
      'deal-credential__code-text{',
      'deal-credential__seal{',
      'deal-credential__copy{',
    ],
  },
  {
    // 这场回顾 (2026-12-07, recap snapshot) — a sibling view of the table that
    // produced it, living in the same subpackage so a reader who already loaded
    // 看看这桌 pays nothing extra. Its own stylesheet must ship with the page:
    // the recap is the only surface that renders a moment list, and a chunk that
    // lands in sub-common.wxss would blank it on device while looking fine in H5.
    page: 'pages/pool-group-detail/recap/index.wxss',
    selectors: [
      'event-recap__hero{',
      'event-recap__headline',
      'event-recap__moment-text',
      'event-recap__closing',
      'event-recap__aigc{',
      'event-recap__link',
    ],
  },
  {
    // Zero-CSS regression (2026-07-26): the table-transition line shipped with
    // NO stylesheet at all (the "giant circles" incident) — its classes now
    // live in the page SCSS and must reach the page WXSS. (The SquadTableCard
    // sibling was retired 2026-12-02, so only the surviving line is guarded.)
    page: 'pages/squad-unboxing/index.wxss',
    selectors: [
      'squad-unboxing__table-transition{',
      // Landing beat (2026-11-11): the only motion a sealed-card entry gets.
      // If style-splitting ever drops these, the box arrives with no beat and
      // nothing else fails — exactly the silent class of regression this guard
      // exists for.
      'squad-unboxing__blind-box-visual--landing{',
      'squad-unboxing__blind-box-lid--landing{',
    ],
  },
  {
    // Pool-registration mascot section (2026-08-05): the dedicated 悦仔 row
    // for Steps 1–2 lives in the pool-registration subpackage page — its SCSS
    // is @use'd by the page SCSS and must reach the page WXSS, or the mascot
    // row renders unstyled on device (same subpackage style-splitting trap as
    // the my-image stage and squad-unboxing incidents). The PoolTeaserStrip
    // light-up sweep (Phase 3, 2026-08-05) is guarded here too.
    page: 'pages/pool-registration/index.wxss',
    selectors: [
      'pool-reg-mascot{',
      'pool-reg-mascot__mascot-wrap{',
      'pool-reg-mascot__bubble{',
      'pool-reg-mascot__bubble-text{',
      'pool-teaser__track{',
      'pool-teaser-node-light',
      // 双人成行 (2026-08-07): duo card / info sheet / invitee banner SCSS is
      // @use'd by the page SCSS and must reach the page WXSS.
      'pool-reg-duo{',
      'pool-reg-duo__segmented{',
      'pool-reg-duo__segmented-thumb{',
      'pool-reg-duo-banner{',
      'duo-info-sheet__surface{',
      // S3 waiting copy (2026-10-23): the 88rpx-hit 再喊一次 pill + primary
      // waiting text live in the same @use'd duo card SCSS — guard them too.
      'pool-reg-duo__waiting-text{',
      'pool-reg-duo__again-pill{',
      // S2 invitee role separation (2026-10-23): the guest note-card region
      // lives in the @use'd duo card SCSS, and the solo-confirm dialog in its
      // own @use'd component SCSS — both must reach the page WXSS or the
      // invitee surfaces render unstyled on device.
      'pool-reg-duo__guest{',
      'pool-reg-duo__guest-line1{',
      'duo-solo-confirm{',
      'duo-solo-confirm__primary{',
      // Step 0 三拍化 (2026-08-17): the VibePeek expander SCSS is @use'd by the
      // page SCSS and must reach the page WXSS.
      'pool-reg-vibe-peek__toggle{',
      'pool-reg-vibe-peek__content{',
      // Phase 2 (2026-08-17): the step-2 补充细节（可选） expander SCSS is
      // @use'd by the page SCSS and must reach the page WXSS.
      'pool-reg-details-expander__toggle{',
      'pool-reg-details-expander__content{',
      // Phase 3 「订座」 (2026-08-17): the confirm modal renders its 地点/时间
      // meta through the shared ReservationTicket component; its chrome SCSS
      // is @use'd by the page SCSS and must reach the page WXSS.
      'reservation-ticket__meta-grid{',
      'reservation-ticket__meta-cell{',
      'reservation-ticket--flat',
      // Phase 4 「订座」 (2026-08-17): the unified RegistrationSuccessCeremony
      // (seal stamp) SCSS is @use'd by the page SCSS and must reach the page
      // WXSS — same subpackage style-splitting trap.
      'registration-ceremony__seal{',
      'registration-ceremony__ticket-wrap{',
      // 费用包含 strip (2026-08-31): PoolRegistrationInclusions SCSS is @use'd
      // by the page SCSS and must reach the page WXSS — same subpackage
      // style-splitting trap guard as the families above.
      'pool-reg-inclusions{',
      'pool-reg-inclusions__tile{',
      'pool-reg-inclusions__icon-badge{',
    ],
  },
  {
    // Phase 3 「订座」 (2026-08-17): the payment ticket card renders through
    // the shared ReservationTicket component; its chrome SCSS (card shell,
    // banner, perforation, meta grid, entrance) is @use'd by the page SCSS
    // and must reach this subpackage page WXSS — the component's own chunk
    // may never load inside the subpackage.
    page: 'pages/payments/event-ticket-payment/index.wxss',
    selectors: [
      '.reservation-ticket{',
      'reservation-ticket__banner{',
      'reservation-ticket__perforation{',
      'reservation-ticket__meta-grid{',
      'reservation-ticket--entrance',
      // Phase 4 「订座」 (2026-08-17): the unified RegistrationSuccessCeremony
      // (seal stamp + paid 票根 tear-off) SCSS is @use'd by the page SCSS and
      // must reach this subpackage page WXSS.
      'registration-ceremony__seal{',
      'registration-ceremony__stub{',
      // 转化 P0d (2026-10-21): the bucket-1 refund-guarantee two-line stack
      // adds the narrative-row modifier; the rules live in this page's own
      // index.scss today, but if they ever move into the component (TSX
      // side-effect import) the subpackage style-splitting trap would blank
      // the treatment row on device — anchor both the block and the modifier
      // in the page WXSS.
      'ticket-refund-guarantee{',
      'ticket-refund-guarantee__text--narrative{',
      // 转化 P1a (2026-10-21): the duo entry link rules live in this page's own
      // index.scss (same precedent as ticket-refund-guarantee above) — anchored
      // here so a future move into a component TSX side-effect import cannot
      // blank the trust-cluster row on device via the subpackage
      // style-splitting trap.
      'ticket-duo-link{',
      'ticket-duo-link__text{',
      'ticket-duo-link__hint{',
      'ticket-duo-link__arrow{',
      // 费用透明 (2026-11-14): CostBreakdown + extended inclusion sheet are
      // @use'd by this subpackage page; their selectors must reach its WXSS.
      '.cost-breakdown{',
      'cost-breakdown__row{',
      'cost-breakdown__total{',
      'cost-breakdown__budget-attribution{',
      'icebreaker-sheet__excluded{',
      'icebreaker-sheet__budget-row{',
      'icebreaker-sheet__note--venue{',
    ],
  },
  {
    // Gathering room (集结房间, 2026-08-09): the room page is its own subpackage;
    // the scene SCSS is @use'd by the page SCSS and must reach the page WXSS
    // or the pixel room renders unstyled on device (same style-splitting trap
    // as the my-image stage and squad-unboxing incidents).
    page: 'pages/gathering-room/index.wxss',
    selectors: [
      'gathering-room-scene{',
      'gathering-room-scene__seat-shadow{',
      'gathering-room-scene__seat{',
      'gathering-room-scene__layer--fallback-room{',
      'gathering-room-scene__name-card{',
      'gathering-room-scene__quick-poke{',
      'gathering-room__action-bar{',
      'gathering-room__status-stack{',
      'gathering-room__appointment-status{',
      'gathering-room__fact-time{',
      'gathering-room__poke{',
      'tablemate-sheet{',
    ],
  },
  {
    // S10 gyro-parallax spike (2026-08-11): the wrapper rules are @use'd by
    // the page SCSS and must reach the page WXSS even though the runtime flag
    // defaults off — CSS presence is independent of the module-local gate.
    // S2 mood field (2026-08-11): same guard for the ambient-field layers and
    // the hairline fragment — flag (icebreakerMoodFieldEnabled) defaults off,
    // but the rules must exist in the page WXSS for flag-on to work on device.
    page: 'pages/icebreaker-session/index.wxss',
    selectors: [
      'gyro-parallax{',
      'gyro-parallax--tracking{',
      'icebreaker__field{',
      'icebreaker__field-layer--cool{',
      'icebreaker__field-layer--warm{',
      'icebreaker__field-fragment{',
      // S2 RM paint-order fix (2026-08-11): under reduced-motion the phase
      // shell loses its entrance transform (its only stacking context), so
      // the field's opaque base layer would paint over the phase UI. This
      // scoped stacking rule is the fix — it must reach the page WXSS.
      '.icebreaker--mood-field .icebreaker__phase-shell{position:relative',
      // S3 glance-stack pilot + S8 handshake ritual (2026-08-11): same guard —
      // the L1/L2/L3 card zones, the hold-to-peek, and the ritual surface are
      // @use'd via styles/_glance-stack.scss and must reach the page WXSS.
      'phase-hero-card__l1{',
      'glance-peek__trigger{',
      'handshake-ritual{',
      'handshake-beat{',
      'icebreaker__waiting-l1-word{',
      // 2026-08-17 sub-common stranding incident: the per-subpackage chunking
      // (config/miniProgramChunks.ts) moved every component-level SCSS import
      // of this page into pages/icebreaker-session/sub-common.wxss, which no
      // page ever loads — all game views rendered unstyled on device. These
      // selectors anchor the @use'd legacy PhaseHeroCard frame, the warmup
      // component family, and the recap view in the page WXSS.
      'phase-hero-card__header-rail{',
      'phase-hero-card__emblem{',
      'warmup-card-slot__content',
      'warmup-ember-rim',
      'warmup-celebration',
      'warmup-action',
      'warmup-presence__',
      'warmup-welcome__',
      // M1 bounded copilot Ask (2026-10-26): component SCSS is @use'd by the
      // page; this guard catches a future sub-common stranding that would
      // silently render an unstyled host card on device.
      'xiaoyue-agent-ask{',
      'host-table-brief{',
      'icebreaker__recap-hero{',
      'icebreaker__recap-connect-btn{',
      // Wave 4 Session Glow (2026-09-18, contract AC-16): the 「今晚的高光」
      // block SCSS is @use'd by the page SCSS and must reach this page WXSS —
      // same subpackage style-splitting guard as the families above.
      'recap-glow__card{',
      'recap-glow__card--self{',
      'recap-glow__tier--blazing{',
      'recap-glow__detail-toggle{',
      // MiniScript V2 P2 (2026-08-28, contract AC-08/09): the evidence tray
      // and clue drawer SCSS are @use'd by the page SCSS and must reach this
      // page WXSS — same subpackage style-splitting trap guard as the
      // families above.
      'miniscript-evidence__card{',
      'miniscript-evidence__picker{',
      'miniscript-evidence__reveal{',
      'miniscript-clues__bar{',
      'miniscript-clues__surface{',
      'miniscript-hero__hint{',
      'miniscript-hero__honor{',
      // Wave 2 Auction V2 (2026-09-17, contract AC-15): the ladder UI and the
      // finale view SCSS are @use'd by the page SCSS and must reach this page
      // WXSS — same subpackage style-splitting guard as the families above.
      'auction-hero__ladder{',
      'auction-finale__award-front{',
      // Recap share poster (2026-10-20, spec 规格一): the poster CTAs, the
      // panel action stack, and the offscreen canvas SCSS are @use'd via
      // phases/RecapPhaseView.scss and must reach this page WXSS — same
      // subpackage style-splitting guard as the families above.
      'icebreaker__recap-share-poster-canvas{',
      'icebreaker__moment-panel-actions{',
      'icebreaker__recap-share-back-cta--duo{',
      // Quip 灵感 chips (2026-10-20, spec 规格二): the answer-phase chips
      // row SCSS is @use'd via components/QuipInspirationChips.scss and must
      // reach this page WXSS — same subpackage style-splitting guard as the
      // families above.
      'quip-inspiration-chips{',
      'quip-inspiration-chips__chip-wrap{',
    ],
  },
  {
    // PR-8 inline error mascot (2026-08-26): the component deliberately has no
    // TSX-side SCSS import; its rules are @use'd by each onboarding page SCSS.
    // If a future consumer forgets the @use, that page's WXSS will lack the
    // component root class and this guard fails before it reaches device.
    page: 'pages/onboarding/personality-test/index.wxss',
    selectors: ['xiaoyue-inline-error{'],
  },
  {
    page: 'pages/onboarding/personality-test/results/index.wxss',
    selectors: [
      'xiaoyue-inline-error{',
      // Keyed stage crossfade (2026-09-02, replaces the PR-7 celebrate
      // bridge): the wrapper rule must reach this subpackage page WXSS.
      'personality-results__stage-fade{',
      // WS-4 slot sprite blank-window fix (2026-09-02): ArchetypeSpritesheet
      // carries no SCSS import of its own; the shimmer overlay styles live in
      // the page SCSS and must reach this subpackage page WXSS.
      'archetype-spritesheet__shimmer{',
      // P1c guest preview cards (2026-10-20, contract AC-09): the card +
      // section SCSS is @use'd by the page SCSS and must reach this
      // subpackage page WXSS — same style-splitting guard as the families
      // above. The components carry no TSX-side SCSS import.
      'guest-event-preview{',
      'guest-event-preview__cards{',
      'guest-event-preview__hook--entered{',
      'guest-event-card{',
      'guest-event-card__hero{',
      'guest-event-card__hero-scrim{',
      'guest-event-card__title{',
      'guest-event-card__facts{',
      // 图鉴词条 (2026-12-11): the portrait block lives in the results page
      // SCSS, but its three structural rules are what distinguish a
      // third-person portrait from the second-person reading — dropping them
      // silently turns the entry into four more reading beats.
      'personality-results__detail-entry{',
      'personality-results__detail-entry-head{',
      'personality-results__detail-entry-folio{',
      'personality-results__detail-scores{',
      'personality-results__detail-scores-meta{',
      'personality-results__detail-entry-chapter-title{',
      'personality-results__detail-entry-chapter-para{',
    ],
  },
  {
    page: 'pages/onboarding/essential-data/index.wxss',
    selectors: [
      'xiaoyue-inline-error{',
      // Intent zero-scroll variants (2026-09-11): the page SCSS @use's
      // IntentCard.scss; if the @use is dropped, the 3×2 compact grid and the
      // 随缘 strip render unstyled on device.
      'intent-card--compact{',
      'intent-card--strip{',
    ],
  },
  {
    page: 'pages/onboarding/extended-data/index.wxss',
    selectors: [
      'xiaoyue-inline-error{',
      // Heat ladder moved into the Xiaoyue bubble (2026-12-02), retiring the
      // numbered heat-guide dots. Keep the gate anchored to live structural
      // selectors that would blank the page if the subpackage split dropped
      // them: the category heading group and the footer unlock thermometer.
      'extended-data__category-title-group{',
      'extended-data__footer-thermometer{',
      // Wave C custom-interest composer + tile must stay in the owning page
      // WXSS; if the subpackage split moves them, the UI blanks on device.
      'extended-data__custom-composer{',
      'extended-data__interest-card--add{',
    ],
  },
  {
    page: 'pages/onboarding/profile-review/index.wxss',
    // The unified entry card co-compiles its compact gift status and inline
    // completion feedback. The duplicate invite radar was removed 2026-10-30.
    // insight-reveal (entry-card-insight-v2, 2026-10-14): the component has no
    // TSX-side SCSS import; its rules are @use'd by the page SCSS. If the @use
    // is dropped, the staged 「悦仔的观察」 rows render unstyled on device.
    selectors: [
      'xiaoyue-inline-error{',
      'welcome-gift-card{',
      'welcome-gift-card__compact-title{',
      'profile-review__completion{',
      'insight-reveal__card{',
      'insight-reveal__evidence-pill{',
      // Amendment A1 (AC-16): aggregated AIGC footer row.
      'insight-reveal__footer{',
      // P1 card-level feedback control (segmented 挺像的/不太像); the old
      // per-row 准/不太准 link rules were removed with the redesign.
      'insight-reveal__segment{',
      // 入场卡背面 (2026-11-19): the archive sheet has no TSX-side SCSS
      // import; its rules (and InterestChipCloud's, co-compiled through it)
      // must reach this page WXSS or the sheet renders bare on device.
      'profile-archive-sheet__panel{',
      'profile-archive-sheet__field-value{',
      'interest-chip-cloud__chip{',
      // insight-share-poster (2026-10-15): quiet entry + hidden canvas host.
      'insight-share-entry__button{',
      // profession-persona P1 (2026-12-01): the three-fact claim line is the
      // card's primary claim. EntryCardThesisLine has no TSX-side SCSS import,
      // so a dropped @use would leave the line unstyled on device.
      'entry-card-thesis__fact{',
      'entry-card-thesis__separator{',
      'entry-card-thesis__usage{',
      'profile-review__insight-poster-canvas{',
    ],
  },
  {
    page: 'pages/onboarding/welcome-back/index.wxss',
    selectors: ['xiaoyue-inline-error{'],
  },
  {
    // 叙事动作层（sprint_20260821_3kmkkw, AC-04/MNT-03）：interaction 节点动作
    // 舞台的样式随 dialogue 页面的 story.scss 编译进各自页面 WXSS（子包），
    // 不再进入 root common.wxss —— 否则会被计入微信主包 2 MB 源码上限。
    // 两个 dialogue 路由共用同一个 FlashDialoguePage，故两处都必须有。
    // 手势区无样式会在真机上退化成不可操作的裸文本（同 my-image/squad-unboxing
    // 样式分裂事故）。
    page: 'pages/alang/dialogue/index.wxss',
    selectors: [
      'flash-interaction__goal{',
      'flash-interaction__track{',
      'flash-interaction__waypoint{',
      'flash-interaction__region{',
      'flash-interaction__confirm{',
      'flash-interaction__hint{',
    ],
  },
  {
    page: 'pages/alang-story/dialogue/index.wxss',
    selectors: [
      'flash-interaction__goal{',
      'flash-interaction__track{',
      'flash-interaction__waypoint{',
      'flash-interaction__region{',
      'flash-interaction__confirm{',
      'flash-interaction__hint{',
    ],
  },
  {
    // 谜案档案台 MVP（AC-05/MNT-03）：档案台页面专属样式必须进入其页面 WXSS。
    page: 'pages/alang/archive/index.wxss',
    selectors: [
      'flash-archive__imprint{',
      'flash-archive__fragment-grid{',
      'flash-archive-ceremony__paper{',
      'flash-archive__state-shell{',
    ],
  },
  {
    // Chip heat mode (2026-09-07): the heat palette compound selectors are
    // consumed only by edit-profile (profile-linked subpackage). They used to
    // ride `Chip.tsx`'s side-effect `import './Chip.scss'` into root
    // common.wxss; since the 2026-10-29 main-package CSS split, Chip.scss is
    // `@use`d directly by the page SCSS instead (inlined into the page WXSS,
    // which the main package no longer pays for). The assertion follows the
    // rules to their new owner — if they chunk-split away, heat chips render
    // with the generic purple escalation on device (same failure mode as the
    // 2026-08-03/08-17 subpackage style-splitting incidents).
    page: 'pages/profile-linked/edit-profile/index.wxss',
    selectors: [
      'chip--heat.chip--level-1{',
      'chip--heat.chip--level-2{',
      'chip--heat.chip--level-3{',
    ],
  },
]

let failed = false
for (const { page, selectors } of REQUIREMENTS) {
  const file = path.join(DIST_ROOT, page)
  if (!fs.existsSync(file)) {
    console.error(`✗ missing build output: ${page} — run \`npm run build:weapp -w mini-program\` first`)
    failed = true
    continue
  }
  const wxss = fs.readFileSync(file, 'utf8')
  const missing = selectors.filter((selector) => !wxss.includes(selector))
  if (missing.length > 0) {
    console.error(`✗ ${page} is missing required selectors: ${missing.join(', ')}`)
    console.error('  Subpackage style-splitting regression: `@use` the component SCSS in the page SCSS')
    console.error('  (see the header comment of apps/mini-program/src/pages/icebreaker-session/index.scss).')
    failed = true
  } else {
    console.log(`✓ ${page}: ${selectors.length} required selectors present`)
  }
}

// Generic stranding gate (2026-08-17): the per-subpackage manualChunks rule
// emits a sub-common.wxss per subpackage, but no page WXSS ever references it
// — WeChat applies only the page's own WXSS plus the app.wxss chain. Any rule
// that lands there is invisible on device (the icebreaker-session incident:
// every phase hero + warmup component rendered unstyled). A non-empty
// sub-common.wxss therefore fails the build; the fix is to `@use` the
// component SCSS in the consuming page's SCSS and drop the TSX-side import.
function collectSubCommonWxss(dir) {
  const found = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      found.push(...collectSubCommonWxss(full))
    } else if (entry.name === 'sub-common.wxss') {
      found.push(full)
    }
  }
  return found
}
for (const file of collectSubCommonWxss(DIST_ROOT)) {
  const content = fs.readFileSync(file, 'utf8').replace('@charset "UTF-8";', '').trim()
  if (content.length > 0) {
    console.error(`✗ ${path.relative(DIST_ROOT, file)} contains ${content.length} bytes of unreachable styles`)
    console.error('  No page loads sub-common.wxss — `@use` the stranded component SCSS in the consuming')
    console.error('  page SCSS and remove the matching `import \'./X.scss\'` from the component TSX.')
    failed = true
  } else {
    console.log(`✓ ${path.relative(DIST_ROOT, file)}: empty (no stranded styles)`)
  }
}

process.exit(failed ? 1 : 0)
