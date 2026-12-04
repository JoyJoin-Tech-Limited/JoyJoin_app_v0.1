/**
 * buildAuthUserResponse — shared auth-user response builder
 *
 * Extracted from routes/domains/auth.ts so that composite shells (Profile,
 * Discover, etc.) can return the exact same sanitized user shape as
 * GET /api/auth/user without duplicating logic.
 */

import type { AuthUserResponse } from "@shared/api";
import { buildMascotConfigFromEnv } from "@shared/mascotConfig";
import type { TierDisplayFlags } from "@shared/socialIcebreakerTierManifest";
import { sanitizeAuthUser } from "../auth/sanitizeAuthUser";
import { peekCachedAnalysis } from "../xiaoyueAnalysisService";
import type { ArchetypeAnalysisInput } from "../xiaoyueAnalysisService";
import { storage } from "../storage";
import { logger } from "./logger";
import { computeOnboardingNextStep } from "./computeOnboardingNextStep";
import { resolveEntitlementMode } from "./entitlement";
import { getFeatureFlag } from "./featureFlags";
import { isSingleTestMode } from "./isSingleTestMode";
import { getServerEnabledPhases } from "../socialIcebreakerPhaseConfig";

// Module-level cached mascot config (env vars are immutable after startup)
const mascotConfig = buildMascotConfigFromEnv({
  MASCOT_DISPLAY_NAME: process.env.MASCOT_DISPLAY_NAME,
  MASCOT_BACKSTORY_ENABLED: process.env.MASCOT_BACKSTORY_ENABLED,
  MASCOT_ORIGIN_LORE_ENABLED: process.env.MASCOT_ORIGIN_LORE_ENABLED,
});

const VALID_GLOW_VARIANTS: TierDisplayFlags['glowVariant'][] = ['default', 'tipsy', 'kill'];
const resolvedGlowVariant = VALID_GLOW_VARIANTS.includes(
  process.env.SOCIAL_ICEBREAKER_GLOW_TIER_VARIANT as TierDisplayFlags['glowVariant']
)
  ? (process.env.SOCIAL_ICEBREAKER_GLOW_TIER_VARIANT as TierDisplayFlags['glowVariant'])
  : 'default';

/**
 * Build a complete AuthUserResponse for a given userId.
 * Mirrors the logic in GET /api/auth/user exactly.
 */
export async function buildAuthUserResponse(userId: string): Promise<AuthUserResponse | null> {
  const user = await storage.getUser(userId);
  if (!user) {
    return null;
  }

  const profileEssentialComplete = !!(
    user.displayName &&
    user.gender &&
    user.currentCity
  );

  const profileExtendedComplete = !!(
    user.educationLevel &&
    (user.industryNicheLabel || user.industryCategoryLabel) &&
    user.hometownRegionCity
  );

  let activeAssessmentSessionId: string | null = null;
  try {
    const activeSession = await storage.getAssessmentSessionByUser(userId);
    if (activeSession?.id) {
      activeAssessmentSessionId = activeSession.id;
    }
  } catch (e) {
    logger.warn('Assessment session lookup failed (non-critical)', {
      userId,
      error: e instanceof Error ? e.message : String(e),
    });
  }

  const nextStep = computeOnboardingNextStep(user);

  const tierDisplayFlags: TierDisplayFlags = {
    glowVariant: resolvedGlowVariant,
  };

  let xiaoyueAnalysis: NonNullable<AuthUserResponse['xiaoyueAnalysis']> | null = null;
  // The results sheet rebuilds its six-dimension cover from this payload. The
  // V4 result endpoint only carries traitScores while the session is fresh, so
  // a returning user (auth hydration only) would otherwise render an empty
  // cover. Deliver the persisted role result with the auth user instead.
  let persistedTraitScores: Record<string, number> | undefined;
  if (user.primaryArchetype) {
    try {
      const roleResult = await storage.getRoleResult(userId);
      if (roleResult) {
        // Legacy rows (testVersion 1) store the 0-10 scale; V2+ already stores
        // 0-100. Normalize here so both shapes reach the client identically.
        const normalizeTrait = (value: number | null | undefined): number | null => {
          if (typeof value !== 'number' || !Number.isFinite(value)) return null;
          const scaled = roleResult.testVersion === 1 ? value * 10 : value;
          return Math.max(0, Math.min(100, Math.round(scaled)));
        };
        const deliveredTraits: Record<string, number | null> = {
          A: normalizeTrait(roleResult.affinityScore),
          O: normalizeTrait(roleResult.opennessScore),
          C: normalizeTrait(roleResult.conscientiousnessScore),
          E: normalizeTrait(roleResult.emotionalStabilityScore),
          X: normalizeTrait(roleResult.extraversionScore),
          P: normalizeTrait(roleResult.positivityScore),
        };
        const complete = Object.entries(deliveredTraits).every(([, value]) => value !== null);
        if (complete) {
          persistedTraitScores = Object.fromEntries(
            Object.entries(deliveredTraits).map(([key, value]) => [key, value as number]),
          );
        }
        const analysisInput: ArchetypeAnalysisInput = {
          archetype: user.primaryArchetype,
          secondaryArchetype: user.secondaryArchetype ?? null,
          traitScores: {
            affinity: roleResult.affinityScore ?? 50,
            openness: roleResult.opennessScore ?? 50,
            conscientiousness: roleResult.conscientiousnessScore ?? 50,
            emotionalStability: roleResult.emotionalStabilityScore ?? 50,
            extraversion: roleResult.extraversionScore ?? 50,
            positivity: roleResult.positivityScore ?? 50,
          },
        };
        const cached = peekCachedAnalysis(analysisInput);
        if (cached) {
          const { ...publicResult } = cached;
          xiaoyueAnalysis = publicResult;
        }
      }
    } catch (e) {
      logger.warn('Xiaoyue analysis cache lookup failed (non-critical)', {
        userId,
        archetype: user.primaryArchetype,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

const [
    restartOnboarding,
    smartProfession,
    onboardingForceSkip,
    matchingLiveReveal,
    socialIcebreakerClientForceEnd,
    runPlanTemplatesEnabled,
    promoBannerEnabled,
    personalitySlotAnimationEnabled,
    personalitySlotCurvatureEnabled,
    personalityShareEnabled,
    paymentsEnabledFlag,
    personalityTestEchoEnabled,
    squadUnboxingDragRevealEnabled,
    squadUnboxingTeaseV2Enabled,
    socialSquadComposedHeroEnabled,
    socialIcebreakerCustomModeEnabled,
    profileRedesignEnabled,
    profilePixelAvatarEnabled,
    gatheringRoomEnabled,
    venueDealsEnabled,
    venueDealPromiseEnabled,
    paymentRitualV2Enabled,
    eventCardOpenBoxEntryEnabled,
    icebreakerHapticGrammarEnabled,
    icebreakerMoodFieldEnabled,
    icebreakerGlanceStackEnabled,
    icebreakerGroupBeatsEnabled,
    icebreakerAudioEnabled,
    equipmentRewardsEnabled,
    personalStoryEnabled,
    oracleCardCornerStatEnabled,
    personaSnapshotEnabled,
    matchingPuzzlePreludeEnabled,
    aigcLabelsEnabled,
    matchingOperatorReviewEnabled,
    alangEntryEnabled,
    alangEnabled,
    flashTeaserHeroEnabled,
    flashTaskRetryTestEnabledFlag,
    squadUnboxingPocketDeckEnabled,
    profileIdentityStageEnabled,
    flowLifecycleEnabled,
    poolTeaserEnabled,
    personalitySlotProfileFast,
    personalitySlotProfileDramatic,
    shareAnimatedClipEnabled,
    duoRegistrationEnabled,
    guidanceQueueEnabled,
    discoverSpotlightEnabled,
    landingStepLoopEnabled,
    testIntroWhyLineEnabled,
    testGatherGlowEnabled,
    lieDetectiveV2Enabled,
    personalityDiceChooseModeEnabled,
    preRevealRefundEnabled,
    checkoutSubscriptionUpsellEnabled,
    entryCardInsightV2Enabled,
    wechatIdCollectionEnabled,
    recapSharePosterEnabled,
    quipInspirationChipsEnabled,
    icebreakerAcknowledgmentBeatEnabled,
    feedbackAcknowledgmentItemEnabled,
    entitlementMode,
    onboardingLoginTimingExperiment,
  ] = await Promise.all([
    getFeatureFlag('restartOnboarding', false),
    getFeatureFlag('smartProfession', true),
    (process.env.APP_MODE ?? "production") !== "production"
      ? getFeatureFlag('onboardingForceSkip', false)
      : false,
    getFeatureFlag('matchingLiveReveal', true),
    (process.env.APP_MODE ?? "production") !== "production"
      ? getFeatureFlag('socialIcebreakerClientForceEnd', false)
      : false,
    getFeatureFlag('runPlanTemplatesEnabled', true),
    getFeatureFlag('promoBannerEnabled', true),
    getFeatureFlag('personalitySlotAnimationEnabled', true),
    // WS-5 follow-up (2026-09-02): remote kill switch for the fake-3D slot
    // drum curvature; flag-off flattens to the 2.5D fallback without a release.
    getFeatureFlag('personalitySlotCurvatureEnabled', true),
    getFeatureFlag('personalityShareEnabled', true),
    getFeatureFlag('paymentsEnabled', false),
    getFeatureFlag('personalityTestEchoEnabled', true),
    getFeatureFlag('squadUnboxingDragRevealEnabled', true),
    // Tease V2 文案池 (2026-10-14 PRD): flag off → legacy static tease line.
    getFeatureFlag('squadUnboxingTeaseV2Enabled', true),
    getFeatureFlag('socialSquadComposedHeroEnabled', false),
    getFeatureFlag('socialIcebreakerCustomModeEnabled', true),
    getFeatureFlag('profileRedesignEnabled', true),
    getFeatureFlag('profilePixelAvatarEnabled', false),
    getFeatureFlag('gatheringRoomEnabled', false),
    getFeatureFlag('venueDealsEnabled', false),
    getFeatureFlag('venueDealPromiseEnabled', false),
    getFeatureFlag('paymentRitualV2Enabled', false),
    getFeatureFlag('eventCardOpenBoxEntryEnabled', true),
    getFeatureFlag('icebreakerHapticGrammarEnabled', false),
    getFeatureFlag('icebreakerMoodFieldEnabled', false),
    getFeatureFlag('icebreakerGlanceStackEnabled', false),
    getFeatureFlag('icebreakerGroupBeatsEnabled', false),
    getFeatureFlag('icebreakerAudioEnabled', false),
    getFeatureFlag('equipmentRewardsEnabled', false),
    getFeatureFlag('personalStoryEnabled', false),
    getFeatureFlag('oracleCardCornerStatEnabled', true),
    getFeatureFlag('personaSnapshotEnabled', true),
    getFeatureFlag('matchingPuzzlePreludeEnabled', false),
    getFeatureFlag('aigcLabelsEnabled', true),
    getFeatureFlag('matchingOperatorReviewEnabled', false),
    getFeatureFlag('alangEntryEnabled', false),
    getFeatureFlag('alangEnabled', false),
    getFeatureFlag('flashTeaserHeroEnabled', false),
    getFeatureFlag('flashTaskRetryTestEnabled', false),
    getFeatureFlag('squadUnboxingPocketDeckEnabled', true),
    getFeatureFlag('profileIdentityStageEnabled', true),
    getFeatureFlag('flowLifecycleEnabled', true),
    getFeatureFlag('poolTeaserEnabled', false),
    // Default ON since the 2026-08-17 tempo retune (fast is the product
    // default); set the DB flag to false to remotely roll back to baseline.
    getFeatureFlag('personalitySlotProfileFast', true),
    getFeatureFlag('personalitySlotProfileDramatic', false),
    getFeatureFlag('shareAnimatedClipEnabled', false),
    getFeatureFlag('duoRegistrationEnabled', true),
    // Onboarding guidance iteration (2026-08-27) — all 5 registered dark in W1.
    getFeatureFlag('guidanceQueueEnabled', false),
    getFeatureFlag('discoverSpotlightEnabled', false),
    getFeatureFlag('landingStepLoopEnabled', false),
    getFeatureFlag('testIntroWhyLineEnabled', false),
    getFeatureFlag('testGatherGlowEnabled', false),
    // Lie Detective V2 (sprint wave1-2, 2026-09-16): DB-backed, ships dark;
    // session-state snapshot is the runtime authority — this is exposure only.
    getFeatureFlag('lieDetectiveV2Enabled', false),
    // Personality Dice Choose-Your-Prompt (sprint wave1-3, 2026-09-17):
    // live-by-default kill switch; the session snapshot is the runtime
    // authority — this is legacy-session backstop exposure only.
    getFeatureFlag('personalityDiceChooseModeEnabled', true),
    // 安心补位 Phase 0 (2026-08-27): exposed 2026-10-11 so the mini-program
    // can render the matched-state cancel affordance with the correct policy
    // copy. Ships dark; flag-off = exact legacy cancel behavior.
    getFeatureFlag('preRevealRefundEnabled', false),
    // Checkout subscription upsell (2026-10-11): gates the 悦聚月卡 upsell
    // card on the event-ticket checkout. Ships dark.
    getFeatureFlag('checkoutSubscriptionUpsellEnabled', false),
    // Entry-card insight v2 (sprint entry-card-insight-v2, Amendment A1
    // AC-18): v2 is the shipped state — default true; the flag is the
    // same-day rollback lever to the legacy single-line UI + gift timing.
    getFeatureFlag('entryCardInsightV2Enabled', true),
    // WeChat contact-ID collection (2026-10-16 spec): gates the event-feedback
    // 微信号 step + revealed remedy card. Ships dark until the §6 baseline.
    getFeatureFlag('wechatIdCollectionEnabled', false),
    // Recap share poster (2026-10-20 spec 规格一): gates the recap canvas
    // poster CTAs + the session page's forward registration. Ships dark;
    // flag-off = zero share surface on the recap.
    getFeatureFlag('recapSharePosterEnabled', false),
    // Quip 灵感 chips (2026-10-20 spec 规格二): gates the quip_battle
    // answer-phase static-curation chips row. Ships dark; flag-off =
    // byte-identical legacy answer phase (zero render, zero events).
    getFeatureFlag('quipInspirationChipsEnabled', false),
    getFeatureFlag('icebreakerAcknowledgmentBeatEnabled', false),
    getFeatureFlag('feedbackAcknowledgmentItemEnabled', false),
    // Server-resolved entitlement signal (pool-registration gate semantics via
    // lib/entitlement.ts), joined into the flag batch so the cold-start auth
    // hot path resolves it in parallel (N-7 pre-ship finding). Fail-open: a
    // null signal only disables client-side optimism — the registration gate
    // itself remains the authorization authority (fail-closed there).
    resolveEntitlementMode(userId)
      .then((r) => r.mode)
      .catch((e) => {
        logger.warn('Entitlement mode lookup failed (non-critical)', {
          userId,
          error: e instanceof Error ? e.message : String(e),
        });
        return null;
      }),
    getFeatureFlag('onboardingLoginTimingExperiment', false),
  ]);

  // Never expose client debug surfaces in production, even if a stale
  // ENABLE_SINGLE_TEST_MODE variable is accidentally present.
  const singleTestMode =
    (process.env.APP_MODE ?? 'production') !== 'production' && isSingleTestMode();
  const appMode: 'production' | 'test' = singleTestMode ? 'test' : 'production';

  // mini_script (迷你剧本杀) is env-driven, not a DB flag: expose the resolved
  // phase enablement so the mini-program can list it in the tier preview and
  // the custom game picker instead of leaking an unavailable phase.
  const miniScriptPhaseEnabled = getServerEnabledPhases().includes('mini_script');

  const authUserResponse: AuthUserResponse = {
    ...sanitizeAuthUser(user),
    appMode,
    singleTestMode,
    entitlementMode,
    nextStep,
    profileEssentialComplete,
    profileExtendedComplete,
    activeAssessmentSessionId,
    paymentsEnabled: paymentsEnabledFlag,
    // Guidance queue seen-state rides the auth hydration additively (zero new
    // round-trips). Normalized: always a parsed object, {} when the DB column
    // is NULL. Overrides the raw spread value above.
    seenGuidance: user.seenGuidance ?? {},
    mascotDisplayName: mascotConfig.displayName,
    mascotBackstory: mascotConfig.backstory,
    tierDisplayFlags,
    xiaoyueAnalysis,
    traitScores: persistedTraitScores,
    restartsRemaining: Math.max(0, 5 - (user.onboardingRestartCount ?? 0)),
    features: {
      restartOnboarding,
      onboardingLoginTimingExperiment,
      smartProfession,
      onboardingForceSkip,
      matchingLiveReveal,
      socialIcebreakerClientForceEnd,
      runPlanTemplatesEnabled,
      promoBannerEnabled,
      personalitySlotAnimationEnabled,
      /** WS-5 follow-up (2026-09-02): remote kill switch for the fake-3D
       *  slot drum curvature (2.5D fallback when false). */
      personalitySlotCurvatureEnabled,
      /** K3 Phase 1+ timing-profile selection (dramatic wins over fast). */
      personalitySlotProfileFast,
      personalitySlotProfileDramatic,
      /** K3 Phase 3 / B3: server-composed animated share clip. */
      shareAnimatedClipEnabled,
      personalityShareEnabled,
      paymentsEnabled: paymentsEnabledFlag,
      personalityTestEchoEnabled,
      squadUnboxingDragRevealEnabled,
      /** Tease V2 预告片文案池 (2026-10-14 PRD). */
      squadUnboxingTeaseV2Enabled,
      socialSquadComposedHeroEnabled,
      socialIcebreakerCustomModeEnabled,
      socialIcebreakerMiniScriptEnabled: miniScriptPhaseEnabled,
      profileRedesignEnabled,
      profilePixelAvatarEnabled,
      /** Gathering room (集结房间) entry CTAs + room page. */
      gatheringRoomEnabled,
      /** 场地专属优惠票券卡（S3）用户可见开关，默认暗发。 */
      venueDealsEnabled,
      venueDealPromiseEnabled,
      /** Payment Ritual V2 (payment page ritual copy/overlay). */
      paymentRitualV2Enabled,
      /** Events-card sealed table entry into the reveal ceremony. */
      eventCardOpenBoxEntryEnabled,
      icebreakerAcknowledgmentBeatEnabled,
      feedbackAcknowledgmentItemEnabled,
      /** Social Icebreaker social haptic grammar (ships dark). */
      icebreakerHapticGrammarEnabled,
      /** Social Icebreaker mood-anchored ambient field (ships dark). */
      icebreakerMoodFieldEnabled,
      /** Social Icebreaker glance-stack pilot (ships dark). */
      icebreakerGlanceStackEnabled,
      /** Social Icebreaker group beats (ships dark; gates emit + join). */
      icebreakerGroupBeatsEnabled,
      /** Social Icebreaker audio seasoning (ships dark; mirrors the S1 grammar). */
      icebreakerAudioEnabled,
      equipmentRewardsEnabled,
      personalStoryEnabled,
      oracleCardCornerStatEnabled,
      personaSnapshotEnabled,
      matchingPuzzlePreludeEnabled,
      aigcLabelsEnabled,
      matchingOperatorReviewEnabled,
      alangEntryEnabled,
      alangEnabled,
      /** Flash teaser hero takeover (ships dark; interlocked to !alangEnabled). */
      flashTeaserHeroEnabled,
      flashTaskRetryTestEnabled:
        (process.env.APP_MODE ?? 'production') !== 'production' && flashTaskRetryTestEnabledFlag,
      squadUnboxingPocketDeckEnabled,
      profileIdentityStageEnabled,
      flowLifecycleEnabled,
      poolTeaserEnabled,
      duoRegistrationEnabled,
      /** Onboarding guidance iteration (2026-08-27) — all 5 ship dark in W1;
       *  W2–W4 consume them. Never flipped on as part of W1. */
      guidanceQueueEnabled,
      discoverSpotlightEnabled,
      landingStepLoopEnabled,
      testIntroWhyLineEnabled,
      testGatherGlowEnabled,
      /** Lie Detective V2 (ships dark; session snapshot is runtime authority). */
      lieDetectiveV2Enabled,
      /** Personality Dice Choose-Your-Prompt (live-by-default; session snapshot
       *  is the runtime authority — backstops legacy sessions only). */
      personalityDiceChooseMode: personalityDiceChooseModeEnabled,
      /** 安心补位 Phase 0: pre-reveal cancel issues a real full refund.
       *  Default: false (exact legacy cancel behavior). */
      preRevealRefundEnabled,
      /** Checkout subscription upsell (悦聚月卡 card on ticket checkout).
       *  Default: false. */
      checkoutSubscriptionUpsellEnabled,
      /** Entry-card insight v2 three-line reveal on profile-review. Default:
       *  true (shipped state); false = rollback to legacy single-line UI. */
      entryCardInsightV2Enabled,
      /** WeChat contact-ID collection (ships dark): event-feedback 微信号
       *  conditional step + revealed remedy card. */
      wechatIdCollectionEnabled,
      /** Recap share poster (ships dark): recap 「存下这张高光卡」/「直接存卡」
       *  CTAs + page-level forward registration on the session page. */
      recapSharePosterEnabled,
      /** Quip 灵感 chips (ships dark): quip_battle answer-phase 灵感起手
       *  static-curation chips row (zero LLM / zero AIGC label). */
      quipInspirationChipsEnabled,
    },
  };

  return authUserResponse;
}
