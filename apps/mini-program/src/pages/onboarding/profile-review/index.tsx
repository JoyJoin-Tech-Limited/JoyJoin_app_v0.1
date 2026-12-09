
import { View, Text, ScrollView, Image, Canvas } from '@tarojs/components'
import Taro, { useDidShow, useDidHide, useRouter } from '@tarojs/taro'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  completeProfileReview,
  getProfileTagline,
  getUserInterests,
  claimWelcomeCoupon,
  type UserInterestsResponse,
} from '@shared/api'
import { getIntentLabel } from '@shared/constants'
import {
  INTEREST_LEVEL_LABELS,
  MACRO_CATEGORY_LABELS,
  type MacroCategory,
} from '@shared/interests'
import { getOnboardingVoiceLine } from '@shared/copy/onboardingVoice'
import {
  getIndustryDisplayLabel,
  resolveOccupationDisplayLabel,
} from '@shared/occupations'
import { STALE_TIME_PROFILE_TAGLINE_MS } from '../../../lib/utils/uiConstants'
import AnalyzingAnimation from '../../../components/loading/AnalyzingAnimation'
import { useMiniRevealMotion } from '../../../hooks/useMiniRevealMotion'
import { haptics } from '../../../lib/utils/haptics'
import { getGenderLabel } from '../../../lib/utils/genderLabel'
import { useAuthGuard } from '../../../hooks/useAuthGuard'
import { useAuth, useInvalidateAuth } from '../../../hooks/useAuth'
import { apiRequest, fetchDiscoverShell, getUserState } from '../../../lib/api/api'
import { getPrefetchEngine, injectDiscoverShellIntoCache } from '../../../lib/prefetchEngine'
import { useOnboardingAnalytics } from '../../../hooks/onboarding/useOnboardingAnalytics'
import { profileAnalytics } from '../../../lib/analytics/profileAnalytics'
import { useStepAbandonGuard } from '../../../hooks/onboarding/useStepAbandonGuard'
import { confirmPersonalityRetest } from '../../../lib/personality/confirmPersonalityRetest'
import { clearAnonymousAssessmentStorage } from '../../../lib/auth/anonymousOnboarding'
import { navigateToMiniProgramNextStep } from '../../../lib/onboarding/onboardingNavigation'
import { MINI_PROGRAM_ROUTES, ONBOARDING_MASCOT_SIZE } from '../../../lib/onboarding/onboardingRoutes'
import { useResetOnShow } from '../../../hooks/useResetOnShow'
import { getMascotDisplayName } from '../../../lib/mascot/mascotDisplay'
import { logError, logInfo } from '../../../lib/utils/logger'
import Button from '../../../components/ui/Button'
import XiaoyueInlineError from '../../../components/mascot/XiaoyueInlineError'
import Card from '../../../components/ui/Card'
import OnboardingLoadingShell, { SHELL_EXIT_HOLD_MS } from '../../../components/loading/OnboardingLoadingShell'
import XiaoyueChatBubble from '../../../components/mascot/XiaoyueChatBubble'
import { useAIGCLabelsEnabled } from '../../../hooks/useAIGCLabelsEnabled'
import InsightRevealCard, {
  type InsightLineFeedbackMeta,
  type InsightRevealCompleteMeta,
  type ProfileTaglineV2Response,
} from '../../../components/onboarding/InsightRevealCard'
import InsightShareEntry from '../../../components/onboarding/InsightShareEntry'
import {
  INSIGHT_POSTER_CANVAS_ID,
  resolveInsightShareVisibility,
} from '../../../lib/onboarding/insightPoster'
import { useInsightPosterShare } from '../../../lib/onboarding/useInsightPosterShare'
import WelcomeGiftCard from '../../../components/onboarding/WelcomeGiftCard'
import BoxJourneySpine from '../../../components/onboarding/BoxJourneySpine'
import { resolveGiftRevealDelayMs, GIFT_REVEAL_CAP_MS } from '../../../lib/onboarding/giftRevealTiming'
import { PROFILE_REVIEW_SUCCESS_DWELL_MS, useProfileReviewCompletion } from './useProfileReviewCompletion'
import { useWelcomeGiftClaim } from './useWelcomeGiftClaim'
import { buildInterestHeatConclusion } from '../../../lib/onboarding/profileFieldAnnotations'
import { buildEntryCardInterestFacts } from '../../../lib/onboarding/entryCardFacts'
import {
  ENTRY_CARD_ASSESSMENT_QUERY_KEY,
  PERSONA_VETO_QUERY_KEY,
  buildEntryCardPersonalityLine,
  splitPersonalityLine,
  toEntryCardTraitScores,
  type EntryCardAssessmentScores,
  type EntryCardTraitScores,
} from '../../../lib/onboarding/entryCardPersonality'
import ProfileArchiveSheet from '../../../components/onboarding/ProfileArchiveSheet'
import EntryCardThesisLine from '../../../components/onboarding/EntryCardThesisLine'
import { acoexpToPersonaScores, buildPersonaKey, buildPersonaLine } from '@shared/occupations/personaCopy'
import { resolvePersonaPrior } from '@shared/occupations/personaPrior'
import { selectConversationHook } from '@shared/occupations/conversationHooks'
import { buildEntryCardFace } from '../../../lib/onboarding/entryCardFace'
import { getArchetypeVisual, getXiaoyueAsset } from '../personality-test/visuals'
import { getDeepContrastArchetypeColor } from '@shared/archetypeColors'
import './index.scss'

const QUERY_TIMEOUT_MS = 12_000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (reason) => {
        clearTimeout(timer)
        reject(reason)
      },
    )
  })
}

function getAgeLabel(user: Record<string, unknown> | undefined): string {
  if (!user) {
    return ''
  }

  if (typeof user.age === 'number' && Number.isFinite(user.age)) {
    return `${user.age}岁`
  }

  if (typeof user.age === 'string' && user.age.trim() !== '') {
    return `${user.age.trim()}岁`
  }

  const birthdate = typeof user.birthdate === 'string' ? user.birthdate : ''
  if (birthdate !== '') {
    const date = new Date(birthdate)
    if (!Number.isNaN(date.getTime())) {
      const today = new Date()
      let age = today.getFullYear() - date.getFullYear()
      const monthDiff = today.getMonth() - date.getMonth()
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
        age -= 1
      }
      if (age > 0) {
        return `${age}岁`
      }
    }
  }

  const birthYear =
    typeof user.birthYear === 'number'
      ? user.birthYear
      : typeof user.birthYear === 'string' && user.birthYear.trim() !== ''
        ? Number(user.birthYear)
        : 0

  if (Number.isFinite(birthYear) && birthYear > 0) {
    return `${new Date().getFullYear() - birthYear}岁`
  }

  return ''
}

export default function ProfileReviewPage() {
  const router = useRouter()
  const { shouldReduceMotion } = useMiniRevealMotion(router?.params)
  // 入场卡 review mode (2026-12-08). The param *requests* a presentation; the
  // server's nextStep *disposes*. A user who still owes an onboarding step must
  // keep the 确认 CTA, so only a completed (or absent) step gets the read-only
  // card — no client flag can fake completion. `useAuth` is read directly
  // because `useAuthGuard`'s own suspension decision depends on this value.
  const requestedReviewMode = router?.params?.mode === 'review'
  const { nextStep: authNextStep } = useAuth()
  const isReviewMode =
    requestedReviewMode && (!authNextStep || authNextStep === 'discover')
  const [isScrolled, setIsScrolled] = useState(false)
  // Review mode settles instead of replaying: the 600ms AnalyzingAnimation is
  // first-reveal ceremony, and on a deliberate revisit it reads as latency.
  const [isRevealReady, setIsRevealReady] = useState(isReviewMode)
  const [isArchiveOpen, setIsArchiveOpen] = useState(false)
  const [isCouponCardVisible, setIsCouponCardVisible] = useState(false)
  // entry-card-insight-v2 (AC-10/D7): the gift card waits for the 悦仔的观察
  // row sequence to land (+1.5s dwell), with a 10s post-reveal hard cap.
  const [insightRowsLanded, setInsightRowsLanded] = useState(false)
  const [giftCapReached, setGiftCapReached] = useState(false)
  // AC-19: bumped on every useDidShow so the insight sequence (and its
  // telemetry emission) re-runs per page visit on swipe-back.
  const [insightReplayNonce, setInsightReplayNonce] = useState(0)
  // Loading-shell continuity bridge (same pattern as essential/extended-data):
  // hold the shell through a short exit fade once auth resolves.
  const [shellFading, setShellFading] = useState(false)
  const [shellDismissed, setShellDismissed] = useState(false)
  const shellRenderedRef = useRef(false)
  const hasTrackedGiftImpressionRef = useRef(false)
  // AC-19: per-visit dedupe for the insight_reveal_complete telemetry event.
  const insightRevealTrackedRef = useRef(false)
  // AC-19 latencyMs anchor: set once when the tagline query first becomes
  // eligible to run (same condition as the query's `enabled`).
  const taglineQueryStartedAtRef = useRef<number | null>(null)
  const hasStagedDiscoverPrefetchRef = useRef(false)
  const isScrolledRef = useRef(false)
  const aigcLabelsEnabled = useAIGCLabelsEnabled()

  // prefers-reduced-motion gating: skip the ceremonial reveal animation when motion is reduced.
  useEffect(() => {
    if (shouldReduceMotion) {
      setIsRevealReady(true)
    }
  }, [shouldReduceMotion])

  const {
    error,
    begin: handleComplete,
    handleHide: handleCompletionHide,
    handleShow: handleCompletionShow,
    isSubmitting,
    isCelebrating,
    isPageExiting,
  } = useProfileReviewCompletion({
    shouldReduceMotion,
    complete: () => withTimeout(completeProfileReview(apiRequest), QUERY_TIMEOUT_MS),
    resolveNextStep: () => withTimeout(getUserState(), QUERY_TIMEOUT_MS),
    navigate: (nextStep) => navigateToMiniProgramNextStep(nextStep ?? undefined, { mode: 'replace' }),
    onServerComplete: () => {
      markReviewCompleted()
      haptics('success')
      logInfo('[ProfileReview] Profile review completed; showing inline confirmation')
      void invalidateAuth()
    },
    onStepCompleted: (nextStep) => {
      analytics.stepCompleted({
        nextStep: nextStep ?? 'unknown',
        hasArchetype: archetype !== '',
        hasInterests: Boolean(interestsData?.totalSelections),
      })
    },
    onNavigate: (nextStep) => {
      logInfo('[ProfileReview] Routing from server nextStep after inline confirmation', { nextStep: nextStep ?? 'unknown' })
      if (nextStep === 'discover' && user?.id) {
        try {
          Taro.setStorageSync(`joyjoin_discover_arrival_pending:${user.id}`, true)
        } catch {
          // Arrival guidance is best-effort and never gates navigation.
        }
      }
    },
    onFailure: (stage, _failure, message) => {
      analytics.errorOccurred(stage === 'complete' && message.includes('网络') ? 'submit_offline' : 'complete_failed', message)
      logError('[ProfileReview] Completion flow failed', { stage, message })
    },
  })

  useDidShow(() => {
    handleCompletionShow()
  })
  useDidHide(() => {
    handleCompletionHide()
  })

  // Review mode opts out of the show-time reveal reset: `useResetOnShow` would
  // otherwise re-arm the unboxing gate on every swipe-back. The other flags are
  // page-stack hygiene and still reset in both modes.
  const resetRevealOnShow = useCallback(
    (value: boolean) => {
      if (isReviewMode) return
      setIsRevealReady(value)
    },
    [isReviewMode],
  )

  useResetOnShow(
    resetRevealOnShow,
    setIsCouponCardVisible,
    setShellFading,
    setInsightRowsLanded,
    setGiftCapReached,
    setIsArchiveOpen,
  )

  // Auth resolves after the first render, so review mode can flip on late.
  // Settle the card without a second analysing pass.
  useEffect(() => {
    if (!isReviewMode || isRevealReady) return
    setIsRevealReady(true)
  }, [isReviewMode, isRevealReady])

  // Reset per-visit impression tracking on swipe-back.
  useDidShow(() => {
    hasTrackedGiftImpressionRef.current = false
    insightRevealTrackedRef.current = false
    hasStagedDiscoverPrefetchRef.current = false
    setInsightReplayNonce((nonce) => nonce + 1)
  })
  const queryClient = useQueryClient()
  const { user, isLoading } = useAuthGuard({
    // Keep the onboarding redirect suspended through inline confirmation and
    // routing so the auth cache cannot trigger a second navigation. Review
    // mode joins it: `profile-review` is an ONBOARDING_STEP, so without this a
    // completed user opening their own card is bounced to the 发现 tab (B1).
    suspendOnboardingRedirect:
      isSubmitting || isPageExiting || isCelebrating || isReviewMode,
  })

  // Loading-shell continuity bridge: hold the shell for a short exit fade
  // once auth resolves so the shell → analyzing-animation swap never flashes
  // a bare background. Reduced motion swaps instantly; a shell that never
  // rendered (fast cached auth) is dismissed without any hold. The fading
  // guard is a ref — see the same effect in essential-data for why the
  // state flag must NOT be a dependency (stuck-shell bug).
  const shellFadingRef = useRef(false)

  useEffect(() => {
    if (isLoading) {
      shellRenderedRef.current = true
      return
    }
    if (shellDismissed || !shellRenderedRef.current) return
    if (shouldReduceMotion) {
      setShellDismissed(true)
      return
    }
    if (shellFadingRef.current) return
    shellFadingRef.current = true
    setShellFading(true)
    const t = setTimeout(() => setShellDismissed(true), SHELL_EXIT_HOLD_MS)
    return () => clearTimeout(t)
  }, [isLoading, shellDismissed, shouldReduceMotion])
  const invalidateAuth = useInvalidateAuth()

  const openEssentialEdit = useCallback(
    (step: string) => {
      if (isCelebrating) return
      void Taro.navigateTo({ url: `${MINI_PROGRAM_ROUTES.essentialData}?from=review&step=${step}` })
    },
    [isCelebrating],
  )

  // Review mode routes edits to the profile editor, never to the
  // essential-data step: that page is also an ONBOARDING_STEP, so a completed
  // user sent there is bounced to 发现 (B3).
  const handleOpenEditProfile = useCallback(() => {
    if (isCelebrating) return
    haptics('light')
    profileAnalytics.track('profile_menu_tap', { menu: 'entry_card_edit' })
    void Taro.navigateTo({ url: MINI_PROGRAM_ROUTES.editProfile }).catch((error) => {
      logError('[ProfileReview] Failed to open the profile editor', {
        message: error instanceof Error ? error.message : String(error),
      })
      void Taro.showToast({ title: '编辑资料没有打开，请稍后再试', icon: 'none' })
    })
  }, [isCelebrating])

  // Retest from the card. The stored result lives server-side, so "clear" means
  // the local anonymous snapshot; reLaunch takes the card out of the stack
  // instead of stacking a second one on top of it. Copy and copy order are the
  // shared gate's — this surface only supplies the source and the outcome
  // telemetry (§8, AC-8).
  const handleCardRetest = useCallback(async () => {
    haptics('light')
    await confirmPersonalityRetest({
      source: 'card',
      analytics: {
        interaction: (event, metadata) => {
          if (event === 'signal_retest_confirm_accepted') {
            profileAnalytics.track('profile_menu_tap', {
              menu: 'entry_card_retest',
              outcome: 'accepted',
            })
          } else if (event === 'signal_retest_confirm_cancelled') {
            profileAnalytics.track('profile_menu_tap', {
              menu: 'entry_card_retest',
              outcome: metadata?.failed ? 'failed' : 'cancelled',
            })
          }
        },
      },
      onConfirmed: () => {
        clearAnonymousAssessmentStorage()
        void Taro.reLaunch({ url: `${MINI_PROGRAM_ROUTES.personalityTest}?mode=restart` })
      },
    })
  }, [])

  // Returning from an edit re-enters this page; refresh the strip so the saved
  // field is visible without a manual reload.
  useDidShow(() => {
    void invalidateAuth()
    void queryClient.invalidateQueries({ queryKey: ['mini-program', 'profile-review-interests'] })
  })
  // B2 — funnel integrity. A review visit must emit ZERO onboarding-analytics
  // rows for this step: `onboardingTerminalRepo` reads a `step_enter` with no
  // matching `step_completed` as churn, so replaying the onboarding instrument
  // would file every card revisit under 注册漏斗 / 卡壳用户. Suppression is per
  // call site because the hooks themselves stay mounted in both modes.
  const analytics = useOnboardingAnalytics('profile-review', {
    enabled: !isLoading && !isReviewMode,
  })

  // `enabled` only gates the auto step_start — every callback still emits, so a
  // review visit has to gate its own calls. One wrapper keeps that in one place
  // (AC-5: zero onboarding-analytics rows originating from a card revisit).
  const trackInteraction = useCallback(
    (action: string, metadata?: Record<string, unknown>) => {
      if (isReviewMode) return
      analytics.interaction(action, metadata)
    },
    [analytics, isReviewMode],
  )

  // R1-3 funnel: single-screen enter/abandon discipline (uniform with the
  // essential-data sub-step and extended-data enter events).
  useEffect(() => {
    if (isLoading || isReviewMode) return
    analytics.stepEnter({ stepId: 'review', stepIndex: 0 })
  }, [analytics, isLoading, isReviewMode])

  // The hook still fires on hide/unload, so the gate lives inside the callback.
  const { markCompleted: markReviewCompleted } = useStepAbandonGuard(() => {
    if (isLoading || isReviewMode) return
    analytics.stepAbandoned('exit', { stepId: 'review', stepIndex: 0 })
  })

  // The gift is progressive enhancement: one live request at a time, safe
  // coded diagnostics, and no dependency in the completion/navigation path.
  const {
    coupon: welcomeCoupon,
    isLoading: isCouponLoading,
    error: couponError,
    retry: retryWelcomeGift,
  } = useWelcomeGiftClaim({
    // AC-9: a review visit is not an onboarding completion, so it must not
    // reach for the 见面礼 (no request, no skeleton, no error region).
    enabled: isRevealReady && Boolean(user) && !isReviewMode,
    claim: () => withTimeout(claimWelcomeCoupon(apiRequest), QUERY_TIMEOUT_MS),
    onError: (giftError) => {
      analytics.errorOccurred(
        'welcome_gift_card_claim_failed',
        giftError.diagnostics.code ?? giftError.diagnostics.category,
      )
      logError('[ProfileReview] Failed to claim welcome coupon', { ...giftError.diagnostics })
    },
  })

  // Replay the gift-card entrance animation when the user swipes back to this
  // page. useDidShow's return value is discarded by Taro, so the timer lives
  // in a ref and is cleared from useDidHide instead.
  const giftReplayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useDidShow(() => {
    if (!welcomeCoupon) return
    if (shouldReduceMotion) {
      setIsCouponCardVisible(true)
      return
    }
    giftReplayTimerRef.current = setTimeout(() => setIsCouponCardVisible(true), 100)
  })
  useDidHide(() => {
    if (giftReplayTimerRef.current) {
      clearTimeout(giftReplayTimerRef.current)
      giftReplayTimerRef.current = null
    }
  })

  // Reduced-motion users should see the card immediately without waiting for animation.
  useEffect(() => {
    if (shouldReduceMotion && welcomeCoupon) {
      setIsCouponCardVisible(true)
    }
  }, [shouldReduceMotion, welcomeCoupon])

  // Predictive Discover shell prefetch remains one-shot and fail-open. It is
  // triggered by the actual entry-card reveal, not a duplicate summary card.
  const stageDiscoverPrefetch = useCallback(() => {
    if (hasStagedDiscoverPrefetchRef.current) return
    hasStagedDiscoverPrefetchRef.current = true

    void getPrefetchEngine(queryClient).run('profile-review-discover', async () => {
      const shell = await fetchDiscoverShell()
      injectDiscoverShellIntoCache(queryClient, shell)
      trackInteraction('profile_review_discover_prefetch_hit', {
        poolCount: shell.pools.items.length,
      })
    })
  }, [queryClient, analytics])

  useEffect(() => {
    // Review mode is not on the way to Discover, so it warms nothing.
    if (!isRevealReady || isReviewMode) return
    stageDiscoverPrefetch()
  }, [isRevealReady, isReviewMode, stageDiscoverPrefetch])

  // Fast confirmers also warm Discover during the short inline success beat.
  useEffect(() => {
    if (!isCelebrating) return
    stageDiscoverPrefetch()
  }, [isCelebrating, stageDiscoverPrefetch])

  const shouldLoadInterests = !isLoading && Boolean(user?.hasCompletedInterestsCarousel)
  const { data: profileTagline, isLoading: isTaglineLoading, isError: isTaglineError } = useQuery({
    queryKey: ['mini-program', 'onboarding-profile-tagline'],
    queryFn: () => withTimeout(getProfileTagline(apiRequest), QUERY_TIMEOUT_MS),
    enabled: !isLoading && Boolean(user),
    staleTime: STALE_TIME_PROFILE_TAGLINE_MS,
    retry: 1,
  })

  // entry-card-insight-v2: v2 shape detection. The shared DTO is landing in
  // parallel (AC-01); cast through the local mirror interface until then.
  const taglineV2 = profileTagline as ProfileTaglineV2Response | undefined
  // AC-18 kill-switch: `features.entryCardInsightV2Enabled` from
  // /api/auth/user. Explicitly false → legacy single-line UI + original 200ms
  // gift timing; true/undefined → v2. Read via a tolerant record cast until
  // the typed shared feature key lands with the parallel server change.
  const entryCardInsightV2Enabled =
    ((user?.features as Record<string, unknown> | undefined)?.entryCardInsightV2Enabled) !== false
  const isV2Insight =
    entryCardInsightV2Enabled && Array.isArray(taglineV2?.lines) && taglineV2.lines.length > 0

  // AC-19 latency anchor: stamp the moment the tagline query first becomes
  // eligible (mirrors the query's `enabled` condition).
  useEffect(() => {
    if (isLoading || !user || taglineQueryStartedAtRef.current !== null) return
    taglineQueryStartedAtRef.current = Date.now()
  }, [isLoading, user])

  // AC-19: fire `insight_reveal_complete` once per page visit when the reveal
  // sequence settles (any shape). The component re-fires per visit via the
  // replay nonce; this ref keeps the emission visit-scoped.
  const handleInsightRevealComplete = useCallback(
    (meta: InsightRevealCompleteMeta) => {
      if (insightRevealTrackedRef.current) return
      insightRevealTrackedRef.current = true
      trackInteraction('insight_reveal_complete', { ...meta })
    },
    [analytics],
  )

  // AC-23/P1: one card-level feedback answer per visit. The component
  // ref-dedupes the vote and forwards the primary reveal row's payload; the
  // page only forwards the anonymous payload to the onboarding analytics channel.
  const handleInsightLineFeedback = useCallback(
    (meta: InsightLineFeedbackMeta) => {
      trackInteraction('insight_line_feedback', { ...meta })
    },
    [analytics],
  )

  // AC-10 hard cap: the gift must enter no later than 10s after isRevealReady,
  // even if the insight sequence (or its query) is still pending.
  useEffect(() => {
    if (!isRevealReady || giftCapReached) return
    const timer = setTimeout(() => setGiftCapReached(true), GIFT_REVEAL_CAP_MS)
    return () => clearTimeout(timer)
  }, [isRevealReady, giftCapReached])

  // Reveal the on-page gift card once the insight sequence has settled:
  // v2 waits for all rows + a 1.5s dwell; tagline error / old shape / cap /
  // reduced-motion all fall back to the original (immediate-ish) path.
  // Keeping this timer separate prevents the fetch effect's welcomeCoupon
  // dependency cleanup from cancelling it and leaving a full-height but
  // transparent gift card in the layout.
  useEffect(() => {
    if (!welcomeCoupon || shouldReduceMotion || isCouponCardVisible) return
    const delay = resolveGiftRevealDelayMs({
      isV2Insight,
      insightRowsLanded,
      isTaglineError,
      shouldReduceMotion,
      giftCapReached,
      v2Enabled: entryCardInsightV2Enabled,
    })
    if (delay === null) return
    const timer = setTimeout(() => setIsCouponCardVisible(true), delay)
    return () => clearTimeout(timer)
  }, [welcomeCoupon, shouldReduceMotion, isCouponCardVisible, isV2Insight, insightRowsLanded, isTaglineError, giftCapReached, entryCardInsightV2Enabled])

  // AC-10: fire `welcome_gift_impression` only on actual exposure of the gift
  // card (any entry path), once per page visit.
  useEffect(() => {
    if (!isCouponCardVisible || !welcomeCoupon || hasTrackedGiftImpressionRef.current) return
    hasTrackedGiftImpressionRef.current = true
    trackInteraction('welcome_gift_impression', {
      code: welcomeCoupon.code,
      discountValue: welcomeCoupon.discountValue,
      isNewlyAwarded: welcomeCoupon.isNewlyAwarded,
    })
  }, [isCouponCardVisible, welcomeCoupon, analytics])

  const {
    data: interestsData,
    isLoading: isInterestsLoading,
    isFetching: isInterestsFetching,
    isError: isInterestsError,
  } = useQuery<UserInterestsResponse | null>({
    queryKey: ['mini-program', 'profile-review-interests'],
    enabled: shouldLoadInterests,
    retry: 1,
    staleTime: 30_000,
    queryFn: async () => {
      try {
        return (await withTimeout(getUserInterests(apiRequest), QUERY_TIMEOUT_MS)) as UserInterestsResponse | null
      } catch (queryError) {
        const statusCode =
          typeof queryError === 'object' && queryError !== null && 'statusCode' in queryError
            ? Number((queryError as { statusCode?: unknown }).statusCode)
            : undefined

        if (statusCode === 404) {
          return null
        }

        throw queryError
      }
    },
  })

  const { data: assessmentResult } = useQuery<EntryCardAssessmentScores | null>({
    queryKey: ENTRY_CARD_ASSESSMENT_QUERY_KEY,
    enabled: !isLoading && Boolean(user),
    retry: 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      try {
        return await withTimeout(
          apiRequest<EntryCardAssessmentScores>({ path: '/api/assessment/result' }),
          QUERY_TIMEOUT_MS,
        )
      } catch (queryError) {
        const statusCode =
          typeof queryError === 'object' && queryError !== null && 'statusCode' in queryError
            ? Number((queryError as { statusCode?: unknown }).statusCode)
            : undefined

        if (statusCode === 404) {
          return null
        }

        throw queryError
      }
    },
  })

  const displayName = (user?.displayName as string) || (user?.nickname as string) || '悦聚用户'
  const ageLabel = getAgeLabel(user as Record<string, unknown> | undefined)
  const archetype = (user?.archetype as string) || (user?.primaryArchetype as string) || ''
  const visual = archetype ? getArchetypeVisual(archetype) : null
  // Small dog-ear/eyebrow text on the peach poster needs the deep cap (L ≤ 32);
  // the bright visual.accentText is for large display shapes only.
  const archiveAccentText = getDeepContrastArchetypeColor(archetype)

  // Preload archetype full-body image to prevent flash on cold start
  useEffect(() => {
    if (!visual?.asset) return
    Taro.getImageInfo({ src: visual.asset }).catch(() => { /* fire-and-forget */ })
  }, [visual?.asset])

  // ── Insight share poster (sprint insight-share-poster, AC-01/AC-03) ──
  // Fail-closed visibility matrix: v2 shape + all rows landed + visual
  // present + AC-18 kill-switch not explicitly off. Quiet entry — zero
  // reward/incentive wording; generation + share layer live in the hook.
  const insightShareVisible = resolveInsightShareVisibility({
    isV2Insight,
    insightRowsLanded,
    hasVisual: visual !== null,
    flagEnabled: entryCardInsightV2Enabled !== false,
  })
  const insightPosterShare = useInsightPosterShare({
    enabled: insightShareVisible,
    analytics,
    displayName,
    archetypeName: visual?.name,
    archetypeAsset: visual?.asset,
    accentText: visual?.accentText,
    lines: taglineV2?.lines ?? [],
    evidence: taglineV2?.evidence ?? [],
    aigcLabelsEnabled,
  })

  const currentCity = typeof user?.currentCity === 'string' ? user.currentCity : ''
  const hometownRegionCity =
    typeof user?.hometownRegionCity === 'string' ? user.hometownRegionCity : ''
  const relationshipStatus =
    typeof user?.relationshipStatus === 'string' ? user.relationshipStatus : ''
  const educationLevel = typeof user?.educationLevel === 'string' ? user.educationLevel : ''
  const canonicalOccupationId =
    typeof user?.standardizedOccupationId === 'string' && user.standardizedOccupationId
      ? user.standardizedOccupationId
      : null
  // 职业主行只能来自职业本身：canonical → 用户原话 → 待补充。
  // 行业永不顶替职业（0.1.x 的 `金融服务` 顶替事故）。
  const occupationLabel = resolveOccupationDisplayLabel({
    standardizedOccupationId: canonicalOccupationId,
    occupationId: user?.occupationId as string | undefined,
    workMode: user?.workMode as string | undefined,
    showWorkMode: true,
  })
  const industryLabel = getIndustryDisplayLabel(
    canonicalOccupationId ?? (user?.occupationId as string | undefined),
    typeof user?.industryCategoryLabel === 'string' ? user.industryCategoryLabel : '',
  )
  const lifeStage = typeof user?.lifeStage === 'string' ? user.lifeStage : ''
  const industryNicheLabel =
    typeof user?.industryNicheLabel === 'string' ? user.industryNicheLabel : ''
  const industrySegmentLabel =
    typeof user?.industrySegmentLabel === 'string' ? user.industrySegmentLabel : ''
  // 副行 = 最具体的一个行业层级 + 大类，最多两段，避免同一事实重复三次。
  const profileIndustryLabel = [
    industryNicheLabel || industrySegmentLabel,
    industryLabel,
  ]
    .filter((item, index, all): item is string => Boolean(item) && all.indexOf(item) === index)
    .join(' · ')
  // The card face is screenshot-safe: it may carry the public-facing role +
  // industry line, but never the hometown/education/relationship values. Those
  // stay on the card back (ProfileArchiveSheet).
  const genderLabel = getGenderLabel(user?.gender as string | undefined)
  const isStudentProfile = occupationLabel === '学生' || lifeStage === '学生党'
  // D3: the thesis line already states the occupation, so 小档案 owns the
  // industry instead of repeating it. A missing occupation surfaces here as a
  // prompt only — 行业 and 人生阶段 are never fallbacks for it (D2/P0).
  const archiveRolePrimary = isStudentProfile
    ? ''
    : occupationLabel
      ? profileIndustryLabel
      : '职业待补充'
  const archiveRoleSecondary =
    !isStudentProfile && !occupationLabel ? profileIndustryLabel : ''
  const entryCardTraits = useMemo<EntryCardTraitScores | null>(
    () => toEntryCardTraitScores(assessmentResult),
    [assessmentResult],
  )

  // P2/P4: the work-structure prior may speak only when the measured assessment
  // either agrees (typical) or clearly disagrees (difference). It lives here,
  // not on the profession card: this is the one surface that holds the measured
  // scores, so the comparison it makes is grounded. A vetoed claim stays silent
  // across pools — the key is trait+band, so rewording the copy cannot
  // resurrect a claim the user rejected.
  const personaVetoQuery = useQuery<{ personaKeys: string[] }>({
    queryKey: PERSONA_VETO_QUERY_KEY,
    queryFn: () =>
      withTimeout(
        apiRequest<{ personaKeys: string[] }>({ path: '/api/profile/persona-vetoes' }),
        QUERY_TIMEOUT_MS,
      ),
    staleTime: 5 * 60 * 1000,
  })
  const [localPersonaVetoes, setLocalPersonaVetoes] = useState<Set<string>>(() => new Set())
  const vetoedPersonaKeys = useMemo(() => {
    const keys = new Set(personaVetoQuery.data?.personaKeys ?? [])
    localPersonaVetoes.forEach((key) => keys.add(key))
    return keys
  }, [personaVetoQuery.data, localPersonaVetoes])

  const personaClaim = useMemo(() => {
    const verdict = resolvePersonaPrior({
      standardizedOccupationId: canonicalOccupationId,
      occupationId: (user?.occupationId as string | undefined) ?? null,
      industryCategory: (user?.industryCategory as string | undefined) ?? null,
      scores: acoexpToPersonaScores(entryCardTraits),
    })
    return { line: buildPersonaLine(verdict), key: buildPersonaKey(verdict) }
  }, [canonicalOccupationId, user?.occupationId, user?.industryCategory, entryCardTraits])

  const personaLine = useMemo(() => {
    if (!personaClaim.line) return null
    if (personaClaim.key && vetoedPersonaKeys.has(personaClaim.key)) return null
    return personaClaim.line
  }, [personaClaim, vetoedPersonaKeys])

  // C7: both lines describe the same measured traits, so they never coexist.
  // The decision keys off the claim that *would* render, not the visible one —
  // vetoing a claim must not silently swap in a second description of the same
  // person.
  const personalityLine = useMemo(
    () => (personaClaim.line ? null : buildEntryCardPersonalityLine(entryCardTraits)),
    [entryCardTraits, personaClaim.line],
  )

  const personaViewTrackedRef = useRef<string | null>(null)
  useEffect(() => {
    const key = personaClaim.key
    if (!personaLine || !key || personaViewTrackedRef.current === key) return
    personaViewTrackedRef.current = key
    profileAnalytics.track('persona_line_view', { personaKey: key })
  }, [personaLine, personaClaim.key])

  const handlePersonaVeto = useCallback(() => {
    const key = personaClaim.key
    if (!key) return
    setLocalPersonaVetoes((previous) => {
      if (previous.has(key)) return previous
      const next = new Set(previous)
      next.add(key)
      return next
    })
    profileAnalytics.track('persona_line_veto', { personaKey: key })
    void apiRequest({
      path: '/api/profile/persona-vetoes',
      method: 'POST',
      data: { personaKey: key, occupationKey: canonicalOccupationId ?? null },
    }).catch(() => {
      // Fail-open: the local hide already happened; a retry on the next mount
      // re-reads the server list, so a lost write only costs one re-ask.
    })
  }, [personaClaim.key, canonicalOccupationId])
  // The label track needs key and value apart; the sentence keeps owning its
  // own copy (entryCardPersonality.ts), so the split can never drift from it.
  const personalityParts = useMemo(
    () => splitPersonalityLine(personalityLine),
    [personalityLine],
  )

  // P3: an opener a tablemate could actually say. Display-only, deterministic
  // per (user, pool) — never feeds matching (spec §5.3).
  const conversationHook = useMemo(
    () =>
      selectConversationHook({
        standardizedOccupationId: canonicalOccupationId,
        occupationId: (user?.occupationId as string | undefined) ?? null,
        industryCategory: (user?.industryCategory as string | undefined) ?? null,
        userId: (user?.id as string | undefined) ?? null,
        poolId: null,
      }),
    [canonicalOccupationId, user?.occupationId, user?.industryCategory, user?.id],
  )

  const intentLabels = Array.isArray(user?.intent)
    ? user.intent
        .filter((item): item is string => typeof item === 'string')
        .map((item) => ({ value: item, label: getIntentLabel(item) }))
        .filter((item) => item.label !== item.value)
        .slice(0, 3)
    : []
  // 想找 is the third row of 小档案 now, so it also decides whether that
  // chapter exists at all — a user with only intents must still see them.
  const hasProfileChapter = Boolean(
    archiveRolePrimary || archiveRoleSecondary || personalityLine || intentLabels.length > 0,
  )
  // D3: the industry owns a labeled row only when it is the sole value. With no
  // occupation the row reads 「职业待补充 · 行业」, which no single key can label.
  const hasIndustryOnly = Boolean(archiveRolePrimary) && !archiveRoleSecondary
  const archiveHint = [
    hometownRegionCity ? '家乡' : '',
    educationLevel ? '学历' : '',
  ]
    .filter(Boolean)
    .join(' · ')

  const entryCardInterestFacts = useMemo(
    () => buildEntryCardInterestFacts(interestsData),
    [interestsData],
  )

  const topInterestLabels = useMemo(
    () => entryCardInterestFacts.all.map((item) => item.label),
    [entryCardInterestFacts],
  )

  // Entry-card face (profession-persona spec §9): three facts + one usage
  // sentence, plus the heat rows that survive the promotion. Everything here
  // comes from `buildEntryCardFace` so the fact line has exactly one owner.
  const entryCardFace = useMemo(
    () =>
      buildEntryCardFace({
        occupationLabel,
        archetypeName: visual?.name,
        interests: entryCardInterestFacts.items,
        identityFacts: [genderLabel, ageLabel, currentCity],
        lifeStage,
      }),
    [occupationLabel, visual?.name, entryCardInterestFacts, genderLabel, ageLabel, currentCity, lifeStage],
  )

  const interestLevels = useMemo(() => {
    const map: Record<string, 1 | 2 | 3> = {}
    for (const item of entryCardInterestFacts.all) {
      map[item.label] = item.level
    }
    return Object.keys(map).length > 0 ? map : undefined
  }, [entryCardInterestFacts])

  const dominantCategories = useMemo(() => {
    if (!interestsData?.categoryHeat) {
      return [] as MacroCategory[]
    }

    return Object.entries(interestsData.categoryHeat)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 3)
      .map(([categoryId]) => categoryId as MacroCategory)
  }, [interestsData?.categoryHeat])

  const interestCategoryLine = useMemo(() => {
    const labels = dominantCategories
      .map((category) => MACRO_CATEGORY_LABELS[category])
      .filter((label): label is string => Boolean(label))
      .slice(0, 2)
    return labels.length > 0 ? `热量集中在 ${labels.join(' · ')}` : ''
  }, [dominantCategories])

  const heatConclusion = useMemo(
    () => buildInterestHeatConclusion(topInterestLabels),
    [topInterestLabels],
  )

  const coachCopy = isCelebrating
    ? '入场卡已生效'
    : // R3-9 人格在场: tested users hear the Tier A archetype line (Bet 1);
      // the interests-aware generic line is the no-archetype fallback.
      archetype
      ? getOnboardingVoiceLine('profile-review', archetype)
      : topInterestLabels.length > 0
        ? `${getMascotDisplayName(user)}会按这张卡上的兴趣，挑合适的局给你。`
        : getOnboardingVoiceLine('profile-review', null)

  const showInterestSkeleton =
    shouldLoadInterests && !interestsData && !isInterestsError && (isInterestsLoading || isInterestsFetching)
  // The promoted interest already sits in the fact line; if it was the only
  // one, the chapter would be a head over an empty body (V3), so it drops out.
  // Loading / error / genuinely-empty still render their own states.
  const showHeatChapter =
    showInterestSkeleton || isInterestsError || !entryCardFace.interestsFullyPromoted

  const pageClassName = [
    'profile-review',
    isPageExiting ? 'profile-review--exiting' : '',
    isCelebrating ? 'profile-review--celebrating' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const getStageClassName = useCallback(
    (step: number) =>
      [
        'profile-review__stage',
        `profile-review__stage--${step}`,
        isRevealReady ? 'profile-review__stage--visible' : '',
      ]
        .filter(Boolean)
        .join(' '),
    [isRevealReady],
  )

  const handleScroll = useCallback((event: any) => {
    if (shouldReduceMotion) {
      return
    }
    const next = (event?.detail?.scrollTop ?? 0) > 24
    // Guard setState to avoid re-render churn on every scroll event.
    if (next !== isScrolledRef.current) {
      isScrolledRef.current = next
      setIsScrolled(next)
    }
  }, [shouldReduceMotion])

  const profileFields = useMemo(
    () =>
      [
        hometownRegionCity ? { label: '家乡', value: hometownRegionCity } : null,
        relationshipStatus ? { label: '关系状态', value: relationshipStatus } : null,
        educationLevel ? { label: '学历', value: educationLevel } : null,
        occupationLabel ? { label: '职业', value: occupationLabel } : null,
        industryLabel ? { label: '行业', value: industryLabel } : null,
      ].filter(Boolean) as { label: string; value: string }[],
    [hometownRegionCity, relationshipStatus, educationLevel, occupationLabel, industryLabel],
  )

  const archiveInterestCategories = useMemo(
    () => dominantCategories.map((item) => MACRO_CATEGORY_LABELS[item] || item),
    [dominantCategories],
  )

  const archiveStoryLine =
    dominantCategories.length > 1
      ? `${MACRO_CATEGORY_LABELS[dominantCategories[0]] || dominantCategories[0]} 是你和同好最容易聊起来的领域`
      : ''

  const interestState: 'ready' | 'loading' | 'error' | 'empty' = isInterestsError
    ? 'error'
    : showInterestSkeleton
      ? 'loading'
      : topInterestLabels.length > 0
        ? 'ready'
        : 'empty'

  const handleArchiveOpen = useCallback(() => {
    if (isCelebrating) return
    haptics('light')
    trackInteraction('profile_archive_opened', { source: 'entry_card_back' })
    setIsArchiveOpen(true)
  }, [analytics, isCelebrating])

  const handleArchiveClose = useCallback(() => {
    haptics('light')
    setIsArchiveOpen(false)
  }, [])

  const handleArchiveInterestRetry = useCallback(() => {
    haptics('light')
    queryClient.invalidateQueries({ queryKey: ['mini-program', 'profile-review-interests'] })
  }, [queryClient])

  if (isLoading || (shellRenderedRef.current && !shellDismissed)) {
    return (
      <OnboardingLoadingShell
        stepLabel='最后一步 · 入场卡预览'
        title={`${getMascotDisplayName(user)}在翻开你的入场卡`}
        subtitle='确认后就能看到有哪些局在报名'
        continuity
        exiting={shellFading}
      />
    )
  }

  return (
    <View className={pageClassName}>
      <ScrollView
        className='profile-review__scroll'
        scrollY
        enhanced
        showScrollbar={false}
        onScroll={handleScroll}
      >
        <View className='profile-review__shell'>
          {!isRevealReady ? (
            <AnalyzingAnimation
              label='正在生成你的专属画像'
              subtitle={`${getMascotDisplayName(user)}正在分析你的性格密码...`}
              minDuration={600}
              onComplete={() => setIsRevealReady(true)}
              shouldReduceMotion={shouldReduceMotion}
            />
          ) : null}

          <View className={`profile-review__welcome-illustration ${getStageClassName(0)}`}>
            {visual?.asset ? (
              <Image
                className='profile-review__welcome-image'
                src={visual.asset}
                mode='aspectFit'
                lazyLoad
              />
            ) : (
              <Image
                className='profile-review__welcome-image'
                src={getXiaoyueAsset('homeWelcome')}
                mode='aspectFit'
                lazyLoad
              />
            )}
          </View>

          <View className={`profile-review__hero ${getStageClassName(1)}`}>
            {/* 装盒进度 spine, sealed state (Bet 3): the box is packed and
                ready to open — sets up the Phase 3 ceremony payload. A revisit
                has no journey left to walk, so the spine leaves with it. */}
            {!isReviewMode ? (
              <BoxJourneySpine
                step={3}
                accentColor={visual?.accentText}
                className='profile-review__spine'
              />
            ) : null}
            <Text className='profile-review__title'>
              你的 <Text className='profile-review__title-en'>JoyJoin</Text>{' '}
              {isReviewMode ? '入场卡' : '入场卡已就绪'}
            </Text>
          </View>

          {/* The coach bubble is first-time guidance: it explains a card the
              visitor has already read. Review mode settles straight to the
              object (gated at render — the layer contract locks the source). */}
          {!isReviewMode ? (
            <View className={`profile-review__mascot ${getStageClassName(2)}`}>
              <XiaoyueChatBubble content={coachCopy} pose='pointing' horizontal showGlow tail avatarSize={ONBOARDING_MASCOT_SIZE} />
            </View>
          ) : null}

          <Card
            className={`profile-review__poster ${visual ? 'profile-review__poster--themed' : ''} ${getStageClassName(3)}`}
            style={
              visual
                ? {
                    background: visual.accentSurface,
                    borderColor: visual.accentBorder,
                  }
                : undefined
            }
          >
            {!shouldReduceMotion ? <View className='profile-review__poster-shimmer' /> : null}

            {/* Identity: the name, one quiet meta run, then the card's single
                claim line (profession-persona spec §9). The archetype seal and
                the rarity chip are gone: the archetype is already fact two, and
                `前N%` was an unverifiable number. */}
            <View className='profile-review__identity'>
              <Text className='profile-review__poster-name'>{displayName}</Text>
              {entryCardFace.identityLine ? (
                <Text className='profile-review__identity-meta'>
                  {entryCardFace.identityLine}
                </Text>
              ) : null}
              <EntryCardThesisLine
                thesis={entryCardFace.thesis}
                className='profile-review__thesis'
              />
              {personaLine ? (
                <View className='profile-review__persona-row'>
                  <Text className='profile-review__persona-line'>{personaLine}</Text>
                  {personaClaim.key ? (
                    <View
                      className='profile-review__persona-veto'
                      role='button'
                      aria-label='这不是我'
                      onClick={handlePersonaVeto}
                    >
                      <Text className='profile-review__persona-veto-text'>这不是我</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              {conversationHook ? (
                <Text className='profile-review__hook-line'>
                  <Text className='profile-review__hook-label'>别人可以这样跟你开口</Text>
                  {conversationHook.hook}
                </Text>
              ) : null}
            </View>

            {hasProfileChapter ? (
              <View
                className={`profile-review__chapter ${getStageClassName(4)}`}
                role='group'
                aria-label='小档案'
              >
                <View className='profile-review__chapter-head'>
                  <View
                    className='profile-review__chapter-tick'
                    aria-hidden='true'
                    style={{ backgroundColor: archiveAccentText }}
                  />
                  <Text className='profile-review__chapter-title'>小档案</Text>
                  {!isCelebrating ? (
                    // Review mode owns 编辑资料 in the bottom bar; a second
                    // copy here would be the duplicate verb.
                    isReviewMode ? null : (
                      <View
                        className='profile-review__chapter-action'
                        role='button'
                        aria-label='去修改入场卡上的资料'
                        hoverClass='profile-review__chapter-action--pressed'
                        onClick={() => openEssentialEdit('professionalProfile')}
                      >
                        <Text className='profile-review__chapter-action-text'>修改资料</Text>
                      </View>
                    )
                  ) : null}
                </View>
                {hasIndustryOnly ? (
                  <View className='profile-review__fact-row'>
                    <Text className='profile-review__fact-label'>行业</Text>
                    <Text className='profile-review__fact-value'>{archiveRolePrimary}</Text>
                  </View>
                ) : archiveRolePrimary || archiveRoleSecondary ? (
                  <View className='profile-review__role-line'>
                    {archiveRolePrimary ? (
                      <Text className='profile-review__role-primary'>{archiveRolePrimary}</Text>
                    ) : null}
                    {archiveRolePrimary && archiveRoleSecondary ? (
                      <Text className='profile-review__role-divider'>·</Text>
                    ) : null}
                    {archiveRoleSecondary ? (
                      <Text className='profile-review__role-secondary'>
                        {archiveRoleSecondary}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {personalityParts ? (
                  <View className='profile-review__fact-row'>
                    <Text className='profile-review__fact-label'>{personalityParts.label}</Text>
                    <Text className='profile-review__fact-value'>{personalityParts.value}</Text>
                  </View>
                ) : null}
                {intentLabels.length > 0 ? (
                  <View className='profile-review__fact-row'>
                    <Text className='profile-review__fact-label'>想找</Text>
                    <Text className='profile-review__fact-value'>
                      {intentLabels.map((item) => item.label).join(' · ')}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* 想找 is not its own chapter any more: a three-character value
                used to pay a full 96rpx for a tick, a title and a seam. It is
                the third row of the 小档案 label track instead — still after
                the traits and before 兴趣热量, so facts still precede the
                inference in 悦仔的观察. Stage 5 is deliberately left unused so
                the per-stage transition-delay table keeps its meaning. */}

            {/* 兴趣热量: the promoted interest left the list (it is fact three),
                the bars are gone (they encoded nothing), and the `共 N 个`
                count is gone (it disagreed with what actually rendered). What
                remains is the honest text label per row. */}
            {showHeatChapter ? (
              <View
                className={`profile-review__chapter ${getStageClassName(6)}`}
                role='group'
                aria-label='兴趣热量'
              >
                <View className='profile-review__chapter-head'>
                  <View
                    className='profile-review__chapter-tick'
                    aria-hidden='true'
                    style={{ backgroundColor: archiveAccentText }}
                  />
                  <Text className='profile-review__chapter-title'>兴趣热量</Text>
                  {/* The summary rides the head's free right slot: it is a
                      summary of the rows below, so it must not sit below them
                      (and it cost a 41rpx line of its own there). */}
                  {entryCardFace.heatRows.length > 0 && interestCategoryLine ? (
                    <Text className='profile-review__heat-category'>{interestCategoryLine}</Text>
                  ) : null}
                </View>

                {showInterestSkeleton ? (
                  <View
                    className='profile-review__heat-skeleton'
                    role='status'
                    aria-live='polite'
                    aria-busy='true'
                    aria-label='兴趣数据加载中'
                  >
                    {[0, 1, 2, 3].map((row) => (
                      <View
                        key={row}
                        className='profile-review__heat-skeleton-row'
                        aria-hidden='true'
                      >
                        <View className='profile-review__heat-skeleton-label' />
                        <View className='profile-review__heat-skeleton-level' />
                      </View>
                    ))}
                  </View>
                ) : isInterestsError ? (
                  <View className='profile-review__heat-state' role='alert'>
                    <Text className='profile-review__heat-state-text'>兴趣暂时没读到</Text>
                    <View
                      className='profile-review__heat-retry'
                      role='button'
                      aria-label='重试加载兴趣'
                      hoverClass='profile-review__heat-retry--pressed'
                      onClick={handleArchiveInterestRetry}
                    >
                      <Text className='profile-review__heat-retry-text'>重试</Text>
                    </View>
                  </View>
                ) : entryCardFace.heatRows.length > 0 ? (
                  <View className='profile-review__heat-list' role='list'>
                    {entryCardFace.heatRows.map((item) => (
                      <View
                        key={item.topicId}
                        className='profile-review__heat-row'
                        role='listitem'
                        aria-label={`${item.label}，${INTEREST_LEVEL_LABELS[item.level]}`}
                      >
                        <Text className='profile-review__heat-label'>{item.label}</Text>
                        <Text className='profile-review__heat-level'>
                          {INTEREST_LEVEL_LABELS[item.level]}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text className='profile-review__heat-empty'>
                    兴趣还没标，之后可以在「我的」补充
                  </Text>
                )}
              </View>
            ) : null}

            {/* AI Social Tag — the first wow moment (v2: staged 3-row reveal
                + evidence pills; legacy shape renders the single-line UI) */}
            <View className={`profile-review__insight-chapter ${getStageClassName(7)}`}>
              <InsightRevealCard
                tagline={taglineV2}
                isLoading={isTaglineLoading}
                isError={isTaglineError}
                active={isRevealReady}
                shouldReduceMotion={shouldReduceMotion}
                aigcLabelsEnabled={aigcLabelsEnabled}
                v2Enabled={entryCardInsightV2Enabled}
                // The reveal line is 32rpx bold — below the 18.66pt large-text
                // exemption — so the bright accent (4.23:1 on the island) is not
                // allowed here. archiveAccentText is the deep, contrast-clamped
                // archetype colour used by the rest of this card's small print.
                queryStartedAt={taglineQueryStartedAtRef.current}
                replayNonce={insightReplayNonce}
                // The card is an object, so its reading is a printed paragraph in
                // review mode: no skeleton, no staggered landing, no success haptic.
                // Its feedback ask is a first-reading signal; the page gates
                // trackInteraction there, so showing the ask would confirm a write
                // that never happens (2026-12-08 UIUX sign-off B1).
                settled={isReviewMode}
                allowFeedback={!isReviewMode}
                accentColor={archiveAccentText}
                onRetry={() => {
                  queryClient.invalidateQueries({
                    queryKey: ['mini-program', 'onboarding-profile-tagline'],
                  })
                }}
                onAllRowsLanded={() => setInsightRowsLanded(true)}
                onRevealComplete={handleInsightRevealComplete}
                onLineFeedback={handleInsightLineFeedback}
              />
            </View>

            <View className={`profile-review__card-footer ${getStageClassName(8)}`}>
              <InsightShareEntry
                visible={insightShareVisible}
                variant='inline'
                isGenerating={insightPosterShare.isGenerating}
                reduceMotion={shouldReduceMotion}
                onPress={() => {
                  void insightPosterShare.handleShare()
                }}
                className='profile-review__share-action'
              />
              {!isCelebrating ? (
                <View
                  className='profile-review__archive-entry'
                  onClick={handleArchiveOpen}
                  hoverClass='profile-review__archive-entry--pressed'
                  role='button'
                  aria-label='翻看完整小档案'
                >
                  <View className='profile-review__archive-entry-copy'>
                    <Text
                      className='profile-review__archive-entry-text'
                      style={{ color: archiveAccentText }}
                    >
                      完整小档案
                    </Text>
                    {archiveHint ? (
                      <Text className='profile-review__archive-dot' aria-hidden='true'>
                        ·
                      </Text>
                    ) : null}
                    {archiveHint ? (
                      <Text className='profile-review__archive-hint'>{archiveHint}</Text>
                    ) : null}
                  </View>
                  <View className='profile-review__archive-entry-fold' aria-hidden='true' />
                </View>
              ) : null}
            </View>

          {isCelebrating ? (
            <View className='profile-review__completion' role='status' aria-live='polite'>
              <View className='profile-review__completion-mark' aria-hidden='true' />
              <Text className='profile-review__completion-copy'>正在带你前往下一步</Text>
            </View>
          ) : null}
          </Card>

          <View
            className={`profile-review__purpose ${getStageClassName(8)}`}
            role='note'
            aria-label='入场卡用途'
          >
            <View className='profile-review__purpose-rule' aria-hidden='true' />
            <View className='profile-review__purpose-copy'>
              <Text className='profile-review__purpose-kicker'>排桌参考</Text>
              <Text className='profile-review__purpose-text'>
                你填的兴趣、性格和想找，会组成你的气场画像
              </Text>
              <Text className='profile-review__purpose-note'>
                职业和背景，会用来把不同行业的人排到一桌
              </Text>
            </View>
          </View>

          {/* AC-9: 见面礼 belongs to the onboarding completion, not to a
              revisit — no claim request, no skeleton, no error region. */}
          {!isReviewMode ? (
            <View className='profile-review__gift-region'>
              {welcomeCoupon ? (
              <WelcomeGiftCard
                compact
                discountValue={welcomeCoupon.discountValue}
                discountType={welcomeCoupon.discountType}
                validUntil={welcomeCoupon.validUntil ?? null}
                visible={isCouponCardVisible}
                reduceMotion={shouldReduceMotion}
                className='profile-review__gift-card'
              />
            ) : isCouponLoading ? (
              <WelcomeGiftCard compact isLoading visible className='profile-review__gift-card' />
            ) : couponError ? (
              <View
                className='profile-review__coupon-error'
                onClick={couponError.retryable ? () => {
                  haptics('light')
                  trackInteraction('welcome_gift_card_retry_tap', { ...couponError.diagnostics })
                  retryWelcomeGift()
                } : undefined}
                hoverClass={couponError.retryable ? 'profile-review__coupon-error--pressed' : 'none'}
                role={couponError.retryable ? 'button' : 'status'}
                aria-label={couponError.retryable ? `${couponError.message}，点击重试` : couponError.message}
              >
                <View className='profile-review__coupon-error-copy'>
                  <Text className='profile-review__coupon-error-title'>见面礼状态</Text>
                  <Text className='profile-review__coupon-error-subtitle'>
                    {couponError.message}{couponError.retryable ? '，点击重试' : ''}
                  </Text>
                </View>
              </View>
            ) : null}
            </View>
          ) : null}

        </View>
      </ScrollView>

      {/* Hidden insight share-poster canvas (AC-02b): the inline px DOM size
          must equal the 1080×1560 export bitmap (results-page convention);
          offscreen via the SCSS class below. */}
      <Canvas
        canvasId={INSIGHT_POSTER_CANVAS_ID}
        className='profile-review__insight-poster-canvas'
        style={{ width: '1080px', height: '1560px' }}
        aria-hidden='true'
      />

      {error ? (
        <View className='profile-review__error'>
          <XiaoyueInlineError
            message={error}
            retryLabel='点击重试'
            onRetry={() => {
              handleComplete()
            }}
          />
        </View>
      ) : null}

      {/* Bottom action bar: idle CTA, or a non-interactive success status strip.
          A disabled solid-purple button reads as tappable; the 720ms success
          dwell uses a quiet status/progress line instead. */}
      {isCelebrating ? (
        <View
          className={[
            'profile-review__cta',
            'profile-review__cta--celebrating',
            isScrolled ? 'profile-review__cta--scrolled' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden='true'
        >
          <View className='profile-review__cta-status'>
            <View className='profile-review__cta-status-track' aria-hidden='true'>
              <View
                className={`profile-review__cta-status-fill ${
                  shouldReduceMotion ? 'profile-review__cta-status-fill--static' : ''
                }`}
                style={{ animationDuration: `${PROFILE_REVIEW_SUCCESS_DWELL_MS}ms` }}
              />
            </View>
          </View>
        </View>
      ) : isReviewMode ? (
        /* Review bar (§9): one solid verb + one quiet verb, same shell and
           96rpx height as the onboarding CTA so nothing jumps. No red — the
           modal carries the destructive signal. 重新测一次 has nothing to redo
           without an archetype, so it is absent rather than inert (AC-11). */
        <View
          className={[
            'profile-review__cta',
            isScrolled ? 'profile-review__cta--scrolled' : '',
            getStageClassName(9),
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <View className='profile-review__cta-row'>
            <Button
              variant='primary'
              className='profile-review__cta-primary'
              onClick={handleOpenEditProfile}
            >
              编辑资料
            </Button>
            {archetype ? (
              <Button
                variant='secondary'
                className='profile-review__cta-quiet'
                onClick={() => {
                  void handleCardRetest()
                }}
              >
                重新测一次
              </Button>
            ) : null}
          </View>
        </View>
      ) : (
        <View
          className={[
            'profile-review__cta',
            isScrolled ? 'profile-review__cta--scrolled' : '',
            getStageClassName(9),
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <Button
            variant='brand'
            className='profile-review__submit'
            onClick={() => {
              haptics('medium')
              trackInteraction('profile_review_cta_tap', {
                labelVariant: 'confirm_pick_compatible',
                summaryMode: 'strip',
                scrollTopBucket: isScrolled ? 'scrolled' : 'top',
              })
              void handleComplete()
            }}
            disabled={isSubmitting || isPageExiting}
            loading={isSubmitting || isPageExiting}
          >
            {isPageExiting ? '正在前往…' : isSubmitting ? '正在完成…' : '确认，去挑一场合拍的局'}
          </Button>
        </View>
      )}

      <ProfileArchiveSheet
        visible={isArchiveOpen}
        onClose={handleArchiveClose}
        fields={profileFields}
        intents={intentLabels}
        interestLabels={topInterestLabels}
        interestLevels={interestLevels}
        interestCategories={archiveInterestCategories}
        heatConclusion={heatConclusion ?? ''}
        storyLine={heatConclusion ? '' : (archiveStoryLine ?? '')}
        interestState={interestState}
        onRetryInterests={handleArchiveInterestRetry}
        accentSurface={visual?.accentSurface}
        accentBorder={visual?.accentBorder}
        accentText={archiveAccentText}
        reduceMotion={shouldReduceMotion}
      />

    </View>
  )
}
