import { View, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildStructuredInterestsPayload,
  submitInterests,
  INTEREST_CATEGORY_EMOJIS,
  type InterestSelectionDraft,
  type InterestSelectionLevel,
} from '@shared/api'
import {
  INTEREST_TAXONOMY,
  INTEREST_LEVEL_LABELS,
  MACRO_CATEGORY_LABELS,
  type InterestDefinition,
  type MacroCategory,
} from '@shared/interests'
import { getErrorForSurface } from '@shared/copy/errorBaselines'
import { getOnboardingVoiceLine, type OnboardingVoiceStepId } from '@shared/copy/onboardingVoice'
import { getContrastSafeArchetypeColor } from '@shared/archetypeColors'
import { ARCHETYPE_BY_ID, type ArchetypeId } from '@shared/personality/archetypeNames'
import { CATEGORY_COLORS } from '@shared/ui/categoryColors'
import { DEFAULT_MASCOT_DISPLAY_NAME } from '@shared/mascotConfig'
import type { IconTier } from '@shared/iconSystem'
import { useAuthGuard } from '../../../hooks/useAuthGuard'
import { useAuth, useInvalidateAuth } from '../../../hooks/useAuth'
import { apiRequest, getUserState } from '../../../lib/api/api'
import { useOnboardingAnalytics } from '../../../hooks/onboarding/useOnboardingAnalytics'
import { useStepAbandonGuard } from '../../../hooks/onboarding/useStepAbandonGuard'
import { useOnboardingCheckpoint } from '../../../hooks/onboarding/useOnboardingCheckpoint'
import { navigateToMiniProgramNextStep } from '../../../lib/onboarding/onboardingNavigation'
import { ONBOARDING_MASCOT_SIZE } from '../../../lib/onboarding/onboardingRoutes'
import { useResetOnShow } from '../../../hooks/useResetOnShow'
import { useMiniRevealMotion } from '../../../hooks/useMiniRevealMotion'
import { looksLikeOfflineError } from '../../../lib/utils/offlineDetection'
import { prefetchInterestIllustrations } from '../../../lib/utils/onboardingPrefetch'
import { logError, logInfo, logWarn } from '../../../lib/utils/logger'
import { haptics } from '../../../lib/utils/haptics'
import Button from '../../../components/ui/Button'
import Card from '../../../components/ui/Card'
import JoyJoinIcon from '../../../components/ui/JoyJoinIcon'
import OnboardingLoadingShell, { SHELL_EXIT_HOLD_MS } from '../../../components/loading/OnboardingLoadingShell'
import XiaoyueChatBubble from '../../../components/mascot/XiaoyueChatBubble'
import XiaoyueInlineError from '../../../components/mascot/XiaoyueInlineError'
import BoxJourneySpine from '../../../components/onboarding/BoxJourneySpine'
import { getXiaoyueAsset } from '../personality-test/visuals'
import './index.scss'

const MIN_INTERESTS = 3
// No maximum selection count (product decision 2026-08-03): users may select
// as many interests as they like. The server likewise enforces only the min.

// Local-only draft: interest tapping is the longest onboarding interaction (up
// to 144 taps), so a dropped page or a failed submit must not erase it. This is
// preference data, not the server checkpoint; it never leaves the device.
const EXTENDED_DATA_DRAFT_KEY = 'joyjoin_extended_data_draft'
const EXTENDED_DATA_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000
type ExtendedDataDraft = {
  levelsById: Record<string, InterestSelectionLevel>
  timestamp: number
}

// Footer thermometer fill — $color-primary as a resolved hex (WeChat resolves
// inline var() unreliably). The bar is unlock progress (3 neutral ticks), NOT
// heat: `selectedCount >= level` fills it at 3 plain taps, so heat colours
// here would claim L3 warmth the user never expressed.
const THERMOMETER_FILL_COLOR = '#8B5CF6'

// Per-tap coachmark copy keyed by the level the tap just reached.
// Copy budget: ≤10 chars so the anchored bubble stays clear of card edges.
const TAP_HINT_COPY: Record<InterestSelectionLevel, string> = {
  1: '再点一次升为喜欢',
  2: '再点一次设为热衷',
  3: '再点取消热衷',
}
const TAP_HINT_DURATION_MS = 1800

// Milestone toast art — proprietary Lovart achievement badges, resolved
// through the shared emoji-to-icon registry. The `emoji` values are registry
// keys (never rendered as copy); `tier: 'achievement'` is required because
// several of these glyphs also exist in the reveal set, and the ambiguous
// lookup would otherwise pick whatever tier wins by insertion order.
type Milestone = 'unlocked' | 'first-priority' | 'all-categories'
const MILESTONE_ART: Record<Milestone, { emoji: string; tier: IconTier }> = {
  unlocked: { emoji: '🔍', tier: 'achievement' },
  'first-priority': { emoji: '🎯', tier: 'achievement' },
  'all-categories': { emoji: '✨', tier: 'achievement' },
}

const CATEGORY_ORDER: MacroCategory[] = ['food', 'play', 'sports', 'culture', 'life', 'growth']

// R3-9 人格在场: each taxonomy category gets its own archetype-voiced hint
// line in the voice matrix (Tier A per archetype, Tier B fallback).
const CATEGORY_VOICE_STEP_IDS: Record<MacroCategory, OnboardingVoiceStepId> = {
  food: 'extended-category-food',
  play: 'extended-category-play',
  sports: 'extended-category-sports',
  culture: 'extended-category-culture',
  life: 'extended-category-life',
  growth: 'extended-category-growth',
}

// WeChat resolves inline var() unreliably, so inline styles carry the resolved
// hex values. Must stay in sync with --jj-heat-l1..l3 in index.scss and
// $heat-l1..l3 in components/profile/InterestChipCloud.scss.
const HEAT_COLORS = {
  1: '#A78BFA',
  2: '#8B5CF6',
  3: '#F97316',
} as const

// Legend-dot numeral colors: white fails contrast on the light L1 fill, so L1
// uses a deep violet; L2/L3 stay white on their saturated fills.
const HEAT_NUM_COLORS = {
  1: '#6D28D9',
  2: '#FFFFFF',
  3: '#FFFFFF',
} as const

// Every description has to hold one line beside the 72rpx emblem. A second
// line is not a wrap, it is a different card: the header grows from 46px to
// 64px and the six categories stop sharing a rhythm (measured 2026-12-01).
const CATEGORY_META: Record<MacroCategory, { dotColor: string; description: string }> = {
  food: { dotColor: CATEGORY_COLORS.food, description: '火锅、日料、咖啡、小酌——边吃边聊。' },
  play: { dotColor: CATEGORY_COLORS.play, description: '剧本杀、KTV、小酒馆——越闹越自在。' },
  sports: { dotColor: CATEGORY_COLORS.sports, description: '徒步、健身、露营——用身体认识朋友。' },
  culture: { dotColor: CATEGORY_COLORS.culture, description: '看展、电影、演唱会——好内容一起看。' },
  life: { dotColor: CATEGORY_COLORS.life, description: '摄影、穿搭、CityWalk——把日常过好看。' },
  growth: { dotColor: CATEGORY_COLORS.growth, description: '阅读、科技、搞事业——聊得来也学得动。' },
}

const INTEREST_LEVEL_META: Array<{
  level: InterestSelectionLevel
  label: string
  shortLabel: string
  legendLabel: string
  description: string
  color: string
  bgColor: string
  borderColor: string
}> = [
  { level: 1, label: INTEREST_LEVEL_LABELS[1], shortLabel: INTEREST_LEVEL_LABELS[1], legendLabel: `点1次 · ${INTEREST_LEVEL_LABELS[1]}`, description: '加入你的兴趣画像', color: HEAT_COLORS[1], bgColor: 'rgba(167,139,250,0.12)', borderColor: 'rgba(167,139,250,0.28)' },
  { level: 2, label: INTEREST_LEVEL_LABELS[2], shortLabel: INTEREST_LEVEL_LABELS[2], legendLabel: `点2次 · ${INTEREST_LEVEL_LABELS[2]}`, description: '更容易聊到停不下来', color: HEAT_COLORS[2], bgColor: 'rgba(139,92,246,0.14)', borderColor: 'rgba(139,92,246,0.35)' },
  { level: 3, label: INTEREST_LEVEL_LABELS[3], shortLabel: INTEREST_LEVEL_LABELS[3], legendLabel: `点3次 · ${INTEREST_LEVEL_LABELS[3]}`, description: '优先排同好，预览重点展示', color: HEAT_COLORS[3], bgColor: 'rgba(249,115,22,0.16)', borderColor: 'rgba(249,115,22,0.42)' },
]

const activeInterests = INTEREST_TAXONOMY.filter((item) => item.active)
const groupedInterests = activeInterests.reduce<Record<MacroCategory, InterestDefinition[]>>(
  (acc, item) => {
    const category = item.macroCategory as MacroCategory
    if (!acc[category]) {
      acc[category] = []
    }
    acc[category].push(item)
    return acc
  },
  {} as Record<MacroCategory, InterestDefinition[]>,
)

// O(1) topicId → macroCategory lookup. Built once at module scope so the
// per-tap milestone/count paths never rescan INTEREST_TAXONOMY.
const TOPIC_CATEGORY_MAP = new Map<string, MacroCategory>(
  activeInterests.map((item) => [item.id, item.macroCategory as MacroCategory]),
)

// One pass over a levels record → per-category selection counts. Used by the
// render-path count memo and by the tap handler's milestone arbitration
// (coverage size = number of keys), so the two can never drift.
function countSelectionsByCategory(
  levels: Record<string, InterestSelectionLevel>,
): Partial<Record<MacroCategory, number>> {
  const counts: Partial<Record<MacroCategory, number>> = {}
  for (const topicId of Object.keys(levels)) {
    const category = TOPIC_CATEGORY_MAP.get(topicId)
    if (category) {
      counts[category] = (counts[category] ?? 0) + 1
    }
  }
  return counts
}

// First-visit gesture demo target: the first card of the first category. A
// CSS-only "ghost tap" loop plays on this card until the user's first real
// tap, demonstrating the multi-tap heat gesture before any interaction.
const DEMO_TOPIC_ID = groupedInterests[CATEGORY_ORDER[0]]?.[0]?.id ?? null

function getInterestLevelMeta(level: InterestSelectionLevel | undefined) {
  return INTEREST_LEVEL_META.find((item) => item.level === level)
}

function InterestTierIndicator({ level }: { level: InterestSelectionLevel }) {
  return (
    <View className='extended-data__tier-indicator' aria-label={`热度 ${level} 档`}>
      {INTEREST_LEVEL_META.map((meta) => {
        const filled = level >= meta.level
        return (
          <View
            key={meta.level}
            className={[
              'extended-data__tier-indicator-segment',
              filled ? 'extended-data__tier-indicator-segment--filled' : '',
              `extended-data__tier-indicator-segment--level-${meta.level}`,
            ].join(' ')}
            style={filled ? { backgroundColor: meta.color } : undefined}
          />
        )
      })}
    </View>
  )
}

// Pop class per reached heat level (static literals — the class-coverage
// guard can't resolve `popping-l${level}` template fragments).
const POPPING_CLASS: Record<InterestSelectionLevel, string> = {
  1: 'extended-data__interest-card--popping-l1',
  2: 'extended-data__interest-card--popping-l2',
  3: 'extended-data__interest-card--popping-l3',
}

interface InterestCardHint {
  level: InterestSelectionLevel
  message: string
}

interface InterestCardProps {
  item: InterestDefinition
  level: InterestSelectionLevel | undefined
  isPopping: boolean
  hint: InterestCardHint | null
  showDemo: boolean
  demoExiting: boolean
  isFirstRow: boolean
  showMetaHint: boolean
  onToggle: (topicId: string) => void
}

// Memoized so a tap re-renders only the affected card instead of all 48 —
// the page flips popping/hint/milestone state on nearly every tap, and
// without this boundary each of those flips remapped the entire grid.
const InterestCard = memo(function InterestCard({
  item,
  level,
  isPopping,
  hint,
  showDemo,
  demoExiting,
  isFirstRow,
  showMetaHint,
  onToggle,
}: InterestCardProps) {
  const levelMeta = getInterestLevelMeta(level)
  return (
    <View
      className={[
        'extended-data__interest-card',
        level ? `extended-data__interest-card--level-${level}` : '',
        // Pop only fires on heat gain (deselect skips it), so a popping card
        // always carries its reached level — scale escalates L1→L3.
        isPopping && level ? POPPING_CLASS[level] : '',
        hint ? 'extended-data__interest-card--hint' : '',
        // Kept while the demo overlay exits: its z-index:3 rule (SCSS) holds
        // the label above the fading overlay. The pop beats the demo dip via
        // stylesheet order — popping rules are declared AFTER --demo.
        showDemo ? 'extended-data__interest-card--demo' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role='button'
      aria-pressed={!!level}
      aria-label={level ? `${item.label}，${levelMeta?.label}` : `${item.label}，未选择`}
      onClick={() => onToggle(item.id)}
      hoverClass='extended-data__interest-card--pressed'
      hoverStayTime={100}
    >
      {hint ? (
        <View
          className={[
            'extended-data__coachmark',
            isFirstRow ? 'extended-data__coachmark--below' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-live='polite'
          role='status'
        >
          <View className='extended-data__coachmark-tap' aria-hidden='true'>
            <View className='extended-data__coachmark-tap-pulse' />
          </View>
          <View
            className={`extended-data__coachmark-dot extended-data__coachmark-dot--level-${hint.level}`}
            aria-hidden='true'
          />
          <Text className='extended-data__coachmark-text'>{hint.message}</Text>
          <View className='extended-data__coachmark-arrow' aria-hidden='true' />
        </View>
      ) : null}
      {showDemo ? (
        <View
          className={[
            'extended-data__tap-demo',
            demoExiting ? 'extended-data__tap-demo--exiting' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden='true'
        >
          <View className='extended-data__tap-demo-tint extended-data__tap-demo-tint--l1' />
          <View className='extended-data__tap-demo-tint extended-data__tap-demo-tint--l2' />
          <View className='extended-data__tap-demo-ring' />
          <View className='extended-data__tap-demo-ring extended-data__tap-demo-ring--2' />
        </View>
      ) : null}
      <View className='extended-data__interest-card-top'>
        <Text className='extended-data__interest-label'>{item.label}</Text>
        {level ? <InterestTierIndicator level={level} /> : null}
      </View>
      <Text className='extended-data__interest-meta'>
        {levelMeta?.shortLabel || (showMetaHint ? '点1次加入，连点升温' : '')}
      </Text>
    </View>
  )
})

export default function ExtendedDataPage() {
  const { shouldReduceMotion } = useMiniRevealMotion()
  const [levelsById, setLevelsById] = useState<Record<string, InterestSelectionLevel>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPageExiting, setIsPageExiting] = useState(false)
  const [error, setError] = useState('')
  // Loading-shell continuity bridge (see essential-data for the twin).
  const [shellFading, setShellFading] = useState(false)
  const [shellDismissed, setShellDismissed] = useState(false)
  const shellRenderedRef = useRef(false)
  const draftReadyRef = useRef(false)

  useResetOnShow(setIsPageExiting, setIsSubmitting, setShellFading)

  // Restore a local draft before the user starts tapping. The guard keeps a
  // fast first tap from being overwritten by a slower storage read.
  useEffect(() => {
    let cancelled = false
    const restoreDraft = async () => {
      try {
        const result = await Taro.getStorage({ key: EXTENDED_DATA_DRAFT_KEY })
        if (cancelled || !result.data) return
        const draft = result.data as ExtendedDataDraft
        if (!draft.levelsById || typeof draft.levelsById !== 'object') return
        if (typeof draft.timestamp === 'number' && Date.now() - draft.timestamp > EXTENDED_DATA_DRAFT_TTL_MS) {
          void Taro.removeStorage({ key: EXTENDED_DATA_DRAFT_KEY }).catch(() => {})
          return
        }
        const validIds = new Set(INTEREST_TAXONOMY.map((item) => item.id))
        const restored: Record<string, InterestSelectionLevel> = {}
        for (const [topicId, level] of Object.entries(draft.levelsById)) {
          if (!validIds.has(topicId)) continue
          const numericLevel = Number(level)
          if (numericLevel === 1 || numericLevel === 2 || numericLevel === 3) {
            restored[topicId] = numericLevel as InterestSelectionLevel
          }
        }
        if (Object.keys(restored).length === 0) return
        setLevelsById((current) => (Object.keys(current).length > 0 ? current : restored))
        logInfo('[ExtendedData] Restored local interest draft', { count: Object.keys(restored).length })
      } catch {
        // A missing or unreadable draft is the normal first-visit path.
      } finally {
        if (!cancelled) draftReadyRef.current = true
      }
    }
    void restoreDraft()
    return () => {
      cancelled = true
    }
  }, [])

  // Debounced write: save after the tap burst settles, never during submit.
  useEffect(() => {
    if (!draftReadyRef.current || isSubmitting || isPageExiting) return
    const timer = setTimeout(() => {
      if (Object.keys(levelsById).length === 0) {
        void Taro.removeStorage({ key: EXTENDED_DATA_DRAFT_KEY }).catch(() => {})
        return
      }
      void Taro.setStorage({
        key: EXTENDED_DATA_DRAFT_KEY,
        data: { levelsById, timestamp: Date.now() } as ExtendedDataDraft,
      }).catch(() => {})
    }, 400)
    return () => clearTimeout(timer)
  }, [levelsById, isSubmitting, isPageExiting])

  const [tapHint, setTapHint] = useState<{ topicId: string; level: InterestSelectionLevel; message: string } | null>(null)
  // Set on the first real tap anywhere — permanently ends the ghost-tap demo
  // for this session (the user has started interacting, demo has done its job).
  const [tapDemoDismissed, setTapDemoDismissed] = useState(false)
  // First-tap grace window: the demo overlay fades out over ~200ms instead of
  // hard-cutting, so a mid-loop fake L2 tint never snaps to real L1.
  const [tapDemoFading, setTapDemoFading] = useState(false)
  const demoFadeTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  // Ref mirror of the demo flags so toggleInterestLevel's identity doesn't
  // change on the first tap (a new callback would re-render all 48 cards on
  // exactly the interaction the demo fade is trying to smooth).
  const demoStateRef = useRef({ dismissed: false, fading: false })
  useEffect(() => {
    demoStateRef.current = { dismissed: tapDemoDismissed, fading: tapDemoFading }
  }, [tapDemoDismissed, tapDemoFading])
  const [poppingCardId, setPoppingCardId] = useState<string | null>(null)
  const [milestone, setMilestone] = useState<Milestone | null>(null)
  const poppingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const milestoneTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const tapHintTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  // L2/L3 hints show once per session (keyed `l2`/`l3`); the L1 discovery hint
  // may repeat on up to 3 distinct cards (keyed `l1:<topicId>`).
  const seenTapHintsRef = useRef<Set<string>>(new Set())
  const l1HintCountRef = useRef(0)
  // Once any card reaches L2, the user has demonstrated the heat gesture —
  // permanently suppress the L1 "tap again" hint for this session.
  const hasReachedLevel2Ref = useRef(false)
  const { isLoading } = useAuthGuard({
    suspendOnboardingRedirect: isSubmitting || isPageExiting,
  })

  // Loading-shell continuity bridge: hold the shell for a short exit fade
  // once auth resolves. Reduced motion swaps instantly; a shell that never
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
  const { user } = useAuth()
  const userArchetype = (user?.archetype as ArchetypeId | undefined) ?? (user?.primaryArchetype as ArchetypeId | undefined)
  const archetypeName = userArchetype ? ARCHETYPE_BY_ID[userArchetype]?.nameCn : undefined
  const archetypeAccent = userArchetype ? getContrastSafeArchetypeColor(userArchetype) : undefined

  // Idle-prefetch the first interest illustration of each category after the
  // first contentful render — deferred so it never competes with first paint.
  useEffect(() => {
    if (isLoading) return
    const t = setTimeout(() => {
      void prefetchInterestIllustrations()
    }, 1000)
    return () => clearTimeout(t)
  }, [isLoading])
  // Pre-warm the coach bubble's pointing sprite so it decodes before the
  // bubble animates in (replaces the old 0×0 hidden <Image> preload hack).
  useEffect(() => {
    Taro.getImageInfo({ src: getXiaoyueAsset('pointing') }).catch(() => {
      logWarn('[ExtendedData] Pointing sprite pre-warm failed', { src: getXiaoyueAsset('pointing') })
    })
  }, [])
  const invalidateAuth = useInvalidateAuth()
  const analytics = useOnboardingAnalytics('extended-data', { enabled: !isLoading })
  const { saveCheckpoint } = useOnboardingCheckpoint()

  // R1-3 funnel: single-screen enter/abandon discipline. step_enter pairs with
  // the essential-data sub-step events so funnel queries stay uniform.
  useEffect(() => {
    if (isLoading) return
    analytics.stepEnter({ stepId: 'interests', stepIndex: 0 })
  }, [analytics, isLoading])

  const { markCompleted: markInterestsCompleted } = useStepAbandonGuard(() => {
    if (isLoading) return
    analytics.stepAbandoned('exit', {
      stepId: 'interests',
      stepIndex: 0,
      selectedCount: Object.keys(levelsById).length,
    })
  })

  useEffect(() => {
    return () => {
      if (poppingTimeoutRef.current) {
        clearTimeout(poppingTimeoutRef.current)
      }
      if (milestoneTimeoutRef.current) {
        clearTimeout(milestoneTimeoutRef.current)
      }
      if (tapHintTimeoutRef.current) {
        clearTimeout(tapHintTimeoutRef.current)
      }
      if (demoFadeTimeoutRef.current) {
        clearTimeout(demoFadeTimeoutRef.current)
      }
    }
  }, [])

  const selectionDrafts = useMemo<InterestSelectionDraft[]>(
    () =>
      Object.entries(levelsById).map(([topicId, level]) => ({
        topicId,
        level,
      })),
    [levelsById],
  )

  const selectionPreview = useMemo(
    () => buildStructuredInterestsPayload(selectionDrafts),
    [selectionDrafts],
  )

  const selectedCount = selectionPreview.totalSelections
  const topPriorityCount = selectionPreview.topPriorities?.length ?? 0

  const prevSelectedCountRef = useRef(selectedCount)
  const prevTopPriorityCountRef = useRef(topPriorityCount)
  const prevCategoryCoverageRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    const prev = prevSelectedCountRef.current
    prevSelectedCountRef.current = selectedCount
    const prevPriority = prevTopPriorityCountRef.current
    prevTopPriorityCountRef.current = topPriorityCount

    const selectedCategories = new Set(
      selectionPreview.selections.map((s) => TOPIC_CATEGORY_MAP.get(s.topicId)).filter(Boolean),
    )
    const prevCategories = prevCategoryCoverageRef.current
    prevCategoryCoverageRef.current = selectedCategories as Set<string>

    let newMilestone: typeof milestone = null
    if (prev < MIN_INTERESTS && selectedCount >= MIN_INTERESTS) {
      haptics('success')
      newMilestone = 'unlocked'
    } else if (prevPriority === 0 && topPriorityCount > 0) {
      haptics('success')
      newMilestone = 'first-priority'
    } else if (selectedCategories.size === CATEGORY_ORDER.length && selectedCategories.size > prevCategories.size) {
      haptics('success')
      newMilestone = 'all-categories'
    }

    if (newMilestone) {
      if (milestoneTimeoutRef.current) clearTimeout(milestoneTimeoutRef.current)
      setMilestone(newMilestone)
      milestoneTimeoutRef.current = setTimeout(() => {
        milestoneTimeoutRef.current = null
        setMilestone((current) => (current === newMilestone ? null : current))
      }, 2200)
    }
  }, [selectedCount, topPriorityCount, selectionPreview.selections])

  const canSubmit = selectedCount >= MIN_INTERESTS

  const coachCopy = useMemo(() => {
    if (selectedCount === 0) {
      // Bet 1 人格在场: Xiaoyue narrates as the user's archetype (Tier A
      // voice matrix); Tier B step line is the unknown-archetype fallback.
      return getOnboardingVoiceLine('extended-interests', userArchetype)
    }

    if (!canSubmit) {
      return archetypeName
        ? `已经有 ${selectedCount} 个同好信号了。再选 ${MIN_INTERESTS - selectedCount} 个，${archetypeName}的画像就能生成。`
        : `已经有 ${selectedCount} 个同好信号了。再选 ${MIN_INTERESTS - selectedCount} 个，画像就能生成。`
    }

    if (topPriorityCount > 0) {
      return '标为热衷的话题会优先帮你找到同好。继续升温，或者直接生成入场卡预览。'
    }

    return '画像已解锁！把最期待的兴趣升到热衷，帮你排得更对味。'
  }, [archetypeName, canSubmit, selectedCount, topPriorityCount, userArchetype])

  const ctaLabel = useMemo(() => {
    if (isSubmitting) {
      return '提交中…'
    }
    if (canSubmit) {
      return '生成我的入场卡预览'
    }
    return `还需 ${Math.max(MIN_INTERESTS - selectedCount, 0)} 项热度`
  }, [canSubmit, isSubmitting, selectedCount])

  const pageClassName = ['extended-data', isPageExiting ? 'extended-data--exiting' : '']
    .filter(Boolean)
    .join(' ')

  // Ref mirror of levelsById so toggleInterestLevel keeps a stable identity
  // across taps — a changing callback would defeat InterestCard's memo and
  // re-render the whole 48-card grid on every tap.
  const levelsRef = useRef(levelsById)
  useEffect(() => {
    levelsRef.current = levelsById
  }, [levelsById])

  // Per-category selected counts in one pass (was 6 × items.filter per render).
  const selectedCountByCategory = useMemo(
    () => countSelectionsByCategory(levelsById),
    [levelsById],
  )

  const toggleInterestLevel = useCallback(
    (topicId: string) => {
      // First real tap: fade the ghost-tap demo out over ~200ms rather than
      // unmounting it mid-loop (a fake L2 tint snapping to real L1 read as a
      // visible glitch on the first interaction of every new user).
      if (!demoStateRef.current.dismissed && !demoStateRef.current.fading) {
        demoStateRef.current.fading = true
        setTapDemoFading(true)
        demoFadeTimeoutRef.current = setTimeout(() => {
          demoFadeTimeoutRef.current = null
          demoStateRef.current.dismissed = true
          setTapDemoDismissed(true)
        }, 200)
      }
      const prevLevels = levelsRef.current
      const currentLevel = prevLevels[topicId]

      const nextLevels = { ...prevLevels }

      if (!currentLevel) {
        nextLevels[topicId] = 1
      } else if (currentLevel === 1) {
        nextLevels[topicId] = 2
      } else if (currentLevel === 2) {
        nextLevels[topicId] = 3
      } else {
        delete nextLevels[topicId]
      }

      levelsRef.current = nextLevels
      setLevelsById(nextLevels)

      const reachedLevel = nextLevels[topicId]

      // Milestone arbitration — mirrors the milestone effect's transitions,
      // computed synchronously so the tap haptic can stand down when the
      // milestone's success haptic is about to fire (was: light+success
      // double-fire on the unlocking tap).
      const prevCount = Object.keys(prevLevels).length
      const nextCount = Object.keys(nextLevels).length
      let milestoneFiresOnThisTap =
        (prevCount < MIN_INTERESTS && nextCount >= MIN_INTERESTS) ||
        (reachedLevel === 3 && topPriorityCount === 0)
      if (!milestoneFiresOnThisTap) {
        milestoneFiresOnThisTap =
          Object.keys(countSelectionsByCategory(nextLevels)).length === CATEGORY_ORDER.length &&
          Object.keys(countSelectionsByCategory(prevLevels)).length < CATEGORY_ORDER.length
      }

      // Gesture grammar: heating up escalates the haptic (L1/L2 light → L3
      // medium); cooling down (deselect) is silent; milestone taps defer to
      // the milestone effect's success haptic.
      if (!milestoneFiresOnThisTap) {
        if (reachedLevel === 3) {
          haptics('medium')
        } else if (reachedLevel != null) {
          haptics('light')
        }
      }

      // Pop only on heat gain — deselect fades via the level-class tint
      // transition alone, so "cooling down" feels distinct from "heating up".
      // 250ms matches the 0.25s pop keyframes (was 200ms, which clipped the
      // animation at ~80%).
      if (reachedLevel != null) {
        setPoppingCardId(topicId)
        if (poppingTimeoutRef.current) {
          clearTimeout(poppingTimeoutRef.current)
        }
        poppingTimeoutRef.current = setTimeout(() => {
          poppingTimeoutRef.current = null
          setPoppingCardId((current) => (current === topicId ? null : current))
        }, 250)
      }

      if (reachedLevel === 2 || reachedLevel === 3) {
        hasReachedLevel2Ref.current = true
      }

      // Anchored per-tap guidance. L2/L3 hints show once per session; the L1
      // discovery hint may repeat on up to 3 distinct cards until the user
      // reaches L2 anywhere. The L3 hint is suppressed when this tap also
      // fires a milestone toast (contradictory messages).
      if (tapHintTimeoutRef.current) {
        clearTimeout(tapHintTimeoutRef.current)
        tapHintTimeoutRef.current = null
      }
      let hintKey: string | null = null
      if (reachedLevel === 1 && !hasReachedLevel2Ref.current && l1HintCountRef.current < 3) {
        hintKey = `l1:${topicId}`
      } else if ((reachedLevel === 2 || reachedLevel === 3) && !milestoneFiresOnThisTap) {
        hintKey = `l${reachedLevel}`
      }
      if (hintKey != null && reachedLevel != null && !seenTapHintsRef.current.has(hintKey)) {
        seenTapHintsRef.current.add(hintKey)
        if (reachedLevel === 1) {
          l1HintCountRef.current += 1
        }
        setTapHint({ topicId, level: reachedLevel, message: TAP_HINT_COPY[reachedLevel] })
        tapHintTimeoutRef.current = setTimeout(() => {
          tapHintTimeoutRef.current = null
          setTapHint(null)
        }, TAP_HINT_DURATION_MS)
      } else {
        setTapHint(null)
      }
    },
    [topPriorityCount],
  )

  const handleSubmit = useCallback(async () => {
    if (!canSubmit || isSubmitting) {
      if (!canSubmit) {
        analytics.validationFailed('interests', 'min-selection-not-reached')
      }
      return
    }

    try {
      const network = await Taro.getNetworkType()
      if (network.networkType === 'none') {
        // PR-8: inline 悦仔 error row above the CTA, not a bare toast.
        setError(getErrorForSurface('offline-preflight', 'inline-error'))
        analytics.errorOccurred('submit_offline', 'network unavailable')
        return
      }
    } catch {
      // Best-effort: continue if network detection fails
    }

    setIsSubmitting(true)
    setError('')

    try {
      logInfo('[ExtendedData] Submitting interests', {
        selectedCount,
        topPriorityCount,
        totalHeat: selectionPreview.totalHeat,
      })

      const submitResponse = await submitInterests(apiRequest, { interests: selectionDrafts })

      // The draft's job is done once the server accepts the selection.
      void Taro.removeStorage({ key: EXTENDED_DATA_DRAFT_KEY }).catch(() => {})

      // Checkpoint is fire-and-forget; the nextStep below is not.
      void saveCheckpoint('extended-data')

      // The submit response is the authoritative source. Only an old-server
      // response (no nextStep field) falls back to a *refreshed* auth read:
      // awaiting the invalidation first is what stops a cached pre-submit
      // step (or an empty one) from being mistaken for "onboarding complete".
      let nextStep = submitResponse.nextStep
      if (!nextStep) {
        await invalidateAuth()
        nextStep = (await getUserState()).nextStep
      } else {
        // Keeps the Infinity-stale auth cache warm for the next screen.
        void invalidateAuth()
      }

      if (!nextStep) {
        // Fail closed (2026-12-02): a missing step is NOT completion. This is
        // the path that silently skipped 入场卡 — the navigation helper used to
        // treat anything unknown as "discover". Keep the draft and let the user
        // retry instead of moving them forward on a guess.
        setIsPageExiting(false)
        const message = getErrorForSurface('submit-failed', 'inline-error')
        setError(message)
        analytics.errorOccurred('submit_missing_next_step', message)
        logError('[ExtendedData] submit response carried no nextStep', { selectedCount })
        return
      }

      analytics.stepCompleted({
        selectedInterestCount: selectedCount,
        topPriorityCount,
        totalHeat: selectionPreview.totalHeat,
        nextStep,
      })
      // Submit succeeded — the onward navigation must not count as abandonment.
      markInterestsCompleted()

      // NOTE: prefers-reduced-motion is respected by the CSS animations in this screen.
      // The route transition below is handled by onboardingNavigation and is not user-motion.
      await navigateToMiniProgramNextStep(nextStep, {
        mode: 'replace',
        transition: { beforeNavigate: () => setIsPageExiting(true) },
      })
    } catch (err) {
      setIsPageExiting(false)
      // Offline branch: inline banner with unified copy. The local draft is
      // retained on failure, but the copy still promises only a retry — never
      // a server-side hold.
      // Inline banner only — no toast duplicating the same failure message.
      if (looksLikeOfflineError(err)) {
        const offlineMessage = getErrorForSurface('offline-preflight', 'inline-error')
        setError(offlineMessage)
        analytics.errorOccurred('submit_offline', offlineMessage)
        logError('[ExtendedData] Submit failed offline', { message: offlineMessage })
        return
      }
      const message = err instanceof Error ? err.message : getErrorForSurface('submit-failed', 'inline-error')
      setError(message)
      analytics.errorOccurred('submit_failed', message)
      logError('[ExtendedData] Submit failed', { message })
    } finally {
      setIsSubmitting(false)
    }
  }, [
    analytics,
    canSubmit,
    invalidateAuth,
    isSubmitting,
    markInterestsCompleted,
    saveCheckpoint,
    selectedCount,
    selectionDrafts,
    selectionPreview.totalHeat,
    topPriorityCount,
  ])

  if (isLoading || (shellRenderedRef.current && !shellDismissed)) {
    return (
      <OnboardingLoadingShell
        stepLabel='装盒中'
        title={`${DEFAULT_MASCOT_DISPLAY_NAME}在点亮你的兴趣热度`}
        subtitle='把这一步准备好后，资料预览就会更有你的味道。'
        continuity
        exiting={shellFading}
      />
    )
  }

  const milestoneArt = milestone ? MILESTONE_ART[milestone] : null

  return (
    <View className={pageClassName}>
      <View className='extended-data__header extended-data__stage extended-data__stage--1'>
        {/* 装盒进度 spine (Bet 3) replaces the old "Onboarding 3 / 4"
            eyebrow pill in place. */}
        <BoxJourneySpine
          step={2}
          accentColor={archetypeAccent}
          className='extended-data__spine'
        />
        <Text className='extended-data__title'>把兴趣热度标出来</Text>
        <Text className='extended-data__subtitle'>
          点一次感兴趣 · 点两次喜欢 · 点三次热衷
        </Text>
      </View>

      <View className='extended-data__coach extended-data__stage extended-data__stage--2'>
        <XiaoyueChatBubble
          content={coachCopy}
          pose='pointing'
          horizontal
          showGlow
          tail
          avatarSize={ONBOARDING_MASCOT_SIZE}
        />
      </View>


      <ScrollView className='extended-data__scroll' scrollY enhanced showScrollbar={false}>
        <View className='extended-data__content'>
          {(Object.entries(groupedInterests) as [MacroCategory, InterestDefinition[]][])
            .sort((left, right) => CATEGORY_ORDER.indexOf(left[0]) - CATEGORY_ORDER.indexOf(right[0]))
            .map(([category, items]) => {
              const selectedInCategory = selectedCountByCategory[category] ?? 0

              return (
                <Card key={category} className='extended-data__category'>
                  <View className='extended-data__category-header'>
                    <JoyJoinIcon
                      emoji={INTEREST_CATEGORY_EMOJIS[category]}
                      tier='category'
                      size={72}
                      lazyLoad={false}
                      className={[
                        'extended-data__category-icon',
                        selectedInCategory > 0 ? 'extended-data__category-icon--active' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    />
                    <View className='extended-data__category-title-group'>
                      {/* The count sits on the title line, not the header line:
                          in the header it stole ~60px from the description and
                          pushed every selected category to a second line. */}
                      <View className='extended-data__category-title-row'>
                        <Text className='extended-data__category-title'>
                          {MACRO_CATEGORY_LABELS[category]}
                        </Text>
                        {selectedInCategory > 0 ? (
                          <Text className='extended-data__category-count'>
                            {selectedInCategory} 已选
                          </Text>
                        ) : null}
                      </View>
                      <Text className='extended-data__category-description'>
                        {CATEGORY_META[category]?.description}
                      </Text>
                    </View>
                  </View>

                  <View className='extended-data__interest-grid'>
                    {items.map((item, itemIndex) => {
                      // Grid is 2-column: first-row cards render the bubble
                      // below so it is not clipped by the category header.
                      // Ghost-tap demo plays only on the first card, only
                      // while nothing is selected (covers checkpoint restores
                      // that pre-populate selections) — and stays mounted for
                      // its 200ms exit fade after the first real tap.
                      // Meta instructional copy shows only on the first 4
                      // cards of the grid; repeating it on all 48 was noise.
                      return (
                        <InterestCard
                          key={item.id}
                          item={item}
                          level={levelsById[item.id]}
                          isPopping={poppingCardId === item.id}
                          hint={tapHint?.topicId === item.id ? tapHint : null}
                          showDemo={
                            item.id === DEMO_TOPIC_ID &&
                            !tapDemoDismissed &&
                            (selectedCount === 0 || tapDemoFading)
                          }
                          demoExiting={tapDemoFading}
                          isFirstRow={itemIndex < 2}
                          showMetaHint={category === CATEGORY_ORDER[0] && itemIndex < 4}
                          onToggle={toggleInterestLevel}
                        />
                      )
                    })}
                  </View>
                </Card>
              )
            },
          )}
        </View>
      </ScrollView>

      {milestone ? (
        <View className='extended-data__milestone-toast' aria-live='polite' role='status'>
          <View className='extended-data__milestone-toast-inner'>
            {milestoneArt && (
              <JoyJoinIcon
                emoji={milestoneArt.emoji}
                tier={milestoneArt.tier}
                size={96}
                lazyLoad={false}
                className='extended-data__milestone-toast-art'
              />
            )}
            <Text className='extended-data__milestone-toast-title'>
              {milestone === 'unlocked'
                ? '同好画像解锁'
                : milestone === 'first-priority'
                  ? '首个热衷诞生'
                  : '六大领域全亮'}
            </Text>
            <Text className='extended-data__milestone-toast-subtitle'>
              {milestone === 'unlocked'
                ? '可以生成入场卡预览了'
                : milestone === 'first-priority'
                  ? '优先排到同好从这里开始'
                  : '你的兴趣版图真的很丰盛'}
            </Text>
          </View>
        </View>
      ) : null}

      <View className='extended-data__footer'>
        {/* Compact summary row: heat thermometer + counts. The detailed
            stats (热度总值, top-category story) live on the profile-review
            entry card; the CTA below carries the remaining-count coaching. */}
        <View className='extended-data__footer-summary'>
          <View className='extended-data__footer-thermometer' aria-label='解锁进度'>
            {INTEREST_LEVEL_META.map((meta) => {
              // Unlock progress (1/2/3 selections), not heat — filled segments
              // are neutral brand purple so the bar never claims L3 warmth
              // the user hasn't expressed.
              const filled = selectedCount >= meta.level
              return (
                <View
                  key={meta.level}
                  className={[
                    'extended-data__footer-thermometer-segment',
                    filled ? 'extended-data__footer-thermometer-segment--filled' : '',
                  ].join(' ')}
                  style={filled ? { backgroundColor: THERMOMETER_FILL_COLOR } : undefined}
                />
              )
            })}
          </View>

          <Text className='extended-data__footer-combined-stat'>
            已选 {selectedCount} 项 · 热衷 {topPriorityCount} 项
          </Text>
        </View>

        {error ? (
          <XiaoyueInlineError className='extended-data__error' message={error} />
        ) : null}

        <Button
          variant='brand'
          className={[
            'extended-data__submit',
            canSubmit && !isSubmitting ? 'extended-data__submit--unlocked' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={handleSubmit}
          disabled={!canSubmit || isSubmitting}
          loading={isSubmitting}
        >
          {ctaLabel}
        </Button>
      </View>
    </View>
  )
}
