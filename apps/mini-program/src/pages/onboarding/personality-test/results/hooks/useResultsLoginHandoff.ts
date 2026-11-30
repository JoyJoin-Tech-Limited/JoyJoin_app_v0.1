import Taro from '@tarojs/taro'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { getErrorForSurface } from '@shared/copy/errorBaselines'
import type { OnboardingNextStep } from '@shared/onboarding'
import type { useAuth } from '../../../../../hooks/useAuth'
import type { useOnboardingAnalytics } from '../../../../../hooks/onboarding/useOnboardingAnalytics'
import { authenticateMiniProgramUserWithTest, getUserState, type ApiError } from '../../../../../lib/api/api'
import { seedMiniProgramAuthSession } from '../../../../../lib/api/authSession'
import {
  clearAnonymousAssessmentStorage,
  readAnonymousAssessmentAnswers,
  readAnonymousAssessmentSession,
} from '../../../../../lib/auth/anonymousOnboarding'
import {
  clearPendingReferralCode,
  readPendingReferralCode,
} from '../../../../../lib/auth/pendingReferralCode'
import { discoverAnalytics } from '../../../../../lib/analytics/discoverAnalytics'
import { consumeGuestPreviewLoginPending } from '../../../../../lib/analytics/guestPreviewLoginPending'
import { navigateToMiniProgramNextStep } from '../../../../../lib/onboarding/onboardingNavigation'
import { haptics } from '../../../../../lib/utils/haptics'
import { logError, logInfo } from '../../../../../lib/utils/logger'
import { looksLikeOfflineError } from '../../../../../lib/utils/offlineDetection'
import {
  getHandoffFailureCopy,
  getHandoffNextStepNote,
  type LoginHandoffErrorStage,
  type LoginHandoffFailureReason,
} from '../handoffCopy'
import { waitFor } from '../resultHelpers'

/**
 * R2-7 (2026-08-18): minimum branded-handoff dwell so a fast login never
 * flashes the transition overlay for a single frame.
 */
const LOGIN_HANDOFF_MIN_VISIBLE_MS = 1200

/**
 * Phase 2 is a real server round-trip (getUserState → nextStep). Even when it
 * answers instantly, hold its line long enough to be read instead of flashing
 * between two copies in the same frame. 16 glyphs at a comfortable reading
 * pace need roughly 1.5s; 760ms keeps the total wait inside the existing
 * min-dwell instead of inventing a longer handoff.
 */
const LOGIN_HANDOFF_PHASE_TWO_MIN_MS = 760

/**
 * A stamp that lands while the card is still rising reads as a rendering
 * glitch. Phase 1 therefore reserves 560ms before the stamp is allowed to
 * land, even when auth answers in 200ms.
 */
const LOGIN_HANDOFF_STAMP_SETTLE_MS = 560

/** Fire the light haptic mid-fall rather than at animation start. */
const LOGIN_HANDOFF_STAMP_HAPTIC_OFFSET_MS = 200

/** Perceived-latency threshold; no duration is ever promised to the user. */
const LOGIN_HANDOFF_SLOW_HINT_MS = 4200

/** Short fade of the opaque surface before root navigation takes over. */
const LOGIN_HANDOFF_EXIT_MS = 180

/** Two real phases — never a synthetic third/pseudo-percentage. */
export type LoginHandoffPhase = 'saving' | 'routing'

/**
 * Classify a login-handoff failure for funnel analysis:
 *  - deny    — the user denied/cancelled the WeChat Taro.login step (errMsg).
 *  - offline — connectivity-gone heuristics (shared offline-detection util).
 *  - network — other transport-layer failures (DNS, SSL, domain whitelist…).
 *  - server  — the API answered with a 5xx.
 *  - unknown — anything else.
 */
function classifyLoginHandoffFailure(error: unknown, typedError: ApiError | undefined): LoginHandoffFailureReason {
  const errMsg =
    error && typeof error === 'object' && typeof (error as { errMsg?: unknown }).errMsg === 'string'
      ? (error as { errMsg: string }).errMsg
      : ''
  if (/deny|cancel/i.test(errMsg)) return 'deny'
  if (looksLikeOfflineError(error)) return 'offline'
  if (typedError?.isTransportError) return 'network'
  if (typeof typedError?.statusCode === 'number' && typedError.statusCode >= 500) return 'server'
  return 'unknown'
}

interface UseResultsLoginHandoffParams {
  auth: ReturnType<typeof useAuth>
  analytics: ReturnType<typeof useOnboardingAnalytics>
  queryClient: QueryClient
  displayArchetypeName: string
}

/**
 * Continue-CTA orchestration for the results page (extracted from index.tsx,
 * 2026-08-18 split): authenticated users go straight to nextStep; anonymous
 * users get the inline WeChat login + anonymous-answer import handshake with
 * the branded LoginHandoffOverlay (rendered by the page while isLoggingIn).
 */
export function useResultsLoginHandoff({
  auth,
  analytics,
  queryClient,
  displayArchetypeName,
}: UseResultsLoginHandoffParams) {
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  /** R2-7: login-failure message (FinalStage inline error after dismissal). */
  const [loginError, setLoginError] = useState('')
  /** Reason drives the in-card failure copy and the failure analytics. */
  const [loginErrorReason, setLoginErrorReason] = useState<LoginHandoffFailureReason | null>(null)
  /** Which leg failed: saving answers/auth, or the nextStep lookup. */
  const [loginErrorStage, setLoginErrorStage] = useState<LoginHandoffErrorStage>('save')
  /** Phase rendered by the handoff takeover: saving answers → resolving nextStep. */
  const [loginPhase, setLoginPhase] = useState<LoginHandoffPhase>('saving')
  /** Final 180ms fade; root navigation happens underneath it. */
  const [isHandoffExiting, setIsHandoffExiting] = useState(false)
  /** True once the wait crosses the perceived-latency threshold. */
  const [isSlow, setIsSlow] = useState(false)
  /** Remaining beat before the stamp may land, measured from overlay entry. */
  const [stampDelayMs, setStampDelayMs] = useState(0)
  /** Server-resolved destination; only real values reach the footnote. */
  const [handoffNextStep, setHandoffNextStep] = useState<OnboardingNextStep | null>(null)
  /**
   * Request-in-flight guard, deliberately separate from isLoggingIn. The
   * overlay now stays mounted on failure (errors render inside the archive
   * card), so isLoggingIn no longer means "do not retry".
   */
  const submittingRef = useRef(false)
  /** Set before the routing call so the error card can name the failed leg. */
  const failureStageRef = useRef<LoginHandoffErrorStage>('save')
  /**
   * Routing succeeded but navigation did not. A retry re-uses this value
   * instead of re-authenticating with the now-cleared anonymous snapshot.
   */
  const resolvedNextStepRef = useRef<OnboardingNextStep | null>(null)
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hapticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearHandoffTimers = useCallback(() => {
    if (slowTimerRef.current) {
      clearTimeout(slowTimerRef.current)
      slowTimerRef.current = null
    }
    if (hapticTimerRef.current) {
      clearTimeout(hapticTimerRef.current)
      hapticTimerRef.current = null
    }
  }, [])

  useEffect(() => () => clearHandoffTimers(), [clearHandoffTimers])

  const continueButtonLabel = isLoggingIn
    ? '登录中…'
    : auth.isLoading
      ? '检查登录状态中…'
      : auth.isAuthenticated
        ? '去看看你的局'
        : '微信登录，查看谁和你最搭'

  /**
   * The actual handshake. Shared by the first attempt and the in-card retry so
   * both read the same anonymous snapshot and emit the same funnel events.
   */
  const runHandoff = useCallback(async () => {
    if (submittingRef.current) {
      return
    }
    submittingRef.current = true
    setLoginError('')
    setLoginErrorReason(null)
    setLoginErrorStage('save')
    failureStageRef.current = 'save'
    setIsHandoffExiting(false)
    setIsSlow(false)
    setStampDelayMs(0)
    setHandoffNextStep(null)
    setLoginPhase('saving')
    setIsLoggingIn(true)
    clearHandoffTimers()
    slowTimerRef.current = setTimeout(() => setIsSlow(true), LOGIN_HANDOFF_SLOW_HINT_MS)

    let successRecorded = false
    const handoffStartedAt = Date.now()

    try {
      // A routing failure already produced a persisted session and a real
      // nextStep. Re-authenticating would import an already-cleared anonymous
      // snapshot, so retry the navigation leg only.
      const cachedNextStep = resolvedNextStepRef.current
      if (cachedNextStep) {
        logInfo('[PersonalityResults] Retrying next-step navigation with the resolved destination')
        // The save already succeeded on the previous attempt; a second nav
        // failure must not be reported as a save failure.
        successRecorded = true
        failureStageRef.current = 'route'
        setLoginPhase('routing')
        await waitFor(LOGIN_HANDOFF_EXIT_MS)
        await navigateToMiniProgramNextStep(cachedNextStep, { mode: 'root' })
        return
      }

      const answers = readAnonymousAssessmentAnswers()
      const anonymousSessionSnapshot = readAnonymousAssessmentSession()
      let routingStartedAt = handoffStartedAt

      logInfo('[PersonalityResults] Importing anonymous assessment before login', {
        answerCount: answers.length,
        hasSessionId: !!anonymousSessionSnapshot?.sessionId,
      })

      // Referral attribution (2026-10-09): a guest may have arrived via a
      // share link, tested anonymously, and only now logs in — the landing
      // persisted the invite code so it survives app restarts until this
      // consumption point.
      const pendingReferralCode = readPendingReferralCode()

      await authenticateMiniProgramUserWithTest({
        testAnswers: answers,
        anonymousSessionId: anonymousSessionSnapshot?.sessionId ?? null,
        referralCode: pendingReferralCode || undefined,
      })

      // The login response succeeded — the server now holds the attribution
      // in session.pendingReferralCode, so the stored code is consumed.
      if (pendingReferralCode) {
        clearPendingReferralCode()
      }

      // Phase 2 starts when the auth round-trip resolves; the remaining
      // getUserState() call is the routing leg the second phase describes, so
      // the stamp and the phase copy are consequence-driven, never a timer
      // pretending to be one.
      const authResolvedAt = Date.now()
      const stampDelay = Math.max(
        0,
        LOGIN_HANDOFF_STAMP_SETTLE_MS - (authResolvedAt - handoffStartedAt),
      )
      setStampDelayMs(stampDelay)
      // A failed getUserState is a routing failure, not a save failure.
      failureStageRef.current = 'route'
      routingStartedAt = authResolvedAt
      setLoginPhase('routing')
      hapticTimerRef.current = setTimeout(
        () => haptics('light'),
        stampDelay + LOGIN_HANDOFF_STAMP_HAPTIC_OFFSET_MS,
      )
      if (slowTimerRef.current) {
        clearTimeout(slowTimerRef.current)
        slowTimerRef.current = null
      }
      const userState = await getUserState()
      resolvedNextStepRef.current = userState.nextStep ?? null
      setHandoffNextStep(userState.nextStep ?? null)
      seedMiniProgramAuthSession(userState, queryClient)
      clearAnonymousAssessmentStorage()

      logInfo('[PersonalityResults] Login successful', { nextStep: userState.nextStep })
      analytics.stepCompleted({
        action: 'login-handoff-success',
        answerCount: answers.length,
        nextStep: userState.nextStep ?? 'essential-data',
      })
      // Settle event measures the real handoff latency — it must fire BEFORE
      // the branded min-dwell below, or every success would read ≥1200ms.
      discoverAnalytics.track('login_handoff_duration', undefined, {
        durationMs: Date.now() - handoffStartedAt,
        outcome: 'success',
      })
      successRecorded = true
      // 对标平台 S7.4 (2026-10-20): guest-preview funnel completion. Gated by the
      // pending flag set on guest preview card tap — a flag-off / supply<3
      // guest who logs in through the plain continue CTA never entered the
      // guest funnel and must emit nothing (an unconditional emit would mint
      // a phantom guestAttemptId and inflate guest_to_login_conv).
      if (consumeGuestPreviewLoginPending()) {
        discoverAnalytics.trackGuestPreviewLoginSuccess()
      }
      // Hold the takeover for a minimum beat and let phase 2 be read before
      // the exit fade. isLoggingIn stays true through navigation, which also
      // keeps the authed-forward escape hatch suspended (same discipline as
      // profile-review's isPageExiting around handleCeremonyComplete).
      await waitFor(
        Math.max(
          0,
          LOGIN_HANDOFF_MIN_VISIBLE_MS - (Date.now() - handoffStartedAt),
          LOGIN_HANDOFF_PHASE_TWO_MIN_MS - (Date.now() - routingStartedAt),
        ),
      )
      setIsHandoffExiting(true)
      await waitFor(LOGIN_HANDOFF_EXIT_MS)
      // No success toast: the destination page owns its own loading surface,
      // and the old「正在为你排桌」line claimed a matching step that had not
      // started (matching is event-driven).
      await navigateToMiniProgramNextStep(userState.nextStep, { mode: 'root' })
    } catch (error) {
      clearHandoffTimers()
      setIsSlow(false)
      const typedError = error as ApiError | undefined
      const reason = classifyLoginHandoffFailure(error, typedError)
      const isNavigationFailure = successRecorded
      const message = isNavigationFailure
        ? '结果已经保存好了，只是页面没打开。再试一次。'
        : typedError?.statusCode === 401
          ? getErrorForSurface('session-expired', 'inline-error')
          : typedError?.statusCode === 500
            ? getErrorForSurface('server', 'inline-error')
            : getHandoffFailureCopy(reason)
      // The user sees the human copy; analytics keeps the technical cause so a
      // provider/API regression stays diagnosable.
      const technicalMessage =
        error instanceof Error && error.message ? error.message : message
      // A failed navigation happens after the save was recorded; counting it
      // again would turn one saved account into two failed handoffs.
      if (!isNavigationFailure) {
        analytics.errorOccurred('login_handoff_failed', technicalMessage, { reason })
        discoverAnalytics.track('login_handoff_duration', undefined, {
          durationMs: Date.now() - handoffStartedAt,
          outcome: 'failure',
          reason,
        })
      }
      // A 401 while routing means the session did not actually persist, so the
      // archive, not the destination lookup, is what failed.
      const errorStage =
        typedError?.statusCode === 401 ? 'save' : failureStageRef.current
      logError('[PersonalityResults] Login failed', {
        message: technicalMessage,
        userMessage: message,
        reason,
        stage: errorStage,
        navigationFailure: isNavigationFailure,
      })
      // Errors stay inside the archive card: same surface, same context, an
      // explicit retry. Dismissing it falls back to the existing inline error
      // above the FinalStage CTA.
      setIsHandoffExiting(false)
      setLoginErrorStage(errorStage)
      setLoginErrorReason(reason)
      setLoginError(message)
    } finally {
      submittingRef.current = false
    }
  }, [analytics, queryClient])

  const handleContinue = useCallback(async () => {
    discoverAnalytics.track('login_cta_tap', undefined, { surface: 'results_final_stage' })
    if (auth.isLoading || isLoggingIn || submittingRef.current) {
      return
    }

    logInfo('[PersonalityResults] Continue requested', {
      isAuthenticated: auth.isAuthenticated,
      nextStep: auth.nextStep,
    })

    if (auth.isAuthenticated) {
      await navigateToMiniProgramNextStep(auth.nextStep, { mode: 'root' })
      return
    }

    // Show explicit confirmation before silent WeChat login so users know auth is happening.
    const { confirm } = await Taro.showModal({
      title: '微信登录',
      content: '使用微信账号登录，保存你的氛围原型测试结果。',
      confirmText: '确认登录',
      cancelText: '取消',
    })
    if (!confirm) {
      analytics.interaction('login_prompt_dismissed', { primaryArchetype: displayArchetypeName })
      return
    }

    await runHandoff()
  }, [
    auth.isAuthenticated,
    auth.isLoading,
    auth.nextStep,
    displayArchetypeName,
    analytics,
    isLoggingIn,
    runHandoff,
  ])

  /** In-card retry: skips the consent modal (consent was already given). */
  const handleRetryLogin = useCallback(() => {
    void runHandoff()
  }, [runHandoff])

  /** Leave the takeover for the result page; the inline error stays behind. */
  const dismissHandoff = useCallback(() => {
    if (submittingRef.current) {
      return
    }
    clearHandoffTimers()
    setIsLoggingIn(false)
  }, [clearHandoffTimers])

  const handoffNextStepNote = getHandoffNextStepNote(handoffNextStep)

  return {
    isLoggingIn,
    loginError,
    loginErrorReason,
    loginErrorStage,
    loginPhase,
    isHandoffExiting,
    isSlow,
    stampDelayMs,
    handoffNextStepNote,
    continueButtonLabel,
    handleContinue,
    handleRetryLogin,
    dismissHandoff,
  }
}
