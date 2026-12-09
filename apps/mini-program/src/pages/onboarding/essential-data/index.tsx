import { View, Text, Input, Picker, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CURRENT_CITY_OPTIONS,
  EDUCATION_LEVEL_OPTIONS,
  GENDER_OPTIONS,
  INTENT_FLEXIBLE_OPTION,
  INTENT_OPTIONS,
  LIFE_STAGE_OPTIONS,
  RELATIONSHIP_STATUS_OPTIONS,
  toggleIntentValue,
} from '@shared/constants'
import { getOccupationGuidance } from '@shared/occupations'
import { INDUSTRY_SOURCE } from '@shared/industrySource'
import { submitEssentialData, type AuthUserResponse } from '@shared/api'
import { getErrorForSurface } from '@shared/copy/errorBaselines'
import { useAuthGuard } from '../../../hooks/useAuthGuard'
import { useInvalidateAuth } from '../../../hooks/useAuth'
import { apiRequest, getUserState } from '../../../lib/api/api'
import { useOnboardingAnalytics } from '../../../hooks/onboarding/useOnboardingAnalytics'
import { useStepAbandonGuard } from '../../../hooks/onboarding/useStepAbandonGuard'
import { useOnboardingCheckpoint } from '../../../hooks/onboarding/useOnboardingCheckpoint'
import { navigateToMiniProgramNextStep } from '../../../lib/onboarding/onboardingNavigation'
import { ONBOARDING_MASCOT_SIZE } from '../../../lib/onboarding/onboardingRoutes'
import { MASCOT_SIZE } from '../../../lib/mascot/mascotSizes'
import { useResetOnShow } from '../../../hooks/useResetOnShow'
import { getMascotDisplayName } from '../../../lib/mascot/mascotDisplay'
import { logError, logInfo } from '../../../lib/utils/logger'
import { haptics } from '../../../lib/utils/haptics'
import { useMiniRevealMotion } from '../../../hooks/useMiniRevealMotion'
import { looksLikeOfflineError } from '../../../lib/utils/offlineDetection'
import { evaluateProfessionInputQuality, isMeaningfulProfessionInput } from '../../../lib/onboarding/professionInputQuality'
import { sanitizeIndustrySource } from '../../../lib/onboarding/professionSubmissionGuard'
import Button from '../../../components/ui/Button'
import Card from '../../../components/ui/Card'
import JoyJoinIcon from '../../../components/ui/JoyJoinIcon'
import IntentCard from '../../../components/intent/IntentCard'
import type { IntentCardOption } from '../../../components/intent/IntentCard'
import OnboardingLoadingShell, { SHELL_EXIT_HOLD_MS } from '../../../components/loading/OnboardingLoadingShell'
import { ResponsiveSpacer } from '../../../components/ui/ResponsiveSpacer'
import FormStepper from '../../../components/ui/FormStepper'
import BoxJourneySpine from '../../../components/onboarding/BoxJourneySpine'
import { getOnboardingVoiceLine, type OnboardingVoiceStepId } from '@shared/copy/onboardingVoice'
import { ESSENTIAL_DATA_STEP_IDS, type EssentialDataStepId } from './stepIds'
import XiaoyueChatBubble from '../../../components/mascot/XiaoyueChatBubble'
import XiaoyueInlineError from '../../../components/mascot/XiaoyueInlineError'
import ProfessionChatOverlay from '../../../components/ProfessionChatOverlay'
import ContentBlockedError from '../../../components/ContentBlockedError'
import type { ProfessionClassificationData } from '../../../components/ProfessionChatOverlay'
import { getArchetypeVisual } from '../personality-test/visuals'
import { hexToRgba } from '../../../lib/utils/color'
import './index.scss'

function waitFor(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Wizard step exit animation duration (kept in sync with the step-exit
// keyframes in index.scss). The outgoing card plays this, then the incoming
// card mounts with the step-fade-in entry (0.34s in index.scss).
//
// 140ms/12rpx read as a hard cut on device: the card was gone before the eye
// could register movement, so the swap looked like the finished card had
// already been packed away. The tuck now travels 40rpx with a 0.96 scale over
// 220ms — the shortest exit that still reads as "this card went into the box"
// while staying under the ~250ms responsive ceiling.
const STEP_EXIT_MS = 220
// Branded completion beat: how long the CTA holds its 已保存 state (with the
// coach bubble speaking the submit-success voice line) before navigating —
// mirrors profile-review's isCelebrating precedent.
const CELEBRATE_HOLD_MS = 700
const currentYear = new Date().getFullYear()
const BIRTH_YEAR_RANGE = Array.from(
  { length: currentYear - 1970 - 17 },
  (_, index) => currentYear - 18 - index,
)
// Picker wheel opens at ~28 years old instead of the 18-year-old top of the
// range, so the median user scrolls a few rows rather than seventeen.
const DEFAULT_BIRTH_YEAR_INDEX = Math.max(0, BIRTH_YEAR_RANGE.indexOf(currentYear - 28))
// Optional pickers open on a neutral entry so an unscrolled wheel + 确定 can
// never silently record a wrong fact (单身 / 香港) about the user.
const DEFAULT_RELATIONSHIP_INDEX = Math.max(0, RELATIONSHIP_STATUS_OPTIONS.indexOf('不透露'))
const DEFAULT_CITY_INDEX = Math.max(0, CURRENT_CITY_OPTIONS.indexOf('深圳'))

interface StepConfig {
  id: EssentialDataStepId
  title: string
  mascotPose: 'thinking' | 'casual' | 'pointing'
}

// Coach-bubble copy lives in the archetype voice matrix
// (packages/shared/src/copy/onboardingVoice.ts) — Tier A per-archetype
// lines with Tier B step defaults. STEP_CONFIG ids map 1:1 onto
// `essential-${id}` voice step keys (guarded by essentialDataVoiceMap.test).
const STEP_CONFIG: StepConfig[] = [
  {
    id: 'displayName',
    title: '大家怎么称呼你？',
    mascotPose: 'casual',
  },
  {
    id: 'intent',
    title: '这次聚会，你最想……',
    mascotPose: 'casual',
  },
  {
    id: 'aboutYou',
    title: '聊聊你的基本情况',
    mascotPose: 'pointing',
  },
  {
    id: 'professionalProfile',
    title: '你的职业身份',
    mascotPose: 'pointing',
  },
  {
    id: 'location',
    title: '你从哪来，在哪混？',
    mascotPose: 'casual',
  },
]

/**
 * Content-violation field → owning step. Used to jump the wizard back to the
 * step containing the offending field when the server rejects the submit.
 */
const FIELD_TO_STEP_ID: Record<string, EssentialDataStepId> = {
  displayName: 'displayName',
  intent: 'intent',
  gender: 'aboutYou',
  birthYear: 'aboutYou',
  lifeStage: 'aboutYou',
  educationLevel: 'professionalProfile',
  occupationId: 'professionalProfile',
  industryRawInput: 'professionalProfile',
  relationshipStatus: 'professionalProfile',
  currentCity: 'location',
  hometownRegionCity: 'location',
}

const TOTAL_STEPS = STEP_CONFIG.length

// One-line predictability for the pinned CTA: the next micro-step's topic is
// named in the button, so the wizard never feels like an open-ended form.
const STEP_PREVIEW_LABELS: Record<string, string> = {
  displayName: '聚会偏好',
  intent: '基本情况',
  aboutYou: '职业身份',
  professionalProfile: '所在城市',
}

const ESSENTIAL_DATA_CACHE_KEY = 'joyjoin_essential_data_progress'

interface CachedProgress {
  // Step is persisted by id (not index) so a mid-onboarding deploy that
  // reorders steps never resumes a user on the wrong screen.
  currentStepId?: EssentialDataStepId
  displayName: string
  gender: string
  birthYear: number
  currentCity: string
  hometownRegionCity: string
  relationshipStatus: string
  educationLevel: string
  occupationId: string
  lifeStage: string
  intent: string[]
  timestamp: number
}

function getBirthYear(user: Record<string, unknown> | undefined): number {
  if (!user) return 0
  const raw = user.birthYear
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw)
    if (Number.isFinite(parsed)) return parsed
  }
  const birthdate = typeof user.birthdate === 'string' ? user.birthdate : ''
  if (birthdate !== '') {
    const year = new Date(birthdate).getFullYear()
    if (Number.isFinite(year)) return year
  }
  return 0
}

const WORK_MODE_TO_LIFE_STAGE: Record<string, string> = {
  founder: '创业中',
  self_employed: '自由职业',
  employed: '职场老手',
  student: '学生党',
}

function getLifeStage(user: Record<string, unknown> | undefined): string {
  if (!user) return ''
  if (typeof user.lifeStage === 'string' && user.lifeStage !== '') {
    return user.lifeStage
  }
  // One-release fallback: existing users with workMode but no lifeStage
  const legacy = typeof user.workMode === 'string' ? user.workMode : ''
  return WORK_MODE_TO_LIFE_STAGE[legacy] || ''
}

function readCachedProgress(): CachedProgress | null {
  try {
    const raw = Taro.getStorageSync(ESSENTIAL_DATA_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedProgress
    const age = Date.now() - (parsed.timestamp || 0)
    if (age > 24 * 60 * 60 * 1000) {
      Taro.removeStorageSync(ESSENTIAL_DATA_CACHE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function saveCachedProgress(data: CachedProgress) {
  try {
    Taro.setStorageSync(ESSENTIAL_DATA_CACHE_KEY, JSON.stringify({ ...data, timestamp: Date.now() }))
  } catch {
    // ignore
  }
}

export default function EssentialDataPage() {
  const { shouldReduceMotion } = useMiniRevealMotion()
  const router = useRouter()
  const isEditingFromReview = router.params.from === 'review'
  const requestedStepId = router.params.step
  const [currentStep, setCurrentStep] = useState(() => {
    const requestedIndex = requestedStepId
      ? ESSENTIAL_DATA_STEP_IDS.indexOf(requestedStepId as (typeof ESSENTIAL_DATA_STEP_IDS)[number])
      : -1
    return requestedIndex >= 0 ? requestedIndex : 0
  })
  const [displayName, setDisplayName] = useState('')
  // True only when the displayName value was prefilled from the user's stored
  // WeChat nickname (no typed value, no cache, no server displayName). Drives
  // the "已带入你的微信昵称" hint; cleared the moment the user edits the field.
  const [namePrefilledFromWeChat, setNamePrefilledFromWeChat] = useState(false)
  const hasEditedDisplayNameRef = useRef(false)
  const [gender, setGender] = useState('')
  const [birthYear, setBirthYear] = useState(0)
  const [currentCity, setCurrentCity] = useState('')
  const [hometownRegionCity, setHometownRegionCity] = useState('')
  const [relationshipStatus, setRelationshipStatus] = useState('')
  const [educationLevel, setEducationLevel] = useState('')
  const [professionText, setProfessionText] = useState('')
  const [isProfessionOverlayClosing, setIsProfessionOverlayClosing] = useState(false)
  const [lifeStage, setLifeStage] = useState('')
  const [intent, setIntent] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPageExiting, setIsPageExiting] = useState(false)
  const [error, setError] = useState('')
  const [contentViolations, setContentViolations] = useState<Record<string, string>>({})
  const [showProfessionOverlay, setShowProfessionOverlay] = useState(false)
  // PR-8: field-level inline validation hints (replace bare toasts) — the
  // profession hint persists until the field is re-opened or accepted.
  const [professionHint, setProfessionHint] = useState('')
  const [professionClassification, setProfessionClassification] = useState<ProfessionClassificationData | null>(null)
  /**
   * 「不想说」is a preference, not a data gap. We persist `user_declined` so
   * every surface knows to hide the profession block entirely instead of
   * nagging with a 待补充 slot (visual spec §6).
   */
  const [professionDeclined, setProfessionDeclined] = useState(false)
  // Direction-aware step swap: the outgoing card plays a 220ms exit (forward
  // tucks up, back drops down) before the new card mounts.
  const [isStepExiting, setIsStepExiting] = useState(false)
  const [stepDirection, setStepDirection] = useState<'forward' | 'back'>('forward')
  // First paint keeps the 0.08s mascot→card stagger; every later swap must
  // enter immediately, otherwise the delay adds dead air between the outgoing
  // card leaving and the new one arriving (reads as a dropped frame).
  const [hasSwappedStep, setHasSwappedStep] = useState(false)
  const stepExitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Loading-shell continuity bridge: hold the shell through a short exit
  // fade once auth resolves so the swap to content never flashes bare bg.
  const [shellFading, setShellFading] = useState(false)
  const [shellDismissed, setShellDismissed] = useState(false)
  const shellRenderedRef = useRef(false)
  // Branded submit celebration: the CTA holds 已保存 while the coach bubble
  // speaks the submit-success line, then navigation proceeds.
  const [isCelebrating, setIsCelebrating] = useState(false)
  // Back-reaction throttle: one coach line per step per page-visit.
  const backReactionSeenRef = useRef<Set<string>>(new Set())

  useResetOnShow(setIsPageExiting, setIsSubmitting, setIsStepExiting, setShellFading, setIsCelebrating)

  // A re-showed page (swipe-back) starts a fresh visit for back-reaction
  // throttling, so the coach may notice a back again on re-entry.
  useDidShow(() => {
    backReactionSeenRef.current.clear()
  })

  const [mascotReaction, setMascotReaction] = useState('')
  const mascotTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { user, isLoading } = useAuthGuard({
    suspendOnboardingRedirect: isSubmitting || isPageExiting || isEditingFromReview,
  })

  const userArchetype = (user?.primaryArchetype as string | undefined) || (user?.archetype as string | undefined) || ''
  const archetypeVisual = userArchetype ? getArchetypeVisual(userArchetype) : null
  const accentColor = archetypeVisual?.accent || ''
  const invalidateAuth = useInvalidateAuth()
  const analytics = useOnboardingAnalytics('essential-data', { enabled: !isLoading })
  const { saveCheckpoint } = useOnboardingCheckpoint()

  // R1-3 funnel: mid-wizard exit (swipe-back / forward nav / app background /
  // unload) without completing fires step_abandoned once per visit; the guard
  // suppresses the post-submit navigation so it never false-positives.
  const { markCompleted: markWizardCompleted } = useStepAbandonGuard(() => {
    if (isLoading) return
    analytics.stepAbandoned('exit', {
      stepId: STEP_CONFIG[currentStep]?.id,
      stepIndex: currentStep,
    })
  })

  // Per-substep enter signal — stepId + stepIndex pair with the per-substep
  // step_completed fired in handleNext.
  useEffect(() => {
    if (isLoading) return
    const stepId = STEP_CONFIG[currentStep]?.id
    if (!stepId) return
    analytics.stepEnter({ stepId, stepIndex: currentStep })
  }, [analytics, currentStep, isLoading])

  // Restore from cache or user data on mount
  useEffect(() => {
    if (isLoading || !user) return

    const cached = readCachedProgress()
    const source = user as unknown as Record<string, unknown>

    // WeChat nickname prefill (R3-8): slots in below the existing priority
    // (typed value → cache → server displayName) as the last default, so the
    // first screen feels half-answered for users whose nickname was captured.
    const cachedDisplayName = cached?.displayName || ''
    const serverDisplayName = typeof source.displayName === 'string' ? source.displayName : ''
    const wechatNickname = typeof source.wechatNickname === 'string' ? source.wechatNickname.trim() : ''
    setDisplayName((c) => c || cachedDisplayName || serverDisplayName || wechatNickname)
    if (wechatNickname !== '' && cachedDisplayName === '' && serverDisplayName === '' && !hasEditedDisplayNameRef.current) {
      setNamePrefilledFromWeChat(true)
    }
    setGender((c) => c || cached?.gender || (typeof source.gender === 'string' ? source.gender : '') || '')
    setBirthYear((c) => c || cached?.birthYear || getBirthYear(source))
    setCurrentCity((c) => c || cached?.currentCity || (typeof source.currentCity === 'string' ? source.currentCity : '') || '')
    setHometownRegionCity((c) => c || cached?.hometownRegionCity || (typeof source.hometownRegionCity === 'string' ? source.hometownRegionCity : '') || '')
    setRelationshipStatus((c) => c || cached?.relationshipStatus || (typeof source.relationshipStatus === 'string' ? source.relationshipStatus : '') || '')
    setEducationLevel((c) => c || cached?.educationLevel || (typeof source.educationLevel === 'string' ? source.educationLevel : '') || '')
    setProfessionText((c) => {
      if (c) return c
      if (cached?.occupationId) return cached.occupationId
      if (typeof source.occupationId === 'string') {
        return source.occupationId
      }
      return ''
    })
    setLifeStage((c) => c || cached?.lifeStage || getLifeStage(source))
    setIntent((c) => (c.length > 0 ? c : cached?.intent || (Array.isArray(source.intent) ? source.intent.filter((item): item is string => typeof item === 'string') : [])))
    // Legacy caches stored a numeric step index; those are ignored (fields
    // still restore) so a stale index can never land on the wrong step.
    const cachedStepIndex = cached?.currentStepId ? ESSENTIAL_DATA_STEP_IDS.indexOf(cached.currentStepId) : -1
    setCurrentStep((c) => (c === 0 && cachedStepIndex > 0 ? cachedStepIndex : c))
  }, [user, isLoading])

  // Auto-save to cache on field changes
  useEffect(() => {
    saveCachedProgress({
      currentStepId: STEP_CONFIG[currentStep]?.id,
      displayName,
      gender,
      birthYear,
      currentCity,
      hometownRegionCity,
      relationshipStatus,
      educationLevel,
      occupationId: professionText,
      lifeStage,
      intent,
      timestamp: Date.now(),
    })
  }, [currentStep, displayName, gender, birthYear, currentCity, hometownRegionCity, relationshipStatus, educationLevel, professionText, lifeStage, intent])

  const cityOptions = useMemo(() => [...CURRENT_CITY_OPTIONS], [])
  const relationshipOptions = useMemo(() => [...RELATIONSHIP_STATUS_OPTIONS], [])
  const occupationGuidance = useMemo(() => getOccupationGuidance(intent[0] ?? INTENT_OPTIONS[0].value), [intent])

  const birthYearIndex = birthYear > 0 ? BIRTH_YEAR_RANGE.indexOf(birthYear) : -1
  const currentCityIndex = currentCity ? cityOptions.findIndex((option) => option === currentCity) : -1
  const relationshipIndex = relationshipStatus ? relationshipOptions.findIndex((option) => option === relationshipStatus) : -1
  const intentOptions = useMemo(
    () =>
      [...INTENT_OPTIONS, INTENT_FLEXIBLE_OPTION].map((option) => ({
        ...option,
        subtitle: option.subtitle ?? (option as { description?: string }).description,
      })),
    [],
  )

  const stepConfig = STEP_CONFIG[currentStep]

  /** Set a temporary mascot reaction message; clears on step change. */
  const triggerMascotReaction = useCallback((message: string) => {
    if (mascotTimeoutRef.current) {
      clearTimeout(mascotTimeoutRef.current)
    }
    setMascotReaction(message)
    mascotTimeoutRef.current = setTimeout(() => {
      setMascotReaction('')
      mascotTimeoutRef.current = null
    }, 3000)
  }, [])

  // Cleanup mascot reaction timeout on unmount
  useEffect(() => {
    return () => {
      if (mascotTimeoutRef.current) {
        clearTimeout(mascotTimeoutRef.current)
      }
      if (stepExitTimerRef.current) {
        clearTimeout(stepExitTimerRef.current)
      }
    }
  }, [])

  // Loading-shell continuity bridge: hold the shell for a short exit fade
  // once auth resolves. Reduced motion swaps instantly; a shell that never
  // rendered (fast cached auth) is dismissed without any hold.
  // NOTE: the fading guard lives in a ref — putting `shellFading` state in
  // this effect's deps would re-run the effect on the setState and cancel
  // the very timer it just created (stuck-shell bug, caught 2026-08-19 by
  // the H5 screenshot probe).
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

  const isStepValid = useMemo(() => {
    switch (currentStep) {
      case 0:
        return displayName.trim().length >= 1
      case 1:
        return intent.length > 0
      case 2:
        return gender !== '' && birthYear > 0 && lifeStage !== ''
      case 3:
        return true
      case 4:
        return currentCity !== ''
      default:
        return false
    }
  }, [currentStep, displayName, gender, birthYear, lifeStage, currentCity, intent.length])

  // Direction-aware wizard step swap: the outgoing card plays a 220ms exit
  // (forward tucks up, back drops down), then the new card mounts with the
  // step-fade-in entry. Reduced motion swaps instantly.
  const advanceStep = useCallback((direction: 'forward' | 'back') => {
    if (shouldReduceMotion) {
      setCurrentStep((s) => (direction === 'forward' ? s + 1 : s - 1))
      return
    }
    if (stepExitTimerRef.current) {
      clearTimeout(stepExitTimerRef.current)
    }
    setStepDirection(direction)
    setHasSwappedStep(true)
    setIsStepExiting(true)
    stepExitTimerRef.current = setTimeout(() => {
      setCurrentStep((s) => (direction === 'forward' ? s + 1 : s - 1))
      setIsStepExiting(false)
      stepExitTimerRef.current = null
    }, STEP_EXIT_MS)
  }, [shouldReduceMotion])

  const handleNext = useCallback(() => {
    if (!isStepValid || isStepExiting) return
    if (currentStep < TOTAL_STEPS - 1) {
      analytics.stepCompleted({ stepId: stepConfig.id, stepIndex: currentStep, stepNumber: currentStep + 1 })
      haptics('medium')
      setMascotReaction('')
      advanceStep('forward')
    }
  }, [currentStep, analytics, stepConfig.id, isStepValid, isStepExiting, advanceStep])

  // Multi-step jump (content-violation recovery): reuses the same 220ms
  // direction-aware exit as advanceStep so error recovery never reads as an
  // abrupt teleport. Direction derives from the target's position.
  const jumpToStep = useCallback((target: number) => {
    if (target === currentStep) return
    if (shouldReduceMotion || target < 0 || target >= TOTAL_STEPS) {
      setCurrentStep(target)
      return
    }
    const direction: 'forward' | 'back' = target > currentStep ? 'forward' : 'back'
    if (stepExitTimerRef.current) {
      clearTimeout(stepExitTimerRef.current)
    }
    setStepDirection(direction)
    setHasSwappedStep(true)
    setIsStepExiting(true)
    stepExitTimerRef.current = setTimeout(() => {
      setCurrentStep(target)
      setIsStepExiting(false)
      stepExitTimerRef.current = null
    }, STEP_EXIT_MS)
  }, [currentStep, shouldReduceMotion])

  const handleBack = useCallback(() => {
    if (currentStep > 0 && !isStepExiting) {
      haptics('light')
      // Coach back-reaction: Xiaoyue notices the change of mind once per
      // step per page-visit. Never overrides an active mascot reaction or
      // a visible content-violation error on the target step.
      const hadActiveReaction = mascotReaction !== ''
      const targetStepId = STEP_CONFIG[currentStep - 1]?.id
      const targetStepHasViolation =
        targetStepId != null &&
        Object.keys(contentViolations).some((field) => FIELD_TO_STEP_ID[field] === targetStepId)
      setMascotReaction('')
      advanceStep('back')
      if (!hadActiveReaction && targetStepId != null && !targetStepHasViolation && !backReactionSeenRef.current.has(targetStepId)) {
        backReactionSeenRef.current.add(targetStepId)
        triggerMascotReaction(getOnboardingVoiceLine('essential-back', userArchetype))
      }
    }
  }, [currentStep, isStepExiting, advanceStep, mascotReaction, contentViolations, triggerMascotReaction, userArchetype])

  const handleForceSkip = useCallback(async () => {
    haptics('light')
    try {
      const { confirm } = await Taro.showModal({
        title: '跳过当前步骤',
        content: '确定跳过？填完排桌会更准',
        confirmText: '确认跳过',
        cancelText: '继续填写',
      })
      if (!confirm) return
      // Force-skip is a deliberate mid-wizard exit: count it as an abandonment
      // of the current sub-step, then complete the guard so the navigation
      // away doesn't double-fire.
      analytics.stepAbandoned('force_skip', {
        stepId: STEP_CONFIG[currentStep]?.id,
        stepIndex: currentStep,
      })
      markWizardCompleted()
      setIsSubmitting(true)
      const response = await apiRequest<AuthUserResponse>({ path: '/api/auth/onboarding/force-skip', method: 'POST' })
      await invalidateAuth()
      const nextStep = response.nextStep ?? 'discover'
      await navigateToMiniProgramNextStep(nextStep, { mode: 'replace' })
    } catch (err) {
      const message = err instanceof Error ? err.message : getErrorForSurface('skip-failed', 'inline-error')
      logError('[EssentialData] Force-skip failed', { message })
      setError(message)
    } finally {
      setIsSubmitting(false)
    }
  }, [analytics, currentStep, invalidateAuth, markWizardCompleted])

  const handleSubmit = useCallback(async () => {
    if (isSubmitting) return
    setError('')

    // Pre-flight connectivity check (mirrors extended-data): fail fast with
    // unified offline copy before any network attempt. PR-8: surfaced as the
    // inline 悦仔 error row in the tray, not a bare toast.
    try {
      const network = await Taro.getNetworkType()
      if (network.networkType === 'none') {
        setError(getErrorForSurface('offline-preflight', 'inline-error'))
        analytics.errorOccurred('submit_offline', 'network unavailable')
        return
      }
    } catch {
      // Best-effort: continue if network detection fails
    }

    setIsSubmitting(true)

    try {
      const professionForSubmit = professionText.trim()
      const shouldSubmitProfession = professionForSubmit !== '' && isMeaningfulProfessionInput(professionForSubmit)
      const payload = {
        displayName: displayName.trim(),
        gender,
        birthYear,
        currentCity,
        ...(hometownRegionCity.trim() !== '' ? { hometownRegionCity: hometownRegionCity.trim() } : {}),
        ...(relationshipStatus ? { relationshipStatus } : {}),
        ...(educationLevel ? { educationLevel } : {}),
        // 「不想说」persists a preference marker only — no text, no classification.
        // Skipped when the user actually submitted a profession in this pass.
        ...(professionDeclined && !shouldSubmitProfession
          ? { industrySource: INDUSTRY_SOURCE.userDeclined }
          : {}),
        ...(shouldSubmitProfession
          ? {
              occupationId: professionForSubmit,
              industryRawInput: professionForSubmit,
              ...(professionClassification?.standardizedOccupationId ? { standardizedOccupationId: professionClassification.standardizedOccupationId } : {}),
              ...(professionClassification?.industryCategoryLabel ? { industryCategoryLabel: professionClassification.industryCategoryLabel } : {}),
              ...(professionClassification?.industrySegmentLabel ? { industrySegmentLabel: professionClassification.industrySegmentLabel } : {}),
              ...(professionClassification?.industryNicheLabel ? { industryNicheLabel: professionClassification.industryNicheLabel } : {}),
              ...(professionClassification?.industryCategory ? { industryCategory: professionClassification.industryCategory } : {}),
              ...(professionClassification?.industrySegmentNew ? { industrySegmentNew: professionClassification.industrySegmentNew } : {}),
              ...(professionClassification?.industryNiche ? { industryNiche: professionClassification.industryNiche } : {}),
              ...(professionClassification?.industrySource ? { industrySource: sanitizeIndustrySource(professionClassification.industrySource) } : {}),
              ...(professionClassification?.industryConfidence !== undefined ? { industryConfidence: professionClassification.industryConfidence } : {}),
            }
          : {}),
        ...(lifeStage ? { lifeStage } : {}),
        ...(intent.length > 0 ? { intent } : {}),
      }

      logInfo('[EssentialData] Submitting', { fields: Object.keys(payload).length })
      const submitResponse = await submitEssentialData(apiRequest, payload)
      // Checkpoint + auth refresh are fire-and-forget: the submit response
      // already carries the server-computed nextStep, and the background
      // invalidateAuth() keeps the Infinity-stale auth cache fresh for the
      // rest of the app.
      void saveCheckpoint('essential-data')
      void invalidateAuth()
      Taro.removeStorageSync(ESSENTIAL_DATA_CACHE_KEY)
      // Old-server fallback: only refetch auth state when the submit response
      // predates the nextStep field.
      const nextStep = submitResponse.nextStep ?? (await getUserState()).nextStep

      if (!isEditingFromReview) {
        analytics.stepCompleted({
          fieldsCompleted: Object.keys(payload).length,
          nextStep: nextStep ?? 'extended-data',
        })
        // Submit succeeded — the onward navigation must not count as abandonment.
        markWizardCompleted()
      }

      // Branded completion beat (2026-08-18): the system success toast is
      // replaced by the coach bubble speaking the archetype-voice
      // submit-success line + a short CTA hold, mirroring profile-review's
      // isCelebrating precedent. System toasts survive only for errors.
      setIsCelebrating(true)
      haptics('success')
      triggerMascotReaction(getOnboardingVoiceLine('essential-submit-success', userArchetype))
      await waitFor(CELEBRATE_HOLD_MS)
      if (isEditingFromReview) {
        setIsPageExiting(true)
        await Taro.navigateBack()
        return
      }
      await navigateToMiniProgramNextStep(nextStep, {
        mode: 'replace',
        transition: { beforeNavigate: () => setIsPageExiting(true) },
      })
    } catch (err) {
      // Check for content violation (server 敏感词过滤)
      const errorData = (err as Record<string, unknown>)?.data as Record<string, unknown> | undefined
      if (errorData?.code === 'CONTENT_VIOLATION') {
        const violation = errorData?.violation as Record<string, unknown> | undefined
        const field = (violation?.field as string) || ''
        const fieldMessage = (violation?.message as string) || (err instanceof Error ? err.message : getErrorForSurface('submit-failed', 'inline-error'))

        if (field) {
          setContentViolations((prev) => ({ ...prev, [field]: fieldMessage }))
          // Navigate to the step containing this field if needed — direction-
          // aware exit keeps the recovery visually continuous.
          const targetStepId = FIELD_TO_STEP_ID[field]
          const targetStep = targetStepId ? STEP_CONFIG.findIndex((s) => s.id === targetStepId) : -1
          if (targetStep >= 0 && currentStep !== targetStep) {
            jumpToStep(targetStep)
          }
          setError('')
        } else {
          setError(fieldMessage)
        }

        analytics.errorOccurred('content_violation', fieldMessage)
        logError('[EssentialData] Content violation', { field, message: fieldMessage })
        return
      }

      // Offline branch: drafts genuinely persist in the local progress cache
      // (removed only on success), so the copy can promise safe re-submit.
      if (looksLikeOfflineError(err)) {
        const offlineMessage = getErrorForSurface('offline-draft-safe', 'inline-error')
        setError(offlineMessage)
        analytics.errorOccurred('submit_offline', offlineMessage)
        logError('[EssentialData] Submit failed offline', { message: offlineMessage })
        return
      }

      const message = err instanceof Error ? err.message : getErrorForSurface('submit-failed', 'inline-error')
      setError(message)
      analytics.errorOccurred('submit_failed', message)
      logError('[EssentialData] Submit failed', { message })
    } finally {
      setIsSubmitting(false)
    }
  }, [analytics, birthYear, currentCity, displayName, educationLevel, gender, hometownRegionCity, intent, invalidateAuth, isEditingFromReview, isSubmitting, markWizardCompleted, professionText, professionClassification, relationshipStatus, saveCheckpoint, lifeStage, currentStep, triggerMascotReaction, userArchetype, jumpToStep])

  const handleProfessionSubmit = useCallback((value: string, classification?: ProfessionClassificationData) => {
    const quality = evaluateProfessionInputQuality(value)
    if (!quality.valid) {
      // PR-8: field-level inline hint instead of a bare toast. The overlay
      // closes so the hint is visible at the profession field; the user can
      // re-open the overlay from there (or leave the optional field empty).
      setProfessionHint('职业身份可以跳过，或写具体一点')
      setProfessionText('')
      setProfessionClassification(null)
      setIsProfessionOverlayClosing(true)
      setTimeout(() => {
        setShowProfessionOverlay(false)
        setIsProfessionOverlayClosing(false)
      }, shouldReduceMotion ? 0 : 350)
      return
    }
    setProfessionHint('')
    setProfessionText(quality.normalized)
    setProfessionDeclined(false)
    if (classification) {
      setProfessionClassification(classification)
    } else {
      setProfessionClassification(null)
    }
    setIsProfessionOverlayClosing(true)
    setTimeout(() => {
      setShowProfessionOverlay(false)
      setIsProfessionOverlayClosing(false)
    }, shouldReduceMotion ? 0 : 350)
  }, [shouldReduceMotion])

  const handleProfessionSkip = useCallback(() => {
    setIsProfessionOverlayClosing(true)
    setTimeout(() => {
      setShowProfessionOverlay(false)
      setIsProfessionOverlayClosing(false)
    }, shouldReduceMotion ? 0 : 350)
  }, [shouldReduceMotion])

  /** 「不想说」— closes like a skip, but leaves a durable `user_declined` marker. */
  const handleProfessionDecline = useCallback(() => {
    setProfessionDeclined(true)
    setProfessionClassification(null)
    handleProfessionSkip()
  }, [handleProfessionSkip])

  const INTENT_REACTIONS: Record<string, string> = useMemo(
    () => ({
      friends: '想认识新朋友',
      networking: '想拓展人脉',
      discussion: '想深聊',
      fun: '想玩得开心',
      explore: '想尝鲜',
      romance: '想遇见心动的人',
      flexible: '交给悦仔安排',
    }),
    [],
  )

  const toggleIntent = useCallback(
    (value: string) => {
      setIntent((current) => {
        // No selection cap: every explicit intent stays selectable, and
        // selecting all of them no longer collapses to 随缘.
        const next = toggleIntentValue(current, value)
        if (!next) {
          return current
        }

        if (value === INTENT_FLEXIBLE_OPTION.value && next.length === 1) {
          haptics('light')
          triggerMascotReaction(INTENT_REACTIONS.flexible)
        } else if (next.length < current.length) {
          haptics('light')
          triggerMascotReaction('好，再调整一下')
        } else {
          haptics('light')
          triggerMascotReaction(INTENT_REACTIONS[value] ?? '收到！')
        }
        return next
      })
    },
    [INTENT_REACTIONS, triggerMascotReaction],
  )

  // Memoize intent grid to prevent re-render on unrelated state changes.
  // Zero-scroll layout (2026-09-11): the six explicit intents render as
  // compact cards in a 3-column × 2-row grid; 随缘 is a full-width slim strip
  // below the grid — semantically "交给悦仔安排", not a seventh peer card.
  const intentGrid = useMemo(() => {
    const isFlexibleActive = intent.includes(INTENT_FLEXIBLE_OPTION.value)
    const gridOptions = intentOptions.filter(
      (option: IntentCardOption) => option.value !== INTENT_FLEXIBLE_OPTION.value,
    )
    const flexibleOption = intentOptions.find(
      (option: IntentCardOption) => option.value === INTENT_FLEXIBLE_OPTION.value,
    )

    const renderCard = (option: IntentCardOption, variant: 'compact' | 'strip', iconSize: number) => {
      const isExplicitlySelected = intent.includes(option.value)
      const isFlexibleOption = option.value === INTENT_FLEXIBLE_OPTION.value
      const isDimmed = isFlexibleActive && !isFlexibleOption && !isExplicitlySelected

      return (
        <IntentCard
          key={option.value}
          option={option}
          variant={variant}
          selected={isExplicitlySelected}
          dimmed={isDimmed}
          onClick={() => toggleIntent(option.value)}
          iconSize={iconSize}
          testId={`essential-intent-${option.value}`}
        />
      )
    }

    return (
      <View className='essential-data__intent-picker'>
        <View className='essential-data__intent-grid'>
          {gridOptions.map((option: IntentCardOption) => renderCard(option, 'compact', 96))}
        </View>
        {flexibleOption ? renderCard(flexibleOption, 'strip', 64) : null}
      </View>
    )
  }, [intentOptions, intent, toggleIntent])

  if (isLoading || (shellRenderedRef.current && !shellDismissed)) {
    return (
      <OnboardingLoadingShell
        stepLabel='装盒中'
        title={`${getMascotDisplayName(user)}在整理你的入场名片`}
        subtitle='填完这步就是兴趣热度'
        continuity
        exiting={shellFading}
      />
    )
  }

  const pageClass = ['essential-data', isPageExiting ? 'essential-data--exiting' : ''].filter(Boolean).join(' ')
  const stepExitClass = isStepExiting
    ? stepDirection === 'forward'
      ? ' essential-data__card--exit-forward'
      : ' essential-data__card--exit-back'
    : ''
  const stepMotionClass = `${hasSwappedStep ? ' essential-data__card--swap' : ''}${stepExitClass}`
  // Field-level positive state. Gated on the user actually editing — a WeChat
  // prefill must never render as "this is my choice" before they touch it.
  const displayNameFieldClass = contentViolations.displayName
    ? ' essential-data__input--error'
    : displayName.trim() !== '' && !namePrefilledFromWeChat
      ? ' essential-data__input--filled'
      : ''

  return (
    <View className={pageClass}>
      {/* 装盒进度 spine: the macro journey (Bet 3) — FormStepper below it
          owns the micro steps inside this page. */}
      <BoxJourneySpine
        step={1}
        accentColor={accentColor || undefined}
        className='essential-data__spine'
      />
      <FormStepper
        currentStep={currentStep}
        totalSteps={TOTAL_STEPS}
        stepLabels={STEP_CONFIG.map((s) => s.title)}
        onBack={handleBack}
        showBack={currentStep > 0}
        accentColor={accentColor || undefined}
      />

      <ScrollView className='essential-data__scroll' scrollY enhanced showScrollbar={false}>
        <View className='essential-data__shell'>
          {/* Xiaoyue coaching bubble — narrates as the user's archetype
              (Bet 1 人格在场, Tier A voice matrix with Tier B fallback) */}
          <View className='essential-data__stage essential-data__stage--1'>
            <XiaoyueChatBubble
              content={
                mascotReaction ||
                getOnboardingVoiceLine(
                  `essential-${stepConfig.id}` as OnboardingVoiceStepId,
                  userArchetype,
                )
              }
              pose={stepConfig.mascotPose}
              horizontal
              // No pulse on the form steps: in this codebase the pulse ring
              // already means "working" (--loading runs the same animation at
              // 1.2s). A mascot pulsing forever on a form reads as busy, and
              // busy read 2 seconds at a time stops being read at all.
              showGlow={currentStep !== 0}
              avatarSize={currentStep === 1 ? MASCOT_SIZE.sm : ONBOARDING_MASCOT_SIZE}
            />
          </View>

          {/* Step 1: Display name */}
          {currentStep === 0 && (
            <Card className={`essential-data__card essential-data__stage essential-data__stage--2${stepMotionClass}`}>
              <View className='essential-data__field' id='field-displayName'>
                <Text className='essential-data__label'>
                  昵称<Text className='essential-data__required'>*</Text>
                </Text>
                <Input
                  className={`essential-data__input${displayNameFieldClass}`}
                  placeholder='大家在活动里会怎么称呼你'
                  placeholderClass='essential-data__input-placeholder'
                  aria-label='昵称，必填'
                  type='nickname'
                  confirm-type='done'
                  value={displayName}
                  onInput={(e) => {
                    hasEditedDisplayNameRef.current = true
                    setNamePrefilledFromWeChat(false)
                    setDisplayName(e.detail.value)
                    setContentViolations((prev) => ({ ...prev, displayName: '' }))
                  }}
                  onConfirm={() => {
                    // Keyboard 完成 key rides the same direction-aware advance
                    // path as the CTA (guard, haptics, analytics included).
                    handleNext()
                  }}
                  maxlength={20}
                />
                {namePrefilledFromWeChat && (
                  <Text className='essential-data__hint essential-data__hint--prefill'>已带入你的微信昵称，可以改</Text>
                )}
                <Text className='essential-data__hint'>1–20 个字符</Text>
                <ContentBlockedError
                  message={contentViolations.displayName || ''}
                  visible={!!contentViolations.displayName}
                  fieldName='displayName'
                  onDismiss={() => setContentViolations((prev) => {
                    const next = { ...prev }
                    delete next.displayName
                    return next
                  })}
                />
              </View>
            </Card>
          )}

          {/* Step 1: Intent */}
          {currentStep === 1 && (
            <Card className={`essential-data__card essential-data__stage essential-data__stage--2${stepMotionClass}`}>
              <View className='essential-data__field'>
                {intentGrid}
                <Text className='essential-data__hint'>可以多选 都感兴趣就选随缘</Text>
              </View>
            </Card>
          )}

          {/* Step 2: About you — gender + birth year + life stage */}
          {currentStep === 2 && (
            <Card className={`essential-data__card essential-data__stage essential-data__stage--2${stepMotionClass}`}>
              <View className='essential-data__field'>
                <Text className='essential-data__label'>
                  性别<Text className='essential-data__required'>*</Text>
                </Text>
                <View className='essential-data__choice-row'>
                  {GENDER_OPTIONS.map((option) => {
                    const selected = gender === option
                    return (
                      <View
                        key={option}
                        className={['essential-data__choice-chip', selected ? 'essential-data__choice-chip--selected' : ''].filter(Boolean).join(' ')}
                        onClick={() => {
                          haptics('light')
                          setGender(option)
                        }}
                      >
                        <Text className='essential-data__choice-chip-text'>{option}</Text>
                      </View>
                    )
                  })}
                </View>
              </View>

              <View className='essential-data__field'>
                <Text className='essential-data__label'>
                  出生年份<Text className='essential-data__required'>*</Text>
                </Text>
                <Picker
                  mode='selector'
                  range={BIRTH_YEAR_RANGE}
                  value={birthYearIndex >= 0 ? birthYearIndex : DEFAULT_BIRTH_YEAR_INDEX}
                  onChange={(e) => {
                    const selectedIndex = Number(e.detail.value)
                    const year = BIRTH_YEAR_RANGE[selectedIndex] ?? 0
                    setBirthYear(year)
                    // P1 polish validation: picker confirmed on the resting
                    // wheel position (opened at the default, never scrolled).
                    if (birthYear === 0 && selectedIndex === DEFAULT_BIRTH_YEAR_INDEX) {
                      analytics.interaction('picker_default_adopted', { field: 'birthYear', value: year })
                    }
                    triggerMascotReaction(`${year}年，正是好年纪！`)
                  }}
                >
                  <View
                    className={['essential-data__picker', birthYear > 0 ? 'essential-data__picker--cta-selected' : 'essential-data__picker--cta'].filter(Boolean).join(' ')}
                    style={birthYear > 0 && accentColor ? { borderColor: accentColor, boxShadow: `0 2rpx 8rpx ${hexToRgba(accentColor, 0.12)}` } : undefined}
                    aria-label={birthYear > 0 ? `出生年份：${birthYear} 年` : '请选择出生年份'}
                    onClick={() => haptics('light')}
                  >
                    <Text className={['essential-data__picker-text', birthYear > 0 ? 'essential-data__picker-text--cta-selected' : 'essential-data__picker-text--cta'].filter(Boolean).join(' ')}>
                      {birthYear > 0 ? `${birthYear} 年` : '请选择出生年份'}
                    </Text>
                    {birthYear > 0 && (
                      <View className='essential-data__picker-check' style={accentColor ? { background: accentColor } : undefined}>
                        <JoyJoinIcon emoji='✓' tier='status' size={20} className='essential-data__picker-check-icon' />
                      </View>
                    )}
                  </View>
                </Picker>
              </View>

              <View className='essential-data__field'>
                <Text className='essential-data__label'>
                  人生阶段<Text className='essential-data__required'>*</Text>
                </Text>
                <View className='essential-data__choice-row essential-data__choice-row--life-stage'>
                  {LIFE_STAGE_OPTIONS.map((option) => {
                    const selected = lifeStage === option
                    return (
                      <View
                        key={option}
                        className={['essential-data__choice-chip', selected ? 'essential-data__choice-chip--selected' : ''].filter(Boolean).join(' ')}
                        onClick={() => {
                          haptics('light')
                          setLifeStage(option)
                          const reactions: Record<string, string> = {
                            '学生党': '学生党 记下了',
                            '职场新人': '刚工作 记下了',
                            '职场老手': '工作多年 记下了',
                            '创业中': '创业中 记下了',
                            '自由职业': '自由职业 记下了',
                          }
                          triggerMascotReaction(reactions[option] || '了解！')
                        }}
                      >
                        <Text className='essential-data__choice-chip-text'>{option}</Text>
                      </View>
                    )
                  })}
                </View>
              </View>
            </Card>
          )}

          {/* Step 3: Education + Occupation + Relationship */}
          {currentStep === 3 && (
            <Card className={`essential-data__card essential-data__stage essential-data__stage--2${stepMotionClass}`}>
              <View className='essential-data__field'>
                <Text className='essential-data__label'>学历</Text>
                <View className='essential-data__choice-row essential-data__choice-row--wrap'>
                  {EDUCATION_LEVEL_OPTIONS.map((option) => {
                    const selected = educationLevel === option
                    return (
                      <View
                        key={option}
                        className={['essential-data__choice-chip', 'essential-data__choice-chip--compact', selected ? 'essential-data__choice-chip--selected' : ''].filter(Boolean).join(' ')}
                        onClick={() => {
                          haptics('light')
                          setEducationLevel(selected ? '' : option)
                        }}
                      >
                        <Text className='essential-data__choice-chip-text'>{option}</Text>
                      </View>
                    )
                  })}
                </View>
              </View>

              <View className='essential-data__field'>
                <Text className='essential-data__label'>{occupationGuidance.title}</Text>
                <View
                  className={[
                    'essential-data__picker',
                    professionText !== '' ? 'essential-data__picker--cta-selected' : 'essential-data__picker--cta',
                  ].filter(Boolean).join(' ')}
                  style={professionText !== '' && accentColor ? { borderColor: accentColor, boxShadow: `0 2rpx 8rpx ${hexToRgba(accentColor, 0.12)}` } : undefined}
                  onClick={() => {
                    haptics('light')
                    setProfessionHint('')
                    // R2 — field-entry measurement: which intent context the
                    // user arrived with, and whether a value was prefilled.
                    analytics.interaction('profession_field_tapped', {
                      intent,
                      hasPrefill: professionText !== '',
                    })
                    setShowProfessionOverlay(true)
                  }}
                  aria-label={professionText !== '' ? `职业：${professionText}` : '选填（点击告诉悦仔你的职业）'}
                >
                  <Text
                    className={[
                      'essential-data__picker-text',
                      professionText !== '' ? 'essential-data__picker-text--cta-selected' : 'essential-data__picker-text--cta',
                    ].filter(Boolean).join(' ')}
                  >
                    {professionText !== '' ? professionText : '选填（点击告诉悦仔）'}
                  </Text>
                  {professionText !== '' && (
                    <View className='essential-data__picker-check' style={accentColor ? { background: accentColor } : undefined}>
                      <JoyJoinIcon emoji='✓' tier='status' size={20} className='essential-data__picker-check-icon' />
                    </View>
                  )}
                </View>
                {professionHint !== '' ? (
                  <View role='alert' aria-live='polite'>
                    <Text className='essential-data__hint essential-data__hint--warning'>{professionHint}</Text>
                  </View>
                ) : (
                  <Text className='essential-data__hint'>
                    {professionText !== '' ? '已记录 排桌时会用上' : occupationGuidance.matchPreview}
                  </Text>
                )}
              </View>

              <View className='essential-data__field'>
                <Text className='essential-data__label'>关系状态</Text>
                <Picker
                  mode='selector'
                  range={relationshipOptions}
                  value={relationshipIndex >= 0 ? relationshipIndex : DEFAULT_RELATIONSHIP_INDEX}
                  onChange={(e) => {
                    const selectedIndex = Number(e.detail.value)
                    const status = relationshipOptions[selectedIndex] ?? ''
                    setRelationshipStatus(status)
                    if (relationshipStatus === '' && selectedIndex === DEFAULT_RELATIONSHIP_INDEX) {
                      analytics.interaction('picker_default_adopted', { field: 'relationshipStatus', value: status })
                    }
                    triggerMascotReaction('记下了')
                  }}
                >
                  <View
                    className={['essential-data__picker', relationshipStatus !== '' ? 'essential-data__picker--cta-selected' : 'essential-data__picker--cta'].filter(Boolean).join(' ')}
                    style={relationshipStatus !== '' && accentColor ? { borderColor: accentColor, boxShadow: `0 2rpx 8rpx ${hexToRgba(accentColor, 0.12)}` } : undefined}
                    aria-label={relationshipStatus !== '' ? `关系状态：${relationshipStatus}` : '请选择关系状态'}
                    onClick={() => haptics('light')}
                  >
                    <Text className={['essential-data__picker-text', relationshipStatus !== '' ? 'essential-data__picker-text--cta-selected' : 'essential-data__picker-text--cta'].filter(Boolean).join(' ')}>
                      {relationshipStatus || '选填（点击选择）'}
                    </Text>
                    {relationshipStatus !== '' && (
                      <View className='essential-data__picker-check' style={accentColor ? { background: accentColor } : undefined}>
                        <JoyJoinIcon emoji='✓' tier='status' size={20} className='essential-data__picker-check-icon' />
                      </View>
                    )}
                  </View>
                </Picker>
              </View>
            </Card>
          )}

          {/* Step 4: Location */}
          {currentStep === 4 && (
            <Card className={`essential-data__card essential-data__stage essential-data__stage--2${stepMotionClass}`}>
              <View className='essential-data__field'>
                <Text className='essential-data__label'>
                  现居城市<Text className='essential-data__required'>*</Text>
                </Text>
                <Picker
                  mode='selector'
                  range={cityOptions}
                  value={currentCityIndex >= 0 ? currentCityIndex : DEFAULT_CITY_INDEX}
                  onChange={(e) => {
                    const selectedIndex = Number(e.detail.value)
                    const nextCity = cityOptions[selectedIndex] ?? ''
                    setCurrentCity(nextCity)
                    if (currentCity === '' && selectedIndex === DEFAULT_CITY_INDEX) {
                      analytics.interaction('picker_default_adopted', { field: 'currentCity', value: nextCity })
                    }
                  }}
                >
                  <View
                    className='essential-data__picker'
                    style={currentCity !== '' && accentColor ? { borderColor: accentColor, boxShadow: `0 2rpx 8rpx ${hexToRgba(accentColor, 0.12)}` } : undefined}
                    aria-label={currentCity !== '' ? `现居城市：${currentCity}` : '请选择现居城市'}
                    onClick={() => haptics('light')}
                  >
                    <Text className={['essential-data__picker-text', currentCity !== '' ? 'essential-data__picker-text--filled' : ''].filter(Boolean).join(' ')}>
                      {currentCity || '请选择'}
                    </Text>
                    {currentCity !== '' && (
                      <View className='essential-data__picker-check' style={accentColor ? { background: accentColor } : undefined}>
                        <JoyJoinIcon emoji='✓' tier='status' size={20} className='essential-data__picker-check-icon' />
                      </View>
                    )}
                  </View>
                </Picker>
              </View>

              <View className='essential-data__field'>
                <Text className='essential-data__label'>家乡</Text>
                <Input
                  className='essential-data__input'
                  placeholder='如：广州 / 香港'
                  value={hometownRegionCity}
                  onInput={(e) => setHometownRegionCity(e.detail.value)}
                  maxlength={30}
                />
              </View>
            </Card>
          )}

          {/* Zero-scroll policy (2026-09-11): the intent step fits one
              viewport by design — no trailing spacer there. */}
          {currentStep !== 1 && <ResponsiveSpacer heightRpx={48} collapseBelow={700} />}
        </View>
      </ScrollView>

      {/* Fixed bottom CTA tray */}
      <View className='essential-data__tray'>
        {error ? <XiaoyueInlineError className='essential-data__error' message={error} /> : null}
        {user?.features?.onboardingForceSkip && (
          <Button
            variant='secondary'
            className='essential-data__skip-btn'
            onClick={handleForceSkip}
            disabled={isSubmitting}
          >
            跳过
          </Button>
        )}
        {isEditingFromReview ? (
          <Button
            variant='brand'
            className='essential-data__submit'
            onClick={handleSubmit}
            disabled={!isStepValid || isSubmitting || isCelebrating}
            loading={isSubmitting && !isCelebrating}
          >
            {isCelebrating ? '已保存' : isSubmitting ? '保存中…' : '保存修改'}
          </Button>
        ) : currentStep < TOTAL_STEPS - 1 ? (
          <Button
            variant='brand'
            className='essential-data__submit'
            onClick={handleNext}
            disabled={!isStepValid}
          >
            下一步 · {STEP_PREVIEW_LABELS[stepConfig.id]}
          </Button>
        ) : (
          <Button
            variant='brand'
            className='essential-data__submit'
            onClick={handleSubmit}
            disabled={!isStepValid || isSubmitting || isCelebrating}
            loading={isSubmitting && !isCelebrating}
          >
            {isCelebrating ? '已保存' : isSubmitting ? '提交中…' : '继续完善兴趣'}
          </Button>
        )}
      </View>

      <ProfessionChatOverlay
        visible={showProfessionOverlay}
        isClosing={isProfessionOverlayClosing}
        initialValue={professionText}
        smartProfession={user?.features?.smartProfession ?? false}
        userArchetype={userArchetype}
        userCity={user?.currentCity ?? undefined}
        onSubmit={handleProfessionSubmit}
        onSkip={handleProfessionSkip}
        onDecline={handleProfessionDecline}
      />
    </View>
  )
}
