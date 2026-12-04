import { eq } from "drizzle-orm";
import { db } from "../db";
import { featureFlags } from "@shared/schema";
import { logger } from "./logger";

/**
 * Feature flag resolver — DB-backed with env var fallback.
 *
 * Checks the `feature_flags` table first. If no row exists, falls back to
 * the corresponding env var. This lets ops toggle features at runtime
 * without redeploying.
 */

export const FLAG_ENV_MAP: Record<string, string> = {
  restartOnboarding: "RESTART_ONBOARDING_ENABLED",
  /** M2 login-timing experiment (2026-11-19): B = login after the first
   *  result screen, before reveal completes. Default off. */
  onboardingLoginTimingExperiment: "ONBOARDING_LOGIN_TIMING_EXPERIMENT",
  smartProfession: "SMART_PROFESSION_V1_ENABLED",
  onboardingForceSkip: "ONBOARDING_FORCE_SKIP_ENABLED",
  /** Auto-refund pipeline (2026-08-05): 场次未成行 → refunds + credit
   *  restoration. Default true; kill switch for money movement. */
  autoRefundEnabled: "AUTO_REFUND_ENABLED",
  matchingLiveReveal: "MATCHING_LIVE_REVEAL_ENABLED",
  socialIcebreakerClientForceEnd: "SOCIAL_ICEBREAKER_CLIENT_FORCE_END",
  /** Controls BOTH the template-driven run plan compiler (server) AND the 3×3 vibe grid UX (client).
   *  When false: legacy compileAgentRunPlan() runs unchanged; client hides vibe selector.
   *  When true: compileForSession() queries DB templates + falls back to compileAgentRunPlan();
   *            client shows the deep_chat / balanced / play_fun vibe selector.
   *  Default fallback is true: the preset-card UI is the active shipped experience. */
  runPlanTemplatesEnabled: "RUN_PLAN_TEMPLATES_ENABLED",
  personalityShareEnabled: "PERSONALITY_SHARE_ENABLED",
  personalitySlotAnimationEnabled: "PERSONALITY_SLOT_ANIMATION_ENABLED",
  /** WS-5 follow-up (2026-09-02): remote kill switch for the slot drum's
   *  fake-3D curvature (rotateX + perspective). When false, the mini-program
   *  flattens the drum to the 2.5D fallback (scale + opacity falloff only) —
   *  identical to the SLOT_CURVATURE_ENABLE_3D=false compile-time path,
   *  which remains the master build switch (flag AND constant both required
   *  for 3D). Default: true. */
  personalitySlotCurvatureEnabled: "PERSONALITY_SLOT_CURVATURE_ENABLED",
  /** K3 Phase 1+ (2026-08-01): remote-selectable slot timing profile.
   *  personalitySlotProfileDramatic wins over personalitySlotProfileFast;
   *  both false = baseline. Since the 2026-08-17 tempo retune the env
   *  fallback for personalitySlotProfileFast is TRUE (fast = product
   *  default) — set the DB flag to false to remotely roll back to baseline.
   *  Consumed by getAnimationProfile() in the mini-program results page. */
  personalitySlotProfileFast: "PERSONALITY_SLOT_PROFILE_FAST",
  personalitySlotProfileDramatic: "PERSONALITY_SLOT_PROFILE_DRAMATIC",
  /** K3 Phase 3 / B3 (2026-08-01): server-composed animated share clip
   *  (muted MP4 of the reveal moment, rendered via canvas frames + ffmpeg).
   *  When false, POST /api/personality/share-clip returns 503 and the client
   *  keeps the static poster as the share artifact. Default: false.
   *  Env fallback: SHARE_ANIMATED_CLIP_ENABLED. */
  shareAnimatedClipEnabled: "SHARE_ANIMATED_CLIP_ENABLED",
  /** Share poster mini-program code (2026-10-14): when false,
   *  POST /api/personality/share-qrcode returns 503 and both share posters
   *  render a copy-only CTA band. Default: true — the code is the primary
   *  friend-conversion lever and every failure mode fails open.
   *  Env fallback: SHARE_QR_CODE_ENABLED. */
  shareQrCodeEnabled: "SHARE_QR_CODE_ENABLED",
  /** When false, hides the Hero Promo Banner on discover entirely.
   *  Default: true. Use to A/B test banner variants or kill it during
   *  prom content audits. */
  promoBannerEnabled: "PROMO_BANNER_ENABLED",
  /** Master kill-switch for the entire payment system.
   *  When false, payment creation endpoints return 503 PAYMENTS_DISABLED.
   *  Also controls the paymentsEnabled flag in auth responses.
   *  Env fallback: PAYMENTS_ENABLED (default: false). */
  paymentsEnabled: "PAYMENTS_ENABLED",
  /** When false, falls back to a simple spinner instead of the answer-echo
   *  loading state in the personality test. Default: true. */
  personalityTestEchoEnabled: "PERSONALITY_TEST_ECHO_ENABLED",
  /** Master toggle for the drag-to-reveal ribbon on squad-unboxing.
   *  When false: falls back to the legacy "揭晓桌友" button.
   *  Default: true. */
  squadUnboxingDragRevealEnabled: "SQUAD_UNBOXING_DRAG_REVEAL_ENABLED",
  /** Squad-unboxing Tease V2 预告片文案池 (2026-10-14 PRD).
   *  When false: the resting bubble falls back to the legacy static
   *  instruction line. Default: true — rollback = flag off, no release.
   *  Env fallback: SQUAD_UNBOXING_TEASE_V2_ENABLED. */
  squadUnboxingTeaseV2Enabled: "SQUAD_UNBOXING_TEASE_V2_ENABLED",
  /** Squad-unboxing ready-state redesign. When true, renders the composed
   *  Xiaoyue+gift hero with a single tap gesture and a hidden drag delight.
   *  When false (default), keeps the existing header + gift + drag-ribbon
   *  layout. Safe to ship off in production while the composed hero asset is
   *  finalised. Env fallback: SOCIAL_SQUAD_COMPOSED_HERO_ENABLED (default: false). */
  socialSquadComposedHeroEnabled: "SOCIAL_SQUAD_COMPOSED_HERO_ENABLED",
  /** Master kill-switch for event pool registration.
   *  When false, POST /api/event-pools/:id/register returns 503.
   *  Env fallback: REGISTRATION_ENABLED (default: true). */
  registrationEnabled: "REGISTRATION_ENABLED",
  /** 双人成行 (duo registration) kill-switch. When false, the mini-program
   *  hides the duo card/banner and POST /api/pools/:id/duo-invites returns 503.
   *  Existing duo codes and bound pairs continue to work. Env fallback:
   *  DUO_REGISTRATION_ENABLED (default: true). */
  duoRegistrationEnabled: "DUO_REGISTRATION_ENABLED",
  /** When false, creation of and tier changes to the custom Social Icebreaker
   *  mode are rejected. Existing preset-tier sessions are unaffected.
   *  Env fallback: SOCIAL_ICEBREAKER_CUSTOM_MODE_ENABLED (default: true). */
  socialIcebreakerCustomModeEnabled: "SOCIAL_ICEBREAKER_CUSTOM_MODE_ENABLED",
  /** Profile tab redesign kill-switch. When false, the mini-program renders a
   *  simplified legacy-style Profile layout without the new hero, milestones,
   *  or share-card entry point. Env fallback: PROFILE_REDESIGN_ENABLED
   *  (default: true). */
  profileRedesignEnabled: "PROFILE_REDESIGN_ENABLED",
  /** Wave C 兴趣「其他」(2026-12-02): custom interests participate in matching
   *  only when this is on. Default off; flag-off scoring never reads
   *  custom_interest_topics and excludes every non-taxonomy topic. */
  customInterestsMatchingEnabled: "CUSTOM_INTERESTS_MATCHING_ENABLED",
  /** Profile-only pixel companion stage. Kept independent from the V1.7
   * layout rollback so art can be disabled without reverting Profile data. */
  profilePixelAvatarEnabled: "PROFILE_PIXEL_AVATAR_ENABLED",
  /** Gathering room (集结房间): pixel-scene pre-event waiting room for matched
   *  groups — entry CTAs + the room page. Ships dark until the room art and
   *  the presence WS flow are device-verified.
   *  Env fallback: GATHERING_ROOM_ENABLED (default: false). */
  gatheringRoomEnabled: "GATHERING_ROOM_ENABLED",
  /** 场地专属优惠（VenueDealCard / 同桌凭证）：首个用户可见触点，默认暗发。
   *  Env fallback: VENUE_DEALS_ENABLED (default: false). */
  venueDealsEnabled: "VENUE_DEALS_ENABLED",
  /** 报名页保底权益承诺：只在 venueDealsEnabled 之外单独开启，且仍需池级 hasGuaranteedDeal=true。
   *  Env fallback: VENUE_DEAL_PROMISE_ENABLED (default: false). */
  venueDealPromiseEnabled: "VENUE_DEAL_PROMISE_ENABLED",
  /** Payment Ritual V2 (2026-12-03): ships dark until
   *  payment_ritual_events exists in the environment. Analytics inserts are
   *  non-fatal, so enabling before the migration silently drops events.
   *  Env fallback: PAYMENT_RITUAL_V2_ENABLED (default: false). */
  paymentRitualV2Enabled: "PAYMENT_RITUAL_V2_ENABLED",
  /** Events-card open-box entry: a matched-but-unopened table renders as a
   *  sealed card (seal stack + 「开箱看桌友」 capsule) and taps go straight to
   *  the reveal ceremony instead of the waiting room. Guards BOTH the capsule
   *  and the card route so promise and destination cannot diverge.
   *  Env fallback: EVENT_CARD_OPEN_BOX_ENTRY_ENABLED (default: true). */
  eventCardOpenBoxEntryEnabled: "EVENT_CARD_OPEN_BOX_ENTRY_ENABLED",
  /** Server-authoritative equipment economy switch. No payment path exists. */
  equipmentRewardsEnabled: "EQUIPMENT_REWARDS_ENABLED",
  /** Private append-only personal story generation and reading surface. */
  personalStoryEnabled: "PERSONAL_STORY_ENABLED",
  /** Discover OracleCard corner participant-count badge kill-switch. When false,
   *  the mini-program hides the top-right registration-count badge on pool cards.
   *  Env fallback: ORACLE_CARD_CORNER_STAT_ENABLED (default: true). */
  oracleCardCornerStatEnabled: "ORACLE_CARD_CORNER_STAT_ENABLED",
  /** Master kill-switch for Social Icebreaker test-mode bot simulation.
   *  NOTE: intentionally NOT registered here — the fail-closed gate
   *  `isSocialIcebreakerTestMode()` reads process.env directly on hot paths
   *  (session start/advance), so a DB toggle would be a silent no-op.
   *  Env-only: SOCIAL_ICEBREAKER_TEST_MODE_ENABLED (default: false). */
  /** Master kill-switch for venue assignment after pool matching.
   *  When false, assignVenuesToGroups() marks all groups unassigned
   *  with reason 'feature_disabled'.
   *  Env fallback: VENUE_ASSIGNMENT_ENABLED (default: true). */
  venueAssignmentEnabled: "VENUE_ASSIGNMENT_ENABLED",
  /** T7 budget-aware assignment degradation (budget-tier spec §6). When false
   *  (default), `scoreVenueForGroup` runs the exact legacy budget path
   *  (proportional exact-overlap 40 pts, zero-overlap hard fail, empty
   *  consensus → flat +40). When true, budget is scored by registry `order`
   *  distance — exact 40 / one tier away 20 / ≥2 tiers away NOT placeable —
   *  with a two-pass rescue and the legacy empty-consensus bypass replaced by
   *  a neutral 0. Ships dark; enable per environment via this flag.
   *  Env fallback: BUDGET_ADJACENCY_ENABLED (default: false). */
  budgetAdjacencyEnabled: "BUDGET_ADJACENCY_ENABLED",
  /** Master kill-switch for the subscribe-message reminder scheduler
   *  (event-day morning + T+1 recap pushes). Individual moments additionally
   *  stay dark until their WECHAT_SUBSCRIBE_TMPL_* env var is set; sends are
   *  ledger-idempotent via subscribe_message_sends. Env fallback:
   *  SUBSCRIBE_REMINDERS_ENABLED (default: true). */
  subscribeRemindersEnabled: "SUBSCRIBE_REMINDERS_ENABLED",
  /** Pool registration persona snapshot card kill-switch. When false, the
   *  mini-program hides the aggregate persona puzzle preview on the first
   *  screen of pool registration. Env fallback: PERSONA_SNAPSHOT_ENABLED
   *  (default: true). */
  personaSnapshotEnabled: "PERSONA_SNAPSHOT_ENABLED",
  /** Pool completion sweep (2026-10-06): hourly flip of pools (and their
   *  matched registrations) to completed at event start +3h. Env fallback:
   *  POOL_COMPLETION_SWEEP_ENABLED (default: true). */
  poolCompletionSweepEnabled: "POOL_COMPLETION_SWEEP_ENABLED",
  /** When true, the matching-status live-reveal members stage shows an
   *  abstract puzzle-piece prelude instead of the member identity grid.
   *  Real identity reveal remains in squad-unboxing. Env fallback:
   *  MATCHING_PUZZLE_PRELUDE_ENABLED (default: false). */
  matchingPuzzlePreludeEnabled: "MATCHING_PUZZLE_PRELUDE_ENABLED",
  /** When true, AIGC labels ("AI 生成内容" / "AI 辅助生成") are rendered on
   *  AI-generated surfaces in the mini-program. The server always returns
   *  AIGC meta; the client gates rendering with this flag.
   *  Default ON since 2026-10-22 (compliance posture — WeChat requires AIGC
   *  disclosure, and rendering is fail-closed: no meta, no label, so curated
   *  fallbacks and user text never acquire one). This JSDoc previously claimed
   *  default false and contradicted DEFAULT_FLAG_VALUES; keep the two in sync
   *  (locked by featureFlagDefaultsContract.test.ts).
   *  Env fallback: AIGC_LABELS_ENABLED (default: true). */
  aigcLabelsEnabled: "AIGC_LABELS_ENABLED",
  /** When true, matching results are held in a pending operator-review state
   *  instead of immediately notifying users and assigning venues. Admin must
   *  approve or reject the formed groups. Default: true. Env fallback:
   *  MATCHING_OPERATOR_REVIEW_ENABLED. */
  matchingOperatorReviewEnabled: "MATCHING_OPERATOR_REVIEW_ENABLED",
  /** D3: time-decayed per-person admission floor. Default false; staged
   *  pilot/global rollout via PAIR_FLOOR_CURVE_ROLLOUT_SCOPE. Env fallback:
   *  PAIR_FLOOR_CURVE_ENABLED (default: false). */
  pairFloorCurveEnabled: "PAIR_FLOOR_CURVE_ENABLED",
  /** Magnetism Engine Phase 0 / W2: hard-skip (-1 sentinel) for pairs whose
   *  match_history says either member would NOT meet again. Policy-pending
   *  (docs/systems/MAGNETISM_ENGINE.md §7) — default false so writing real
   *  match_history rows activates only the +5 re-match boost, which stays
   *  unconditional. Env fallback: MATCH_NEVER_MEET_SENTINEL (default: false). */
  matchNeverMeetSentinel: "MATCH_NEVER_MEET_SENTINEL",
  /** Magnetism Engine 惊艳开局包 / P1: group-composition rules at the commit
   *  gate (no-isolate ≥60 strong tie, energizer presence with pool-level
   *  exemption, topic anchor with cold-start skip) + explore-intent
   *  dispersion nudge during expansion. Default false until test-pool
   *  dual-run validation. Env fallback: MAGNETISM_GROUP_RULES_ENABLED. */
  magnetismGroupRulesEnabled: "MAGNETISM_GROUP_RULES_ENABLED",
  /** Magnetism Engine 惊艳开局包 / P2: weight profile v2 (chemistry 28→20,
   *  interest 28→32, socialAffinity 20→23, language 4→5; 7D analogous).
   *  Theory-ranked rebalance, flag-gated; v1 stays default until validated.
   *  Env fallback: MAGNETISM_WEIGHT_PROFILE_V2_ENABLED. */
  magnetismWeightProfileV2Enabled: "MAGNETISM_WEIGHT_PROFILE_V2_ENABLED",
  /** Magnetism Engine Phase 0 / W3: gate the chemistry-calibration READ path.
   *  The stats writer went live with match_history derivation (Phase 0), but
   *  calibrated deltas are a Phase-3 activation — keep scoring on the
   *  hand-authored matrix until shadow evidence + operator sign-off.
   *  Env fallback: MATCH_CHEMISTRY_CALIBRATION_ENABLED (default: false). */
  matchChemistryCalibrationEnabled: "MATCH_CHEMISTRY_CALIBRATION_ENABLED",
  /** V4 engine upgrade / Item 5: literature-prior group-composition gates
   *  (min-E floor, mean-A floor, exactly-one-spark with bidirectional pool
   *  exemption, X-variance hard cap) at the match commit gate + H4
   *  redistribution re-evaluation, with admission-time steering. Ships dark;
   *  M9/M10 locked against the 2026-09-10 Monte Carlo baseline.
   *  Env fallback: COMPOSITION_GATES_ENABLED (default: false). */
  compositionGatesEnabled: "COMPOSITION_GATES_ENABLED",
  /** W2 (gm-debrief): table-viability floor — R1 无孤立者 (every member has a
   *  ≥60 strong tie) + R2 能量编排 (≥1 energizer: item5 spark when a complete
   *  trait vector exists, else ARCHETYPE_ENERGY ≥ 75) enforced at the match
   *  commit gate and all three redistribution phases, plus the always-on
   *  odd-roster absorption pass (1–3 stranded absorbed up to maxGroupSize+1
   *  when R1/R2 still hold; otherwise unmatched → 场次未成行 pipeline).
   *  Product decision 2026-09-11: ships ON by default. Item5's composition
   *  gates, when enabled, subsume the same floor. Env fallback:
   *  TABLE_VIABILITY_FLOOR_ENABLED (default: true). */
  tableViabilityFloorEnabled: "TABLE_VIABILITY_FLOOR_ENABLED",
  /** W6 (gm-debrief): anti-clique novelty constraint for returning users. When
   *  on, a committed group may contain at most MATCH_HISTORY_MAX_REPEAT_PAIRS_PER_GROUP
   *  intra-group pairs with a positive `wouldMeetAgain` history, so the +5
   *  re-match bonus cannot pair repeat-likes unopposed. Ships dark (false) until
   *  calibrated; inert in the gate-off simulation (no match-history lookup is
   *  supplied there). Env fallback: MATCH_HISTORY_NOVELTY_ENABLED (default: false). */
  matchHistoryNoveltyEnabled: "MATCH_HISTORY_NOVELTY_ENABLED",
  /** V4 engine upgrade / Item 10: mechanically derived archetype chemistry
   *  (similarity on A/E/C + complementarity on X/P) replaces the hand-authored
   *  matrix as mechanical authority. Ships dark — the ρ ≥ 0.7 validation gate
   *  FAILED (best-in-family ρ ≈ 0.69; see
   *  docs/reports/2026-09-10-derived-chemistry-validation.md), so the authored
   *  matrix remains authoritative until the curated layer is reconciled.
   *  When on, a chemistry pair score change can shift group formation (chemistry
   *  is 28% of the pair score) — quantified by the `simulate:groups`
   *  derived-chemistry comparison arm (AC-10.5).
   *  Env fallback: DERIVED_CHEMISTRY_ENABLED (default: false). */
  derivedChemistryEnabled: "DERIVED_CHEMISTRY_ENABLED",
  /** 街头盲盒用户入口开关（2026-11-26 暂时收起）。When false, hides every
   * user-facing Flash entry (Discover card, teaser hero banner, arrival
   * coachmark street row) and renders Flash pages in their closed state,
   * without touching the master switch or the subpackage. Env fallback:
   * ALANG_ENTRY_ENABLED (default: false). */
  alangEntryEnabled: "ALANG_ENTRY_ENABLED",
  /** Alang/Flash digital-NPC kill-switch. When false, hides the legacy Alang
   * prototype and all formal Flash routes. Env fallback: ALANG_ENABLED
   * (default: false). */
  alangEnabled: "ALANG_ENABLED",
  /** Flash teaser hero takeover (sprint_20261009_flash_teaser_mode): when true
   * AND alangEnabled is false, the Discover hero promo banner renders the
   * 街头盲盒「未拆的盒子」teaser variant D for users who already hold an
   * archetype. Manual ops switch for launch-window buzz; auto-noops once
   * alangEnabled flips on (precedence interlock, no date logic).
   * Env fallback: FLASH_TEASER_HERO_ENABLED (default: false). */
  flashTeaserHeroEnabled: "FLASH_TEASER_HERO_ENABLED",
  /** Shenzhen GPS restriction for formal Flash. Production remains locked. */
  flashShenzhenLocationGateEnabled: "FLASH_SHENZHEN_LOCATION_GATE_ENABLED",
  /** Non-production QA escape hatch for restarting the same active Flash task. */
  flashTaskRetryTestEnabled: "FLASH_TASK_RETRY_TEST_ENABLED",
  /** Non-production QA escape hatch for completing the formal Flash arrival
   * and delivery chain from any valid GCJ-02 coordinate. */
  flashAnyLocationArrivalTestEnabled: "FLASH_ANY_LOCATION_ARRIVAL_TEST_ENABLED",
  /** Flash story episode v2 engine (multi-node state-driven branching).
   *  Enabled: v2 content (content.v === 2) routes through the v2 engine;
   *  v1 content keeps the flat-content path unchanged. Disable via env
   *  FLASH_STORY_V2_ENABLED=false for instant rollback. */
  flashStoryV2Enabled: "FLASH_STORY_V2_ENABLED",
  /** 叙事动作层（sprint_20260821_3kmkkw, AC-07）：interaction 节点结果提交开关。
   *  默认 false（ship dark）；staging 验收后由 super_admin 开启。关闭时服务端
   *  对 interaction 节点透明应用审核过的 defaultResultId 效果并推进到
   *  fallbackNext，不丢失或重复故事进度。
   *  Env fallback: FLASH_STORY_ACTIONS_ENABLED (default: false). */
  flashStoryActionsEnabled: "FLASH_STORY_ACTIONS_ENABLED",
  /** Optional reviewed-plan AI enrichment for Flash NPC responses. The model
   * never owns settlement, progress, fragments, endings, or traversal. */
  flashStoryAiResponsesEnabled: "FLASH_STORY_AI_RESPONSES_ENABLED",
  /** Social Icebreaker five-pattern social haptic grammar (Nudge / Your-turn /
   *  Confirm / Reveal / Celebration) fired from session-state transitions on
   *  the session page. Ships dark until the field protocols (playbook §5)
   *  validate pattern distinguishability and learnability.
   *  Env fallback: ICEBREAKER_HAPTIC_GRAMMAR_ENABLED (default: false). */
  icebreakerHapticGrammarEnabled: "ICEBREAKER_HAPTIC_GRAMMAR_ENABLED",
  /** Social Icebreaker mood-anchored ambient color field (S2): waiting/active/
   *  reveal field on the session page shell + Taro.setKeepScreenOn POCKET
   *  posture. Ships dark until the §5 squint/perf field protocols pass.
   *  Env fallback: ICEBREAKER_MOOD_FIELD_ENABLED (default: false). */
  icebreakerMoodFieldEnabled: "ICEBREAKER_MOOD_FIELD_ENABLED",
  /** Social Icebreaker three-layer glance stack (L1/L2/L3) pilot on warmup +
   *  micro_challenge, bundling the S8 Handshake Bridge opening ritual and S4
   *  weighted motion on those pilot surfaces. Ships dark until the Wave-3
   *  squint/eyes-up field protocols pass.
   *  Env fallback: ICEBREAKER_GLANCE_STACK_ENABLED (default: false). */
  icebreakerGlanceStackEnabled: "ICEBREAKER_GLANCE_STACK_ENABLED",
  /** S6 group-synchronized beats: gates BOTH server emission (state-free
   *  SOCIAL_GROUP_BEAT triggers from transition/reveal choke points) AND the
   *  mini-program's WS room join. Ships dark until the venue WS reliability
   *  field test passes (playbook §10 ruling 6 flag-on precondition).
   *  Env fallback: ICEBREAKER_GROUP_BEATS_ENABLED (default: false). */
  icebreakerGroupBeatsEnabled: "ICEBREAKER_GROUP_BEATS_ENABLED",
  /** M1 bounded Xiaoyue facilitation copilot: deterministic observation,
   *  host-gated Ask and one warmup topic-rotation action. ON by default
   *  (product decision 2026-10-26); the flag remains the kill switch.
   *  Env fallback: ICEBREAKER_AGENT_COPILOT_ENABLED (default: true). */
  icebreakerAgentCopilotEnabled: "ICEBREAKER_AGENT_COPILOT_ENABLED",
  /** W5 (gm-debrief): feed matched-roster signals (archetype composition,
   *  shared interests, mood, energy arc) into run-plan compilation and the
   *  warmup / micro-challenge / mini-script generators. When false the whole
   *  pipeline is byte-identical to pre-W5 behavior (no extra reads, no prompt
   *  or phase-selection change). Ships dark. Env fallback:
   *  ICEBREAKER_MATCHING_AWARE_ENABLED (default: true). */
  icebreakerMatchingAwareEnabled: "ICEBREAKER_MATCHING_AWARE_ENABLED",
  /** S9 audio seasoning: delicate sub-1s ticks mirroring the S1 haptic
   *  grammar, fired alongside the haptic only. Ships dark until S1's grammar
   *  is field-validated (playbook ruling 3/9).
   *  Env fallback: ICEBREAKER_AUDIO_ENABLED (default: false). */
  icebreakerAudioEnabled: "ICEBREAKER_AUDIO_ENABLED",
  /** Squad-unboxing pocket-deck collapse kill-switch. When false, the
   *  mini-program hides the "收起卡组" trigger and collapseDeck() is a no-op,
   *  so the deck stays in the fan phase. Users who previously collapsed stay
   *  collapsed (no forced re-fan).
   *  Env fallback: SQUAD_UNBOXING_POCKET_DECK_ENABLED (default: true). */
  squadUnboxingPocketDeckEnabled: "SQUAD_UNBOXING_POCKET_DECK_ENABLED",
  /** HD-2D Identity Stage background parallax scene. When false, the profile
   *  tab renders the existing static identity card without the multi-plane
   *  depth background. Env fallback: PROFILE_IDENTITY_STAGE_ENABLED
   *  (default: true). */
  profileIdentityStageEnabled: "PROFILE_IDENTITY_STAGE_ENABLED",
  /** Per-flow kill gate for the Flow 2 blind-box lifecycle overlay
   *  (blind-box-lifecycle, shown once after first pool registration). When
   *  false, registration success skips the overlay and shows the standard
   *  success toast + terminal state. Env fallback: FLOW_LIFECYCLE_ENABLED
   *  (default: true). */
  flowLifecycleEnabled: "FLOW_LIFECYCLE_ENABLED",
  /** Pool-registration Step 0 in-letter teaser strip (悦仔-voiced "what
   *  happens after you join" node row inside XiaoyueLetterCard). Ships dark.
   *  Env fallback: POOL_TEASER_ENABLED (default: false). */
  poolTeaserEnabled: "POOL_TEASER_ENABLED",
  /** Tier-1 semantic content moderation via WeChat msgSecCheck. When on,
   *  user-input text that passes the deterministic Tier-0 filter is also
   *  checked by msgSecCheck (fail-open, 250ms budget; late verdicts are
   *  enforced in the background). Default ON since 2026-10-22 — the only
   *  reason to switch it off is a msgSecCheck outage, not review posture.
   *  Env fallback: CONTENT_MODERATION_MSGSECCHECK_ENABLED (default: true). */
  contentModerationMsgSecCheckEnabled: "CONTENT_MODERATION_MSGSECCHECK_ENABLED",
  /** Severe-tier fail-closed content moderation (decision-table rows 2/3 of
   *  content-mod-s1). When false, warning-tier Tier-0 violations are allowed
   *  through (still logged, NOT escalated) as an emergency rollback; the
   *  severe tier stays unconditionally blocking regardless of this flag.
   *  Read fail-closed: callers must use getFeatureFlag(key, true). Env
   *  fallback: CONTENT_MODERATION_SEVERE_FAIL_CLOSED_ENABLED (default: true). */
  contentModerationSevereFailClosedEnabled: "CONTENT_MODERATION_SEVERE_FAIL_CLOSED_ENABLED",
  /** Phase 0 安心补位 (2026-08-27, sprint post-reveal-phase0 M1): pre-reveal
   *  cancel (registration matchStatus != 'matched') issues a real full refund —
   *  money via the claimPaymentForRefund atomic claim, credits via
   *  transactional reversal before delete. When false, pre-reveal cancel keeps
   *  exact legacy behavior (delete row, no refund). Independent from
   *  noRefundAfterReveal (either can roll back alone).
   *  Env fallback: PRE_REVEAL_REFUND_ENABLED (default: false). */
  preRevealRefundEnabled: "PRE_REVEAL_REFUND_ENABLED",
  /** Phase 0 安心补位 (2026-08-27, sprint post-reveal-phase0 M1): post-reveal
   *  cancel (registration matchStatus = 'matched') forfeits the fee and runs
   *  honest-group hygiene — memberCount decrement, event_attendance cancelled,
   *  remaining-member notifications, collapse (<4) → stayer refunds, WeCom +
   *  audit. When false, post-reveal cancel keeps exact legacy behavior.
   *  Env fallback: NO_REFUND_AFTER_REVEAL_ENABLED (default: false). */
  noRefundAfterReveal: "NO_REFUND_AFTER_REVEAL_ENABLED",
  /** Checkout subscription upsell (2026-10-11): gates the 悦聚月卡 subscription
   *  upsell card on the event-ticket checkout flow. Client renders the card
   *  only when this flag is true; pricing rides the additive
   *  `subscriptionPlans` field on GET /api/payments/ritual-context, which is
   *  always present regardless of this flag. Ships dark.
   *  Env fallback: CHECKOUT_SUBSCRIPTION_UPSELL_ENABLED (default: false). */
  checkoutSubscriptionUpsellEnabled: "CHECKOUT_SUBSCRIPTION_UPSELL_ENABLED",
  /** C4 GuidanceQueue orchestrator (onboarding guidance iteration, 2026-08-27):
   *  server-persisted seen-state, ≤1 tip per session arbitration, and the
   *  discover arrival-coachmark absorption. Ships dark — flag-on happens only
   *  after the D7 2-week baseline. Env fallback: GUIDANCE_QUEUE_ENABLED
   *  (default: false). */
  guidanceQueueEnabled: "GUIDANCE_QUEUE_ENABLED",
  /** C5 discover registration spotlight (beacon + price caption). Skeleton
   *  registration in W1; consumed in W3. Env fallback:
   *  DISCOVER_SPOTLIGHT_ENABLED (default: false). */
  discoverSpotlightEnabled: "DISCOVER_SPOTLIGHT_ENABLED",
  /** A1 landing 3-beat step micro-loop. Skeleton registration in W1; consumed
   *  in W2a. Env fallback: LANDING_STEP_LOOP_ENABLED (default: false). */
  landingStepLoopEnabled: "LANDING_STEP_LOOP_ENABLED",
  /** A2 test-intro WHY line via shared copy. Skeleton registration in W1;
   *  consumed in W2b. Env fallback: TEST_INTRO_WHY_LINE_ENABLED
   *  (default: false). */
  testIntroWhyLineEnabled: "TEST_INTRO_WHY_LINE_ENABLED",
  /** B3 in-test gather-glow on answer submit. Skeleton registration in W1;
   *  consumed in W4. Env fallback: TEST_GATHER_GLOW_ENABLED (default: false). */
  testGatherGlowEnabled: "TEST_GATHER_GLOW_ENABLED",
  /** MiniScript V2 P2 gameplay layer (2026-08-28, sprint miniscript-v2-p2):
   *  evidence presentation (present-evidence) + two-round suspect→motive
   *  voting (open-motive-vote). Resolved once at mini_script phase entry and
   *  snapshotted into session state (miniScriptV2Enabled) — mid-session flips
   *  never affect a live session. Flag-off degrades to the single-step vote
   *  with no evidence surface. Env fallback:
   *  MINISCRIPT_EVIDENCE_VOTE_V2_ENABLED (default: false). */
  miniscriptEvidenceVoteV2Enabled: "MINISCRIPT_EVIDENCE_VOTE_V2_ENABLED",
  /** Lie Detective V2 (2026-09-16, sprint wave1-2-lieDetectiveV2Enabled):
   *  DB-backed successor to the env-only LIE_DETECTIVE_MODE gate. Resolved
   *  ONCE at lie_detective phase entry and snapshotted into session state
   *  (state.lieDetectiveMode) — mid-session flips never affect a live
   *  session. Resolution order: single-test session override → this flag →
   *  legacy env LIE_DETECTIVE_MODE fallback → 'v1'. Flag-off === today's
   *  exact V1-default behavior. OPS PRECONDITION (contract AC-09): before
   *  setting this flag true in any environment, confirm that environment's
   *  LIE_DETECTIVE_MODE is unset or 'v1', or flag-OFF will not equal V1.
   *  Env fallback: LIE_DETECTIVE_V2_ENABLED (default: false). */
  lieDetectiveV2Enabled: "LIE_DETECTIVE_V2_ENABLED",
  /** Personality Dice Choose-Your-Prompt (2026-09-17, sprint
   *  wave1-3-personalityDiceChooseMode): DB-backed kill switch over an
   *  ALREADY-LIVE behavior. Resolved ONCE at session start (POST /start) and
   *  snapshotted into session state
   *  (state.personalityDiceChooseModeEnabled) — mid-session flips never affect
   *  a live session. Resolution order: session snapshot → this DB flag → env
   *  PERSONALITY_DICE_CHOOSE_MODE_ENABLED → default true. Flag-off returns all
   *  NEW sessions to single-dare mode (legacy shape).
   *  OPS PRECONDITION (contract AC-09, INVERTED vs wave1-2): before creating
   *  the first DB row in an environment, record that environment's
   *  PERSONALITY_DICE_CHOOSE_MODE_ENABLED posture and confirm with product that
   *  choose-mode is intended ON there — an accidental DB false row kills a LIVE
   *  feature; an accidental DB true row silently overrides an intentional env
   *  false.
   *  Env fallback: PERSONALITY_DICE_CHOOSE_MODE_ENABLED (default: true). */
  personalityDiceChooseModeEnabled: "PERSONALITY_DICE_CHOOSE_MODE_ENABLED",
  /** Auction V2 (2026-09-17, sprint wave2-auctionV2): DB-backed kill switch
   *  for the auction redesign — tap-only bid ladder, outbid/all-in group
   *  beats, isAllIn ceremony, two-act finale via auctionLotResults, economy
   *  clamp + vibe-aware prompt v3 + 12-item rotated fallback bank. Resolved
   *  ONCE at auction phase entry and snapshotted into session state
   *  (state.auctionV2Enabled) — mid-session flips never affect a live
   *  session. undefined ≡ flag-off === today's exact V1 auction behavior.
   *  OPS PRECONDITIONS (contract AC-10): before setting true in any
   *  environment, record that environment's SOCIAL_ICEBREAKER_ENABLE_AUCTION
   *  posture, capture the Wave 0.6 bid-participation baseline, land the
   *  fallback-bank + award-name human copy reviews, and confirm the
   *  mini-program build carrying the client ACs is live there.
   *  Env fallback: AUCTION_V2_ENABLED (default: false). */
  auctionV2Enabled: "AUCTION_V2_ENABLED",
  /** Highlights Injector (2026-09-17, sprint wave3-highlightsInjector): Wave 3
   *  Context Injector Phase 2 — rule-based extraction of aggregate session
   *  highlights (quip_battle most-upvoted quip, lie_detective V2 closest
   *  finish, warmup discussed topics) on every transitionPhase, injected as
   *  a 【本场高光】 block into warmup / micro_challenge / personality_dice /
   *  recap prompts. Resolved ONCE at session start (POST /start) and
   *  snapshotted into session state (state.highlightsInjectorEnabled) —
   *  mid-session flips never affect a live session. undefined ≡ flag-off ===
   *  today's exact behavior in prompt text AND AITrace promptVersions
   *  (paired *_HL constants are selected only when highlights are actually
   *  injected). Privacy canon: aggregate-only — no userId/displayName.
   *  OPS NOTE: before setting true in any environment, confirm that
   *  environment's HIGHLIGHTS_INJECTOR_ENABLED is unset (recorded in the
   *  Wave 1.5 flag matrix).
   *  Env fallback: HIGHLIGHTS_INJECTOR_ENABLED (default: false). */
  highlightsInjectorEnabled: "HIGHLIGHTS_INJECTOR_ENABLED",
  /** Session Glow 高光值 (2026-09-18, sprint wave4-sessionGlow): Wave 4 cozy
   *  meta — silent server-authoritative glow-point accumulation at the
   *  transitionPhase PRE-CLEANUP choke point, honest data-derived medals
   *  (shuffle fallback structurally unreachable when ON), server-derived
   *  recapSnapshot.glow (tiers/medals/tableLine, NO recap LLM wiring), and
   *  the recap 「今晚的高光」 client block. Resolved ONCE at session start
   *  (POST /start) and snapshotted into session state
   *  (state.sessionGlowEnabled) — mid-session flips never affect a live
   *  session. undefined ≡ flag-off ≡ byte-for-byte today's recap (payload,
   *  medals, prompt text/versions). Named `sessionGlow` (NOT
   *  `icebreakerHighlightsMeta`) to stay visually distinct from
   *  `highlightsInjectorEnabled` in the admin flag list (spec §1.3 — the
   *  two flags are independently killable and must never be confused).
   *  Privacy canon: other players' point breakdowns never leave the server
   *  (sanitizeStateForClient projection); numbers never render on screen.
   *  OPS NOTE (contract AC-11): before setting true in any environment —
   *  (a) 🔴 copy sign-off on tier words / floor / empty-state / tableLine /
   *  breakdown labels (packages/shared/src/copy/sessionGlow.ts);
   *  (b) the mini-program build carrying the client ACs is live there;
   *  (c) confirm that environment's SESSION_GLOW_ENABLED is unset;
   *  (d) Wave 5 baselines captured (recap dwell, moment-card rate,
   *  floor-tier share). Health metric: medal honesty rate MUST be 100% when
   *  ON (any <100% = P1, spec D6).
   *  Env fallback: SESSION_GLOW_ENABLED (default: false). */
  sessionGlowEnabled: "SESSION_GLOW_ENABLED",
  /** Entry-card insight v2 (sprint entry-card-insight-v2, Amendment A1
   *  AC-18): the three-line「悦仔的观察」reveal + evidence pills on the
   *  onboarding profile-review card. v2 is the SHIPPED state — this flag is
   *  the same-day rollback lever, not a rollout gate. When killed (DB row
   *  false or env ENTRY_CARD_INSIGHT_V2_ENABLED=false), the client falls
   *  back to the legacy single-line insightLine UI + the original 200ms
   *  welcome-gift timing. The server route keeps returning the full v2
   *  payload either way (insightLine is always populated, REL-02).
   *  Env fallback: ENTRY_CARD_INSIGHT_V2_ENABLED (default: true). */
  entryCardInsightV2Enabled: "ENTRY_CARD_INSIGHT_V2_ENABLED",
  /** Industry cohort count (2026-10-15): read-only
   *  GET /api/inference/industry-cohort-count — session-scoped count of
   *  same-city + same-industry-category peers for the authenticated user.
   *  Privacy min-count: raw counts < 10 and missing city/category both return
   *  { count: null }; a non-null count is always the exact cohort count.
   *  Default TRUE (product decision); the flag is a kill switch only — when
   *  false the endpoint returns { count: null } fail-closed without touching
   *  the identity/cohort queries. Env fallback:
   *  INDUSTRY_COHORT_COUNT_ENABLED (default: true). */
  industryCohortCountEnabled: "INDUSTRY_COHORT_COUNT_ENABLED",
  /** WeChat contact-ID collection (2026-10-16, spec
   *  docs/design/wechat-id-collection-spec-20261016.md): gates the
   *  event-feedback conditional 微信号 step (A) and the revealed remedy card
   *  (C) in the mini-program, plus the POST /api/user/wechat-contact endpoint
   *  (503 when off). Ships dark — flag-on happens only after the pre-launch
   *  baseline pull (spec §6). Env fallback: WECHAT_ID_COLLECTION_ENABLED
   *  (default: false). */
  wechatIdCollectionEnabled: "WECHAT_ID_COLLECTION_ENABLED",
  /** Icebreaker Wave 3 (sprint icebreaker-uiux-wave3, contract AC-02): gates
   *  client visibility of the five per-phase `*ContentStatus` fields
   *  (quip/undercover/groupMirror/auction/dice), the `leftUserIds` leave
   *  marker, and the derived `hostUnreachable` signal on social-icebreaker
   *  session payloads. Ships dark — flag OFF = `sanitizeStateForClient`
   *  strips every Wave-3 field, so snapshots stay byte-identical to
   *  pre-Wave-3 (fail-closed; old clients see zero change). The server-side
   *  writes (generate routes, POST /:id/leave) are NOT gated — only the
   *  projection is. Env fallback: ICEBREAKER_CONTENT_STATUS_ENABLED
   *  (default: false). */
  icebreakerContentStatusEnabled: "ICEBREAKER_CONTENT_STATUS_ENABLED",
  icebreakerAcknowledgmentBeatEnabled: "ICEBREAKER_ACKNOWLEDGMENT_BEAT_ENABLED",
  feedbackAcknowledgmentItemEnabled: "FEEDBACK_ACKNOWLEDGMENT_ITEM_ENABLED",
  /** Recap share poster + forward pathway (2026-10-20, spec
   *  docs/deliberations/2026-10-20-recap-share-and-quip-chips-spec.md 规格一):
   *  gates the recap 「存下这张高光卡」/「直接存卡」 canvas-poster CTAs and the
   *  page-level useShareAppMessage registration on the social-icebreaker
   *  session page. Pure client render — zero server route/DTO/schema change;
   *  save/share telemetry rides the existing moment-card-event whitelist
   *  ('save'/'share' actions, previously zero-caller). Flag OFF = the recap
   *  moment panel keeps the single 「看完了」 button, no CardFlip 直接存卡,
   *  and no onShareAppMessage registration (··· menu unchanged).
   *  Env fallback: RECAP_SHARE_POSTER_ENABLED (default: false). */
  recapSharePosterEnabled: "RECAP_SHARE_POSTER_ENABLED",
  /** Quip 灵感 chips (2026-10-20, spec
   *  docs/deliberations/2026-10-20-recap-share-and-quip-chips-spec.md 规格二):
   *  gates the quip_battle answer-phase 灵感起手 chips — a deterministic
   *  3-chip static-curation sentence-starter row under each prompt input
   *  (triple seed sessionId∥promptId∥userId; zero LLM, zero requests, zero
   *  AIGC label — curated, not generated). Pure client render — zero server
   *  route/DTO/schema change; the quip_chip_shown/tap/adopted funnel rides
   *  the existing social-icebreaker analytics whitelist. Flag OFF = the
   *  answer phase is byte-identical legacy (zero render, zero events).
   *  Env fallback: QUIP_INSPIRATION_CHIPS_ENABLED (default: false). */
  quipInspirationChipsEnabled: "QUIP_INSPIRATION_CHIPS_ENABLED",
  /** P1c 游客预告卡 (2026-10-20, 对标平台 contract AC-08): master gate for the
   *  guest-safe event preview GET /api/event-pools/guest-preview. Server-side
   *  dual gate — flag ON AND qualified supply ≥ 3 — resolves fail-closed to
   *  200 + [] so guests never see an error page. Ships dark (default false).
   *  Env fallback: GUEST_EVENT_PREVIEW_ENABLED (default: false). */
  guestEventPreviewEnabled: "GUEST_EVENT_PREVIEW_ENABLED",
  /** Reveal-gated mutual connection selection (G0, 2026-11-10 —
   *  docs/strategy/2026-11-10-icebreaker-commercial-execution-plan.md §3.5).
   *  ON  — 0–5 selection, second side stops at `mutual_pending`, identities +
   *        WeChat snapshots are released only by the reveal sweep at the
   *        window's revealAt (next 21:00 Asia/Shanghai at-or-after start+24h),
   *        the shell returns only the caller's own `pendingReveal`.
   *  OFF — legacy immediate `pending -> mutual` with an instant WeChat
   *        snapshot, plus the legacy peer-facing pending-request list. This is
   *        the default; rollback = flip the flag back to false (5s LRU).
   *  Env fallback: MUTUAL_SELECTION_V2_ENABLED (default: false). */
  mutualSelectionV2Enabled: "MUTUAL_SELECTION_V2_ENABLED",
};

/**
 * Default values for flags when neither the DB row nor the env var is set.
 *
 * INVARIANT (enforced by `__tests__/featureFlagDefaultsContract.test.ts`):
 *   1. Every key in FLAG_ENV_MAP MUST have an entry here.
 *   2. The value MUST equal the fallback the call sites pass to
 *      `getFeatureFlag(key, fallback)`.
 *
 * Why it matters: `getFeatureFlag()` resolves
 * `DEFAULT_FLAG_VALUES[key] ?? fallback`, but `listFeatureFlags()` — which
 * powers the admin portal — resolves `DEFAULT_FLAG_VALUES[key] ?? false`.
 * A missing entry therefore makes the portal report 关闭 / 来源:默认值 for a
 * flag that is actually running with a call-site fallback of `true`. That
 * mismatch silently mislabelled 18 live features (智能职业识别 among them).
 */
export const DEFAULT_FLAG_VALUES: Record<string, boolean> = {
  /** 匹配结果人工复核 — 2026-10-22 明确关闭（冷启动姿态）。
   *  开着它，每次排桌都会停在 operatorReviewStatus='pending'，派生链路
   *  （通知 / 场地分配 / 邀请奖励）全部不执行，用户看到的是「排桌中」卡死。
   *  冷启动阶段没有值班运营，必须显式关；要做人工复核时连同 SOP + 告警一起开。 */
  matchingOperatorReviewEnabled: false,
  /** D3 临期准入曲线 — default OFF; pilot/global rollout is a separate scope. */
  pairFloorCurveEnabled: false,
  /** Auto-refund pipeline (2026-08-05) — default ON; ops kill switch. */
  autoRefundEnabled: true,
  /** 双人成行 — default ON; ships enabled. */
  duoRegistrationEnabled: true,
  /** Subscribe-message reminder scheduler (2026-09-16) — default ON;
   *  individual moments stay dark until their WECHAT_SUBSCRIBE_TMPL_* env
   *  var is set. Explicit so the admin toggle UI matches the runtime
   *  default (getFeatureFlag(key, true)). */
  subscribeRemindersEnabled: true,
  /** Pool completion sweep — default ON; completes pools automatically at
   *  event start +3h so "event ended" UX no longer depends on manual admin
   *  PATCH. */
  poolCompletionSweepEnabled: true,
  /** Sentinel policy-pending — see FLAG_ENV_MAP note. Explicitly off so the
   *  admin toggle UI and listFeatureFlags() show a stable default. */
  matchNeverMeetSentinel: false,
  /** Chemistry calibration read path is Phase-3 scope — Phase 0 only
   *  accumulates stats. Explicitly off; see FLAG_ENV_MAP note. */
  matchChemistryCalibrationEnabled: false,
  /** Item 5 composition gates ship dark until the Monte Carlo gate-on arm
   *  validates M9/M10; see FLAG_ENV_MAP note. */
  compositionGatesEnabled: false,
  /** W2 table-viability floor ships ON (product decision 2026-09-11). Kill
   *  switch: env TABLE_VIABILITY_FLOOR_ENABLED=false or an admin toggle.
   *  Item5's composition gates subsume the floor when they are on. */
  tableViabilityFloorEnabled: true,
  /** W6 anti-clique novelty constraint ships dark (false) until calibrated.
   *  Inert in the gate-off simulation (no lookup) and behind the flag elsewhere. */
  matchHistoryNoveltyEnabled: false,
  /** Item 10 derived chemistry ships dark — the ρ ≥ 0.7 validation gate FAILED
   *  (≈0.69 ceiling); see FLAG_ENV_MAP note. Explicit false so the admin toggle
   *  UI and listFeatureFlags() show a stable default. */
  derivedChemistryEnabled: false,
  /** 惊艳开局包 P1/P2 — both default off until test-pool dual-run
   *  validation; see FLAG_ENV_MAP notes and docs/systems/MAGNETISM_ENGINE.md. */
  magnetismGroupRulesEnabled: false,
  magnetismWeightProfileV2Enabled: false,
  profileRedesignEnabled: true,
  /** Wave C custom interests ship dark until the shadow gate is clean. */
  customInterestsMatchingEnabled: false,
  profilePixelAvatarEnabled: false,
  /** Gathering room ships dark until room art + presence flow are verified. */
  gatheringRoomEnabled: false,
  /** 场地专属优惠 ships dark：需真实 Step 0/真机验收与池级保底配置后才开。 */
  venueDealsEnabled: false,
  /** 报名页承诺独立暗发；只有保底配置与真实 Step 0 验收完成后才可开启。 */
  venueDealPromiseEnabled: false,
  /** Payment Ritual V2 ships dark until 0111 is applied to staging/prod. */
  paymentRitualV2Enabled: false,
  /** Events-card open-box entry ships ON: the sealed card is the entry the
   *  reveal ceremony was missing, and one flip reverts both it and the route. */
  eventCardOpenBoxEntryEnabled: true,
  /** Share poster mini-program code ships ON (2026-10-14) — primary
   *  friend-conversion lever on the personality share card; every failure
   *  mode fails open to a copy-only CTA band. Kill switch for WeChat API
   *  issues. */
  shareQrCodeEnabled: true,
  /** Haptic grammar ships dark until the playbook §5 field protocols pass. */
  icebreakerHapticGrammarEnabled: false,
  /** Mood field ships dark until the §5 squint/perf field protocols pass. */
  icebreakerMoodFieldEnabled: false,
  /** Glance-stack pilot ships dark until the Wave-3 field protocols pass. */
  icebreakerGlanceStackEnabled: false,
  /** Group beats ship dark until the venue WS field test passes (ruling 6). */
  icebreakerGroupBeatsEnabled: false,
  /** M1 copilot is ON by default (2026-10-26 product decision); flag is the
   *  kill switch. Off restores byte-identical legacy warmup behaviour. */
  icebreakerAgentCopilotEnabled: true,
  /** W5 matching-aware personalization is ON by default (2026-10-28 product
   *  decision; user accepted the parked-feature risk). The flag is the kill
   *  switch: setting it false restores byte-identical pre-W5 behaviour. */
  icebreakerMatchingAwareEnabled: true,
  /** Audio seasoning ships dark until S1's grammar is field-validated. */
  icebreakerAudioEnabled: false,
  equipmentRewardsEnabled: false,
  personalStoryEnabled: false,
  profileIdentityStageEnabled: true,
  flashShenzhenLocationGateEnabled: true,
  flashTaskRetryTestEnabled: false,
  flashAnyLocationArrivalTestEnabled: false,
  flashStoryV2Enabled: true,
  /** 叙事动作层 ship dark — 见 FLAG_ENV_MAP 注释与契约 AC-07。 */
  flashStoryActionsEnabled: false,
  flashStoryAiResponsesEnabled: false,
  /** Tier-1 semantic moderation (WeChat msgSecCheck) is ON by default. The
   *  check is budget-bounded (see CONTENT_MODERATION_TIER1_BUDGET_MS) and
   *  fails open, so latency is bounded regardless. Ops can still disable via
   *  env CONTENT_MODERATION_MSGSECCHECK_ENABLED=false or an admin toggle. */
  contentModerationMsgSecCheckEnabled: true,
  /** Severe-tier fail-closed moderation — default ON. When disabled, only
   *  warning-tier Tier-0 violations are let through (logged, not escalated);
   *  the severe tier remains unconditionally blocking. */
  contentModerationSevereFailClosedEnabled: true,
  /** Phase 0 安心补位 — both ship dark (default off = exact legacy cancel
   *  behavior); explicit false so the admin toggle UI and listFeatureFlags()
   *  show a stable default. Flags are independent (M1). */
  preRevealRefundEnabled: false,
  noRefundAfterReveal: false,
  /** Checkout subscription upsell ships dark; explicit false so the admin
   *  toggle UI and listFeatureFlags() show a stable default. */
  checkoutSubscriptionUpsellEnabled: false,
  /** Onboarding guidance iteration (2026-08-27) — all 5 ship dark in W1;
   *  explicit false so the admin toggle UI and listFeatureFlags() show a
   *  stable default. Flag-on only after the D7 2-week baseline. */
  guidanceQueueEnabled: false,
  discoverSpotlightEnabled: false,
  landingStepLoopEnabled: false,
  testIntroWhyLineEnabled: false,
  testGatherGlowEnabled: false,
  /** MiniScript V2 P2 ships dark; explicit false so the admin toggle UI and
   *  listFeatureFlags() show a stable default. */
  miniscriptEvidenceVoteV2Enabled: false,
  /** Lie Detective V2 ships dark (V1 stays the default) until the 游戏性大版本
   *  release train flips it; explicit false so the admin toggle UI and
   *  listFeatureFlags() show a stable default. */
  lieDetectiveV2Enabled: false,
  /** Personality Dice Choose-Your-Prompt is LIVE-BY-DEFAULT: all 8 read sites
   *  default ON, `.env.example` ships =true, and the deploy scripts write the
   *  env var only when the GitHub repo variable is non-empty, so an unset var
   *  yields today's choose-mode behavior. Explicit true so the admin toggle UI
   *  and listFeatureFlags() show a stable default AND an unset env preserves
   *  the live feature. Any other value would silently turn a live feature off.
   *  See the FLAG_ENV_MAP note for the AC-09 ops precondition. */
  personalityDiceChooseModeEnabled: true,
  /** Auction V2 ships dark (V1 stays the default) until the 游戏性大版本
   *  release train flips it; explicit false so the admin toggle UI and
   *  listFeatureFlags() show a stable default. Flag-off === today's exact
   *  auction behavior. See the FLAG_ENV_MAP note for the AC-10 preconditions. */
  auctionV2Enabled: false,
  /** Highlights Injector ships dark until the 游戏性大版本 release train flips
   *  it; explicit false so the admin toggle UI and listFeatureFlags() show a
   *  stable default. Flag-off === today's exact prompt text, session state,
   *  and AITrace promptVersions (contract AC-08/AC-09). */
  highlightsInjectorEnabled: false,
  /** Session Glow 高光值 ships dark until the 游戏性大版本 release train
   *  flips it; explicit false so the admin toggle UI and listFeatureFlags()
   *  show a stable default. Flag-off === byte-for-byte today's recap payload,
   *  medal behavior (shuffle fallback intact), and prompt text/versions
   *  (contract AC-08). See the FLAG_ENV_MAP note for the AC-11 preconditions. */
  sessionGlowEnabled: false,
  /** T7 budget-aware assignment degradation ships dark; explicit false so the
   *  admin toggle UI and listFeatureFlags() show a stable default. Flag-off is
   *  byte-for-byte the legacy budget path (see FLAG_ENV_MAP note). */
  budgetAdjacencyEnabled: false,
  /** Entry-card insight v2 is the SHIPPED state (Amendment A1 AC-18) — default
   *  true so an unset env/DB row keeps v2 live; the flag exists purely as the
   *  rollback lever to the legacy single-line UI. */
  entryCardInsightV2Enabled: true,
  /** Industry cohort count ships ON (product decision 2026-10-15); the flag
   *  is a kill switch only. Explicit true so the admin toggle UI and
   *  listFeatureFlags() show a stable default AND an unset env keeps the
   *  endpoint live. */
  industryCohortCountEnabled: true,
  /** WeChat contact-ID collection ships dark until the spec §6 baseline pull;
   *  explicit false so the admin toggle UI and listFeatureFlags() show a
   *  stable default. Flag-off = byte-identical current production behavior. */
  wechatIdCollectionEnabled: false,
  /** Icebreaker Wave 3 content-status projection ships dark (contract AC-02);
   *  explicit false so the admin toggle UI and listFeatureFlags() show a
   *  stable default. Flag-off = byte-identical pre-Wave-3 snapshots. */
  icebreakerContentStatusEnabled: false,
  icebreakerAcknowledgmentBeatEnabled: false,
  feedbackAcknowledgmentItemEnabled: false,
  /** Recap share poster ships dark (2026-10-20 spec 规格一); explicit false
   *  so the admin toggle UI and listFeatureFlags() show a stable default.
   *  Flag-off = zero share surface on the recap (byte-identical legacy). */
  recapSharePosterEnabled: false,
  /** Quip 灵感 chips ship dark (2026-10-20 spec 规格二); explicit false so
   *  the admin toggle UI and listFeatureFlags() show a stable default.
   *  Flag-off = byte-identical legacy answer phase (zero chips). */
  quipInspirationChipsEnabled: false,
  /** P1c 游客预告卡 ships dark (2026-10-20, 对标平台 contract AC-08); explicit
   *  false so the admin toggle UI and listFeatureFlags() show a stable
   *  default. Flag-off = guest-preview endpoint answers 200 + [] (fail-closed,
   *  zero guest surface). */
  guestEventPreviewEnabled: false,

  // ── Completeness backfill (2026-10-22) ────────────────────────────────
  // 30 keys that were in FLAG_ENV_MAP but missing here. Every value below
  // mirrors the existing call-site fallback EXACTLY, so this backfill changes
  // zero runtime behavior — it only stops the admin portal from reporting
  // 「关闭 / 来源:默认值」 for features that are actually running. See the
  // invariant note above DEFAULT_FLAG_VALUES.

  // 已上线能力：调用点 fallback = true，缺省值必须与之一致。
  /** 智能职业识别（AI 职业分类 overlay）— 调用点 true；生产已启用。 */
  smartProfession: true,
  /** 匹配结果实时揭晓 — 调用点 true；生产已启用。 */
  matchingLiveReveal: true,
  /** 冰局流程模板编译器 — 调用点 true（buildAuthUserResponse + runPlanService）。 */
  runPlanTemplatesEnabled: true,
  /** 人格结果分享海报 — 调用点 true；好友转化主入口。 */
  personalityShareEnabled: true,
  /** 命格转盘揭晓动画 — 调用点 true。 */
  personalitySlotAnimationEnabled: true,
  /** 转盘三维鼓面曲率 — 调用点 true（2.5D 回退由客户端常量控制）。 */
  personalitySlotCurvatureEnabled: true,
  /** 转盘快节奏时序 — 调用点 true（与 dramatic 互斥，dramatic 优先）。 */
  personalitySlotProfileFast: true,
  /** 发现页活动横幅 — 调用点 true。 */
  promoBannerEnabled: true,
  /** 答题回声动画 — 调用点 true。 */
  personalityTestEchoEnabled: true,
  /** 拖拽揭晓桌友 — 调用点 true。 */
  squadUnboxingDragRevealEnabled: true,
  /** 揭晓前预告文案池 V2 — 调用点 true。 */
  squadUnboxingTeaseV2Enabled: true,
  /** 桌友卡收起（pocket deck）— 调用点 true。 */
  squadUnboxingPocketDeckEnabled: true,
  /** 活动报名总开关 — 调用点 true（userEventPools 两处）；关闭即停报名。 */
  registrationEnabled: true,
  /** 自定义冰局模式（自由局）— 调用点 true（5 处）。 */
  socialIcebreakerCustomModeEnabled: true,
  /** 活动卡报名人数角标 — 调用点 true。 */
  oracleCardCornerStatEnabled: true,
  /** 场地自动分配 — 调用点 true（matchingPostMatchEffects）；关闭需手工派场。 */
  venueAssignmentEnabled: true,
  /** 报名页人格拼图预览 — 调用点 true。 */
  personaSnapshotEnabled: true,
  /** 报名后盲盒生命周期动效 — 调用点 true。 */
  flowLifecycleEnabled: true,

  // 显式关闭的能力：调用点 fallback = false。此前只是「隐式缺省」，
  // 现在显式登记，使后台「来源:默认值」与运行时完全一致。
  /** 引导重置（设置内自助重走引导，终身 5 次）— 调用点 false。 */
  restartOnboarding: false,
  /** M2 登录时机实验 — 默认关闭；admin toggle + kill switch。 */
  onboardingLoginTimingExperiment: false,
  /** 引导强制跳过按钮（内部测试工具）— 调用点 false。 */
  onboardingForceSkip: false,
  /** 冰局主持人强制结束（内部测试工具）— 调用点 false。 */
  socialIcebreakerClientForceEnd: false,
  /** 转盘戏剧化时序 — 调用点 false（优先级高于快节奏）。 */
  personalitySlotProfileDramatic: false,
  /** 动态分享短片（服务端 ffmpeg 合成）— 调用点 false。 */
  shareAnimatedClipEnabled: false,
  /** 支付系统总闸 — 调用点 false；必须由 env PAYMENTS_ENABLED 显式开启。 */
  paymentsEnabled: false,
  /** 组合主视觉（squad composed hero）— 调用点 false。 */
  socialSquadComposedHeroEnabled: false,
  /** 匹配状态页拼图悬念前奏 — 调用点 false。 */
  matchingPuzzlePreludeEnabled: false,
  /** AI 生成内容角标 — 2026-10-22 改为默认开启（合规姿态）。
   *  「AI 生成」标识是微信对 AIGC 的强制要求，关闭等于裸奔。渲染仍是
   *  fail-closed：只有内容确实由模型生成时才出角标，纯模板/兜底内容不打标。 */
  aigcLabelsEnabled: true,
  /** 街头盲盒用户入口 — 调用点 false（暂时收起未完成的功能）。 */
  alangEntryEnabled: false,
  /** 街头盲盒总开关 — 调用点 false；生产另有深圳定位硬门。 */
  alangEnabled: false,
  /** 街头盲盒上线预热横幅 — 调用点 false（alangEnabled 开启后自动失效）。 */
  flashTeaserHeroEnabled: false,
  /** 活动池预告条（W4 消费方尚未接线）— 调用点 false。 */
  poolTeaserEnabled: false,
  /** 24h 待揭晓互选（G0, 2026-11-10）— 调用点 false；关闭即回到即时 mutual
   *  旧行为（含对端 pending 请求列表）。 */
  mutualSelectionV2Enabled: false,
};

const cache = new Map<string, { value: boolean; ts: number }>();
const CACHE_TTL_MS = 5_000;
const isTest = process.env.NODE_ENV === "test" || process.env.VITEST === "true";

function envToBool(key: string, fallback = false): boolean {
  const val = process.env[key];
  if (val === undefined) return fallback;
  return val.toLowerCase() === "true";
}

async function fetchFromDb(flagKey: string): Promise<
  | { value: boolean; updatedAt: Date | null; updatedBy: string | null }
  | null
> {
  try {
    const [row] = await db
      .select({
        value: featureFlags.value,
        updatedAt: featureFlags.updatedAt,
        updatedBy: featureFlags.updatedBy,
      })
      .from(featureFlags)
      .where(eq(featureFlags.key, flagKey))
      .limit(1);
    if (row) {
      return {
        value: row.value.toLowerCase() === "true",
        updatedAt: row.updatedAt,
        updatedBy: row.updatedBy,
      };
    }
  } catch (err) {
    logger.warn("[FeatureFlags] DB lookup failed, falling back to env", {
      flagKey,
      error: String(err),
    });
  }
  return null;
}

/**
 * Resolve a boolean feature flag.
 * @param flagKey — camelCase flag name (e.g. 'matchingLiveReveal')
 * @param fallback — default when DB and env are both absent
 */
export async function getFeatureFlag(
  flagKey: string,
  fallback = false,
): Promise<boolean> {
  if (!isTest) {
    const cached = cache.get(flagKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.value;
    }
  }

  const dbRow = await fetchFromDb(flagKey);
  const effectiveFallback = DEFAULT_FLAG_VALUES[flagKey] ?? fallback;
  const resolved =
    dbRow !== null ? dbRow.value : envToBool(FLAG_ENV_MAP[flagKey] ?? "", effectiveFallback);

  if (!isTest) {
    cache.set(flagKey, { value: resolved, ts: Date.now() });
  }
  return resolved;
}

/**
 * Synchronous version for paths that cannot await.
 * Reads from env var only (no DB round-trip).
 */
export function getFeatureFlagSync(flagKey: string, fallback = false): boolean {
  const cached = cache.get(flagKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.value;
  }
  const effectiveFallback = DEFAULT_FLAG_VALUES[flagKey] ?? fallback;
  const resolved = envToBool(FLAG_ENV_MAP[flagKey] ?? "", effectiveFallback);
  cache.set(flagKey, { value: resolved, ts: Date.now() });
  return resolved;
}

/**
 * Refresh a single flag (useful after admin update).
 */
export async function refreshFeatureFlag(flagKey: string): Promise<boolean> {
  cache.delete(flagKey);
  return getFeatureFlag(flagKey);
}

/**
 * List all known flags with their resolved values.
 */
export async function listFeatureFlags(): Promise<
  Array<{
    key: string;
    value: boolean;
    source: "db" | "env" | "fallback";
    updatedAt: string | null;
    updatedBy: string | null;
  }>
> {
  const results: Array<{
    key: string;
    value: boolean;
    source: "db" | "env" | "fallback";
    updatedAt: string | null;
    updatedBy: string | null;
  }> = [];

  for (const [key, envKey] of Object.entries(FLAG_ENV_MAP)) {
    const dbRow = await fetchFromDb(key);
    if (dbRow !== null) {
      results.push({
        key,
        value: dbRow.value,
        source: "db",
        updatedAt: dbRow.updatedAt ? dbRow.updatedAt.toISOString() : null,
        updatedBy: dbRow.updatedBy,
      });
    } else {
      const fallbackValue = DEFAULT_FLAG_VALUES[key] ?? false;
      const envVal = process.env[envKey];
      results.push({
        key,
        value: envToBool(envKey, fallbackValue),
        source: envVal !== undefined ? "env" : "fallback",
        updatedAt: null,
        updatedBy: null,
      });
    }
  }

  return results;
}
