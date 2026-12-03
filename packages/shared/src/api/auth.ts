import type { ApiTransport } from './core.js'
import type { User } from '../schema.js'
import type { OnboardingNextStep } from '../onboarding.js'
import type { MascotBackstory } from '../mascotConfig.js'
import type { TierDisplayFlags } from '../socialIcebreakerTierManifest.js'
import type { XiaoyueAnalysisPublicResult } from '../personality/discovery.js'

export const SENSITIVE_AUTH_USER_FIELD_NAMES = [
  'password',
  'passwordHash',
  'wechatOpenId',
  'wechatSessionKey',
  'sessionKey',
  'session_key',
  'accessToken',
  'access_token',
  'refreshToken',
  'refresh_token',
  'secretKey',
  'secret_key',
  'credential',
  'credentials',
] as const

export type SensitiveAuthUserField = (typeof SENSITIVE_AUTH_USER_FIELD_NAMES)[number]

export type SanitizedAuthUser = Omit<User, SensitiveAuthUserField>

/**
 * Server-resolved pool-registration entitlement signal, computed EXACTLY like
 * the registration gate (`apps/server/src/lib/entitlement.ts`): subscription
 * first (credit read short-circuited), else event-pack credits > 0, else null;
 * APP_MODE=test → literal 'test' (skips both reads).
 */
export type EntitlementMode = 'subscription' | 'event_pack' | 'test' | null

export interface AuthUserResponse extends SanitizedAuthUser {
  /** APP_MODE — 'production' (WeChat OAuth) or 'test' (local phone login). */
  appMode?: 'production' | 'test'
  /** Server-authoritative marker for non-production single-test tools. */
  singleTestMode?: boolean
  /** Entitlement signal for optimistic pool registration (null = no entitlement). */
  entitlementMode?: EntitlementMode
  nextStep: OnboardingNextStep
  profileEssentialComplete: boolean
  profileExtendedComplete: boolean
  activeAssessmentSessionId: string | null
  /**
   * Persisted ACOEXP trait scores (0–100, letter keys) from the newest role
   * result. Sent on the auth payload so a results-page revisit can rebuild the
   * scorecard without an assessment-session round-trip.
   */
  traitScores?: Record<string, number>
  paymentsEnabled: boolean
  birthYear?: number | string | null
  age?: number | string | null
  nickname?: string | null
  topInterests?: string[] | null
  primaryInterests?: string[] | null
  interests?: unknown[] | null
  /** Server-resolved mascot display name (China market). */
  mascotDisplayName?: string
  /** Server-resolved mascot backstory / lore. */
  mascotBackstory?: MascotBackstory
  /** Server-resolved tier display flags. */
  tierDisplayFlags?: TierDisplayFlags
  /** Cached Xiaoyue AI analysis (null when not yet computed). */
  xiaoyueAnalysis?: XiaoyueAnalysisPublicResult | null
  /** Match Compass v1 kill-switch — false hides the dashboard entirely. */
  matchCompassEnabled?: boolean
  /** Number of onboarding restarts remaining (capped at 5). */
  restartsRemaining?: number
  /** Referral code stored in session during login; used to pre-fill pool registration. */
  pendingReferralCode?: string
  /** Guidance queue seen-state (`{ [tipId]: isoDate }`). Always an object on
   *  the wire — `{}` when the DB column is NULL. First-write-wins: timestamps
   *  are the earliest recorded sighting of each tip. */
  seenGuidance: Record<string, string>
  /** Feature flags exposed to the client. */
  features?: {
    restartOnboarding?: boolean
    /** M2 login-timing experiment: B = login after first result screen. */
    onboardingLoginTimingExperiment?: boolean
    smartProfession?: boolean
    onboardingForceSkip?: boolean
    matchingLiveReveal?: boolean
    socialIcebreakerClientForceEnd?: boolean
    /** Personality Dice Choose-Your-Prompt (sprint wave1-3, 2026-09-17;
     *  live-by-default). Wired from the DB flag `personalityDiceChooseModeEnabled`
     *  via GET /api/auth/user. The per-session snapshot
     *  `session.personalityDiceChooseModeEnabled` remains the runtime authority;
     *  this field only backstops legacy sessions whose state predates it. */
    personalityDiceChooseMode?: boolean
    /** When true, the server uses template-driven run plan compilation (3×3 vibe×tier grid +
     *  deep_chat/play_fun/balanced vibes). When false, legacy compileAgentRunPlan() runs unchanged. */
    runPlanTemplatesEnabled?: boolean
    /** When false, disables the personality test share poster generation. */
    personalityShareEnabled?: boolean
    /** When false, skips the slot machine reveal animation and shows static result. */
    personalitySlotAnimationEnabled?: boolean
    /** WS-5 follow-up (2026-09-02): when false, flattens the slot drum's
     *  fake-3D curvature to the 2.5D fallback (scale + opacity only, no
     *  rotateX/perspective) — remote kill switch, no release needed. The
     *  compile-time SLOT_CURVATURE_ENABLE_3D remains the master build switch
     *  (flag AND constant both required for 3D). Default: true. */
    personalitySlotCurvatureEnabled?: boolean
    /** K3 Phase 1+ (2026-08-01): remote-selectable slot timing profile.
     *  personalitySlotProfileDramatic wins over personalitySlotProfileFast;
     *  both false/absent = baseline. */
    personalitySlotProfileFast?: boolean
    personalitySlotProfileDramatic?: boolean
    /** K3 Phase 3 / B3 (2026-08-01): server-composed animated share clip
     *  (muted MP4 of the reveal moment). When false the share artifact stays
     *  the static poster. Default: false. */
    shareAnimatedClipEnabled?: boolean
    /** When false, hides the Hero Promo Banner entirely. Kill switch for the
     *  discover hero. Default: true. */
    promoBannerEnabled?: boolean
    /** When false, falls back to a simple spinner instead of the answer-echo
     *  loading state in the personality test. Default: true. */
    personalityTestEchoEnabled?: boolean
    /** Master kill-switch for the payment system. When false, payment endpoints return 503.
     *  Also surfaced as top-level paymentsEnabled on auth response. */
    paymentsEnabled?: boolean
    /** When false, falls back to the legacy tap button on squad-unboxing.
     *  Kill switch for the drag-to-reveal ribbon. Default: true. */
    squadUnboxingDragRevealEnabled?: boolean
    /** When false, the squad-unboxing resting bubble falls back to the legacy
     *  static instruction line (pre-2026-10-14 tease pool: gold claim /
     *  progress beats / 配置悬念). Instant rollback for the Tease V2 copy.
     *  Default: true. */
    squadUnboxingTeaseV2Enabled?: boolean
    /** When true, renders the composed-hero ready state on squad-unboxing
     *  (redesign). Default: false (keeps existing layout). */
    socialSquadComposedHeroEnabled?: boolean
    /** When false, creation of and tier changes to the custom Social Icebreaker
     *  mode are rejected. Existing preset-tier sessions are unaffected.
     *  Default: true. */
    socialIcebreakerCustomModeEnabled?: boolean
    /** When true, the mini_script (迷你剧本杀) phase is enabled server-side for
     *  this environment, so tier-selector previews may list it and the custom
     *  game picker may offer it. Derived from getServerEnabledPhases().
     *  Default: false (env SOCIAL_ICEBREAKER_ENABLE_MINI_SCRIPT). */
    socialIcebreakerMiniScriptEnabled?: boolean
    /** When true, enables the redesigned profile page UI. Default: true. */
    profileRedesignEnabled?: boolean
    /** Enables the Profile-only pixel avatar stage and My Image entry. */
    profilePixelAvatarEnabled?: boolean
    /** Enables the gathering room (集结房间): entry CTAs on pool-group-detail /
     *  squad-unboxing and the room page itself. Default: false. */
    gatheringRoomEnabled?: boolean
    /** 场地专属优惠票券卡（S3）用户可见开关，默认 false 暗发 */
    venueDealsEnabled?: boolean
    venueDealPromiseEnabled?: boolean
    /** Payment Ritual V2: payment page ritual copy/overlay. Default false. */
    paymentRitualV2Enabled?: boolean
    /** Enables the Events-card open-box entry: a matched-but-unopened table
     *  renders as a sealed card whose capsule goes straight to the reveal
     *  ceremony. Gates both the capsule and the card route. Default: true. */
    eventCardOpenBoxEntryEnabled?: boolean
    icebreakerAcknowledgmentBeatEnabled?: boolean
    feedbackAcknowledgmentItemEnabled?: boolean
    /** Enables the event-feedback WeChat contact-ID collection (conditional
     *  微信号 step + revealed remedy card). Ships dark; default: false. */
    wechatIdCollectionEnabled?: boolean
    /** Enables the Social Icebreaker five-pattern social haptic grammar
     *  (Nudge/Your-turn/Confirm/Reveal/Celebration) fired from session-state
     *  transitions. Default: false. */
    icebreakerHapticGrammarEnabled?: boolean
    /** Enables the Social Icebreaker mood-anchored ambient color field
     *  (waiting/active/reveal field on the session page shell + hold-screen-on
     *  POCKET posture). Default: false. */
    icebreakerMoodFieldEnabled?: boolean
    /** Enables the Social Icebreaker three-layer glance stack (L1/L2/L3) pilot
     *  on warmup + micro_challenge, bundling the Handshake Bridge opening
     *  ritual and S4 weighted motion on those surfaces. Default: false. */
    icebreakerGlanceStackEnabled?: boolean
    /** Enables S6 group-synchronized beats: server emits state-free beat
     *  triggers and the mini-program joins the session's WS room to fire
     *  haptic patterns on receipt. Default: false. */
    icebreakerGroupBeatsEnabled?: boolean
    /** Enables S9 audio seasoning: delicate sub-1s ticks mirroring the S1
     *  haptic grammar, fired alongside the haptic only (never substituting
     *  for it). Ships dark until S1's grammar is field-validated. Default: false. */
    icebreakerAudioEnabled?: boolean
    /** Enables equipment draws, fragments and the fragment-only shop. */
    equipmentRewardsEnabled?: boolean
    /** Enables the private, append-only AI personal story surface. */
    personalStoryEnabled?: boolean
    /** When false, hides the corner participant-count badge on Discover OracleCards.
     *  Default: true. */
    oracleCardCornerStatEnabled?: boolean
    /** When false, hides the aggregate persona puzzle preview card on pool
     *  registration. Default: true. */
    personaSnapshotEnabled?: boolean
    /** When true, the matching-status live-reveal members stage shows an
     *  abstract puzzle-piece prelude instead of the member identity grid.
     *  Default: false. */
    matchingPuzzlePreludeEnabled?: boolean
    /** When true, AIGC labels are rendered on AI-generated surfaces.
     *  The server always returns AIGC meta; the client gates rendering. */
    aigcLabelsEnabled?: boolean
    /** When true, formed matching groups are held for operator approval
     *  before users are notified and venues are assigned. Default false. */
    matchingOperatorReviewEnabled?: boolean
    /** User-facing 街头盲盒 entry kill switch. When false, hides the Discover
     *  card, the teaser hero banner and the arrival-coachmark street row, and
     *  Flash pages render their closed state. Does not touch the master
     *  switch, so the feature can be re-opened without a release.
     *  Default: false. */
    alangEntryEnabled?: boolean
    /** When true, enables the Alang NPC prototype system. Default: false. */
    alangEnabled?: boolean
    /** Flash teaser hero takeover: while alangEnabled is false, the Discover
     *  hero banner renders the 街头盲盒 teaser variant D for users with an
     *  archetype. Manual ops switch; auto-noops once alangEnabled flips on.
     *  Default: false. */
    flashTeaserHeroEnabled?: boolean
    /** Non-production QA mode: allows restarting the same active Flash task. */
    flashTaskRetryTestEnabled?: boolean
    /** When false, hides the "收起卡组" collapse trigger on squad-unboxing and
     *  the deck stays in the fan phase (users already collapsed stay collapsed).
     *  Kill switch for the pocket-deck collapse. Default: true. */
    squadUnboxingPocketDeckEnabled?: boolean
    /** When false, the profile tab renders the existing static identity card
     *  without the HD-2D multi-plane depth background. Default: true. */
    profileIdentityStageEnabled?: boolean
    /** Per-flow kill gate for the Flow 2 blind-box lifecycle overlay
     *  (blind-box-lifecycle post-registration). Default: true. */
    flowLifecycleEnabled?: boolean
    /** When true, the pool-registration Step 0 letter shows the 悦仔-voiced
     *  pre-registration teaser strip. Default: false (ships dark). */
    poolTeaserEnabled?: boolean
    /** 双人成行 (duo registration) kill-switch. Default: true. */
    duoRegistrationEnabled?: boolean
    /** C4 GuidanceQueue orchestrator: server-persisted seen-state, ≤1 tip per
     *  session arbitration, coachmark absorption. Default: false (dark). */
    guidanceQueueEnabled?: boolean
    /** C5 discover registration spotlight (beacon + price caption). Registered
     *  dark in W1, consumed in W3. Default: false. */
    discoverSpotlightEnabled?: boolean
    /** A1 landing 3-beat step micro-loop. Registered dark in W1, consumed in
     *  W2a. Default: false. */
    landingStepLoopEnabled?: boolean
    /** A2 test-intro WHY line via shared copy. Registered dark in W1, consumed
     *  in W2b. Default: false. */
    testIntroWhyLineEnabled?: boolean
    /** B3 in-test gather-glow on answer submit. Registered dark in W1,
     *  consumed in W4. Default: false. */
    testGatherGlowEnabled?: boolean
    /** Lie Detective V2 (user tags + AI fake, "Spot-the-Bot"). Server-side
     *  snapshot authority lives in session state; this flag is exposure for
     *  future client affordances only. Default: false (V1). */
    lieDetectiveV2Enabled?: boolean
    /** 安心补位 Phase 0: when true, pre-reveal cancel issues a real full
     *  refund (money + credits). Client uses this to render the matched-state
     *  cancel affordance with policy-aware copy. Default: false. */
    preRevealRefundEnabled?: boolean
    /** Checkout subscription upsell: when true, the event-ticket checkout
     *  renders the 悦聚月卡 (monthly subscription) upsell card. Plan pricing
     *  rides the additive `subscriptionPlans` field on
     *  GET /api/payments/ritual-context (flag-independent). Default: false. */
    checkoutSubscriptionUpsellEnabled?: boolean
    /** Entry-card insight v2 (sprint entry-card-insight-v2, Amendment A1
     *  AC-18): when true, the profile-review card renders the three-line
     *  reveal + evidence pills; when false, the client rolls back to the
     *  legacy single-line insightLine UI + original welcome-gift timing.
     *  Default: true (v2 is the shipped state; the flag is a rollback lever). */
    entryCardInsightV2Enabled?: boolean
    /** Recap share poster (2026-10-20 spec 规格一): when true, the icebreaker
     *  recap renders the 「存下这张高光卡」/「直接存卡」 canvas-poster CTAs and
     *  registers the page-level forward (useShareAppMessage); when false, the
     *  recap has zero share surface (byte-identical legacy).
     *  Default: false (ships dark). */
    recapSharePosterEnabled?: boolean
    /** Quip 灵感 chips (2026-10-20 spec 规格二): when true, the quip_battle
     *  answer phase renders a deterministic 3-chip static-curation
     *  sentence-starter row under each prompt input; when false, the answer
     *  phase is byte-identical legacy (zero render, zero events).
     *  Default: false (ships dark). */
    quipInspirationChipsEnabled?: boolean
  }
}

export type AuthUserSummary = AuthUserResponse

export function getCurrentUser(api: ApiTransport): Promise<AuthUserResponse> {
  return api<AuthUserResponse>({ path: '/api/auth/user' })
}
