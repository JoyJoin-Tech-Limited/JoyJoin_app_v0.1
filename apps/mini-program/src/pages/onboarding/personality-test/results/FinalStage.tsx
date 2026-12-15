import { Image, ScrollView, Text, View } from '@tarojs/components'
// Note: ScrollView is also used for detail sheet overflow on small screens
import Taro from '@tarojs/taro'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ARCHETYPE_BY_ID, ARCHETYPE_CANONICAL_ORDER } from '@shared/personality/archetypeNames'
import { getContrastSafeArchetypeColor, getDeepContrastArchetypeColor } from '@shared/archetypeColors'
import type { ArchetypeSkillSet } from '@shared/personality/archetypeSkills'
import { shouldShowAIGCLabel, type AIGCMeta } from '@joyjoin/shared/api'
import Button from '../../../../components/ui/Button'
import Card from '../../../../components/ui/Card'
import type { ArchetypeVisual } from '../visuals'
import type { AnonymousAssessmentTopMatch } from '../../../../lib/auth/anonymousOnboarding'
import { haptics } from '../../../../lib/utils/haptics'
import { cdnAsset } from '../../../../lib/utils/cdnAssets'
import { getAttributeIconPath, normalizeAttributeName } from '../../../../lib/utils/attributeIcons'
import XiaoyueInlineError from '../../../../components/mascot/XiaoyueInlineError'
import ArchetypeHead from '../../../../components/mascot/ArchetypeHead'
import {
  PERSONALITY_TEST_XIAOYUE_EXPRESSION,
  XIAOYUE_ASSET_BY_EXPRESSION,
} from '../../../../lib/mascot/xiaoyueExpressions'
import AIContentReportButton from '../../../../components/ai-content/AIContentReportButton'
import { useAIGCLabelsEnabled } from '../../../../hooks/useAIGCLabelsEnabled'
import type { ArchetypeCardVariant } from '../archetypeVariants'
import {
  READING_SIGNATURES,
  TRAIT_TRACK_SEGMENTS,
  buildReadingSummary,
  buildTraitCaption,
  computeTraitTrackFill,
  formatCardTagline,
  normalizeMatchScore,
  selectPartnerMatches,
  splitSkillEffect,
  type TypicalityLabel,
} from './resultHelpers'
import { buildReadingSegments } from './readingEmphasis'
import {
  READING_BEAT_GROUP,
  READING_BEAT_ORDER,
  type ReadingBeat,
  type ReadingSpan,
} from '@shared/personality/readingBeats'
import { getArchetypePortrait } from '@shared/personality/archetypePortraits'
import SignalRetestPrompt from './SignalRetestPrompt'
import GuestEventPreviewSection from '../../../../components/onboarding/GuestEventPreviewSection'

/** Warm cream gradient midpoint — shared between dynamic card backgrounds.
 *  Extracted from hardcoded hex literals for brand token discipline. */
const CARD_GRADIENT_MID = '#fff8ee'

/** Detail-sheet slide-up duration — mirrors
 *  `personality-results-detail-slide-up 0.35s` in index.scss. The mascot
 *  chat-bubble sentence stagger waits for this before starting on first open. */
const DETAIL_SHEET_SLIDE_UP_MS = 350

/** Portrait chapter numerals. Chinese numerals on purpose: the eight-beat
 *  list above runs on micro-labels, so a digit here would read as one more
 *  table row instead of the start of a different kind of text. */
const PORTRAIT_CHAPTER_NUMERALS = ['一', '二', '三', '四'] as const

/**
 * Renders one reading beat with its inline emphasis (frame clause, caution
 * vocabulary, archetype name, quoted speech). Module scope on purpose: it is
 * pure markup, so the sheet can re-render on scroll without rebuilding the
 * segmenter for every row.
 *
 * This is the legacy path. It only runs for payloads written before
 * `reading-v2`; v2 beats arrive already segmented (see renderReadingSpans).
 */
function renderReadingBeat(beat: string, index: number, frame: boolean) {
  return buildReadingSegments(beat, { frame }).map((segment, segmentIndex) => (
    <Text
      key={`reading-${index}-${segmentIndex}`}
      className={
        segment.tone === 'text'
          ? 'personality-results__detail-reading-span'
          : `personality-results__detail-reading-span personality-results__detail-reading-span--${segment.tone}`
      }
    >
      {segment.text}
    </Text>
  ))
}

/**
 * v2 spans, segmented by whoever wrote the beat. Tone is a semantic decision
 * made at authoring time, which is why a limitation can no longer be accented:
 * the server never marks a `caution` beat's spans.
 */
function renderReadingSpans(spans: ReadingSpan[], keyPrefix: string) {
  return spans.map((span, index) => (
    <Text
      key={`${keyPrefix}-${index}`}
      className={
        span.tone === 'plain'
          ? 'personality-results__detail-reading-span'
          : `personality-results__detail-reading-span personality-results__detail-reading-span--${span.tone}`
      }
    >
      {span.text}
    </Text>
  ))
}

interface FinalStageProps {
  displayArchetypeName: string
  displayArchetypeId: string
  displayAsset: string
  visual: ArchetypeVisual
  summary: string
  shareLine: string
  traitEntries: Array<{ key: string; label: string; value: number }>
  topMatches: AnonymousAssessmentTopMatch[]
  skillSet?: ArchetypeSkillSet
  typicalityLabel?: TypicalityLabel
  secondaryAccent?: string
  isGeneratingPoster: boolean
  sharePosterPath?: string
  generationPhase?: string
  archetypeRank?: number
  variants?: ArchetypeCardVariant[]
  selectedVariantIndex?: number
  onGeneratePoster: () => void
  continueButtonLabel: string
  onContinue: () => void
  onRestart: () => void
  authIsLoading: boolean
  isAuthenticated?: boolean
  isLoggingIn?: boolean
  /** R2-7: inline login-handoff failure message shown above the continue CTA. */
  loginError?: string
  isDecisive?: boolean
  /** Phase 3 (2026-08-01): rare-variant easter egg — highly typical match
   *  shows the 闪光 badge on the hero card. */
  isRareVariant?: boolean
  secondaryDisplayName?: string
  xiaoyueAnalysis?: {
    headline: string
    /** L0 verdict — the hero quote's preferred line. Falls back to `headline`
     *  on payloads cached before this field existed. */
    verdict?: string
    analysis: string
    /** v2: six pre-segmented beats. Absent on older payloads. */
    reading?: { version: string; beats: ReadingBeat[] }
    readingVersion?: string
    socialRole: string
    bestScene: string
    microAction: string
    expressionTags: string[]
    whyThisFits: string
    blendLine: string
    meta?: { aigc?: AIGCMeta }
  } | null
  isLoadingAnalysis?: boolean
  personalityShareEnabled?: boolean
  shareAnimatedClipEnabled?: boolean
  isGeneratingClip?: boolean
  onGenerateClip?: () => void
  posterError?: boolean
  /**
   * P5a signal-quality retest prompt (2026-09-14): quiet secondary banner
   * rendered below the result cards when the session's answer pattern carried
   * too little signal. Wired by the page via useSignalRetestPrompt; omit the
   * prop (or visible=false) to render nothing.
   */
  signalRetestPrompt?: {
    visible: boolean
    onRetest: () => void
    onDismiss: () => void
  }
}

export function hasReadableXiaoyueCopy(value?: string | null): boolean {
  return Boolean(value?.trim())
}

export function getPosterCtaState({
  isGeneratingPoster,
  generationPhase,
  hasCachedPoster,
}: {
  isGeneratingPoster: boolean
  generationPhase?: string
  hasCachedPoster: boolean
}): { label: string; disabled: boolean; loading: boolean } {
  return {
    label: isGeneratingPoster
      ? (generationPhase || '正在渲染卡面…')
      : hasCachedPoster
        ? '打开分享选项'
        : '生成我的氛围卡',
    disabled: isGeneratingPoster,
    loading: isGeneratingPoster,
  }
}

export function getRenderableSkillSet(
  skillSet: ArchetypeSkillSet | null | undefined,
): ArchetypeSkillSet | undefined {
  if (!skillSet) return undefined

  const requiredCopy = [
    skillSet.activeSkill?.name,
    skillSet.activeSkill?.shortEffect,
    skillSet.passiveSkill?.name,
    skillSet.passiveSkill?.shortEffect,
  ]
  return requiredCopy.every((value) => typeof value === 'string' && value.trim().length > 0)
    ? skillSet
    : undefined
}

export function shouldShowXiaoyueUnavailableNotice({
  xiaoyueAnalysis,
  summary,
  hiddenStrength,
}: {
  xiaoyueAnalysis?: FinalStageProps['xiaoyueAnalysis']
  summary?: string | null
  hiddenStrength?: string | null
}): boolean {
  return !xiaoyueAnalysis && !hasReadableXiaoyueCopy(summary) && !hasReadableXiaoyueCopy(hiddenStrength)
}

export default function FinalStage({
  displayArchetypeName,
  displayArchetypeId,
  displayAsset,
  visual,
  summary,
  shareLine,
  traitEntries,
  topMatches,
  skillSet,
  typicalityLabel,
  secondaryAccent,
  isGeneratingPoster,
  sharePosterPath,
  generationPhase,
  archetypeRank,
  variants,
  selectedVariantIndex,
  onGeneratePoster,
  continueButtonLabel,
  onContinue,
  onRestart,
  authIsLoading,
  isAuthenticated,
  isLoggingIn,
  loginError = '',
  isDecisive,
  isRareVariant = false,
  secondaryDisplayName,
  xiaoyueAnalysis,
  isLoadingAnalysis,
  personalityShareEnabled = true,
  shareAnimatedClipEnabled = false,
  isGeneratingClip = false,
  onGenerateClip,
  posterError = false,
  signalRetestPrompt,
}: FinalStageProps) {
  const [heroImgError, setHeroImgError] = useState(false)
  const [pokemonImgError, setPokemonImgError] = useState(false)

  // Fallback chain: local bundle → CDN WebP → CDN PNG → mascot celebrate
  const heroSrc = heroImgError
    ? (visual.asset || displayAsset)
    : displayAsset
  const pokemonSrc = pokemonImgError
    ? (visual.asset || displayAsset)
    : displayAsset
  const [isTiltActive, setIsTiltActive] = useState(false)
  const [touchTilt, setTouchTilt] = useState({ rotateX: 0, rotateY: 0 })
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isDetailClosing, setIsDetailClosing] = useState(false)
  // Detail-sheet bubble entrance: first open defers the sentence stagger until
  // the sheet slide-up completes; re-opens within this page session render
  // sentences instantly (no opacity-0 replay).
  const detailHasOpenedRef = useRef(false)
  const [detailDeferEntrance, setDetailDeferEntrance] = useState(false)
  const [isCardPressed, setIsCardPressed] = useState(false)
  const [badgesVisible, setBadgesVisible] = useState(false)
  const touchActiveRef = useRef(false)
  const touchStartRef = useRef({ x: 0, y: 0 })
  const cardRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null)
  const detailCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rafPendingRef = useRef(false)
  const pendingTiltRef = useRef({ rotateX: 0, rotateY: 0 })
  const aigcLabelsEnabled = useAIGCLabelsEnabled()

  // Stagger badge entrance after mount
  useEffect(() => {
    const timer = setTimeout(() => setBadgesVisible(true), 300)
    return () => clearTimeout(timer)
  }, [])

  // Cleanup detail close timer on unmount to avoid setState after unmount
  useEffect(() => {
    return () => {
      if (detailCloseTimerRef.current) {
        clearTimeout(detailCloseTimerRef.current)
        detailCloseTimerRef.current = null
      }
    }
  }, [])

  // Measure card position once on mount (and on window resize)
  useEffect(() => {
    const measure = () => {
      const query = Taro.createSelectorQuery()
      query.select('.personality-results__pokemon-card').boundingClientRect()
      query.exec((res) => {
        if (res?.[0]) {
          cardRef.current = res[0]
        }
      })
    }
    // Delay slightly to ensure layout is settled
    const timer = setTimeout(measure, 300)
    return () => clearTimeout(timer)
  }, [displayArchetypeName, selectedVariantIndex])

  const handleCloseDetail = useCallback(() => {
    setIsDetailClosing(true)
    // Wait for close animation to finish before unmounting
    if (detailCloseTimerRef.current) {
      clearTimeout(detailCloseTimerRef.current)
    }
    detailCloseTimerRef.current = setTimeout(() => {
      setIsDetailOpen(false)
      setIsDetailClosing(false)
      detailCloseTimerRef.current = null
    }, 280)
  }, [])

  // Pull-to-dismiss on the handle — same contract as TablemateDetailSheet:
  // only the handle listens, never the reading body, so the gesture can never
  // fight the ScrollView. 60rpx of downward travel closes.
  const pullStartYRef = useRef<number | null>(null)
  const handlePullStart = useCallback((event: any) => {
    pullStartYRef.current = event.touches?.[0]?.clientY ?? null
  }, [])
  const handlePullEnd = useCallback((event: any) => {
    const startY = pullStartYRef.current
    pullStartYRef.current = null
    if (startY == null) return
    const endY = event.changedTouches?.[0]?.clientY
    if (typeof endY === 'number' && endY - startY > 60) handleCloseDetail()
  }, [handleCloseDetail])

  // Touch-driven tilt with gyro suppression
  const handleTouchStart = useCallback((e: any) => {
    const touch = e.touches?.[0]
    if (!touch) return
    touchActiveRef.current = true
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
    setIsCardPressed(true)

    // Note: card position is measured once on mount (see useEffect above).
    // We do NOT call createSelectorQuery here to avoid jank during touch.
  }, [])

  const handleTouchMove = useCallback((e: any) => {
    const touch = e.touches?.[0]
    if (!touch || !cardRef.current) return

    // Detect primary scroll direction — if vertical, skip tilt and let ScrollView scroll
    const start = touchStartRef.current
    const moveDeltaX = Math.abs(touch.clientX - start.x)
    const moveDeltaY = Math.abs(touch.clientY - start.y)
    if (moveDeltaY > moveDeltaX * 1.5) {
      // User is scrolling vertically — release tilt and let parent ScrollView handle it
      touchActiveRef.current = false
      setTouchTilt({ rotateX: 0, rotateY: 0 })
      setIsCardPressed(false)
      return
    }

    const rect = cardRef.current
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    const deltaX = (touch.clientX - centerX) / (rect.width / 2)
    const deltaY = (touch.clientY - centerY) / (rect.height / 2)

    const maxTilt = 8
    const next = {
      rotateX: Math.max(-maxTilt, Math.min(maxTilt, deltaY * -6)),
      rotateY: Math.max(-maxTilt, Math.min(maxTilt, deltaX * 6)),
    }

    // Throttle state updates to the next animation frame to prevent
    // flooding React re-renders during fast swipes on low-end devices.
    pendingTiltRef.current = next
    if (!rafPendingRef.current) {
      rafPendingRef.current = true
      requestAnimationFrame(() => {
        rafPendingRef.current = false
        if (touchActiveRef.current) {
          setTouchTilt(pendingTiltRef.current)
          setIsTiltActive(true)
        }
      })
    }
  }, [])

  const handleTouchEnd = useCallback(() => {
    touchActiveRef.current = false
    pendingTiltRef.current = { rotateX: 0, rotateY: 0 }
    rafPendingRef.current = false
    setTouchTilt({ rotateX: 0, rotateY: 0 })
    setIsCardPressed(false)
  }, [])

  const effectiveRotateX = touchTilt.rotateX
  const effectiveRotateY = touchTilt.rotateY

  const handleCardTap = useCallback(() => {
    haptics('light')
    const isFirstOpen = !detailHasOpenedRef.current
    detailHasOpenedRef.current = true
    setDetailDeferEntrance(isFirstOpen)
    setIsDetailOpen(true)
  }, [])



  const handleSharePress = useCallback(() => {
    haptics('medium')
    onGeneratePoster()
  }, [onGeneratePoster])

  const handleRetryPoster = useCallback(() => {
    haptics('medium')
    onGeneratePoster()
  }, [onGeneratePoster])

  const handleClipPress = useCallback(() => {
    haptics('medium')
    onGenerateClip?.()
  }, [onGenerateClip])

  const activeVariant = variants?.[selectedVariantIndex ?? 0]
  const cardBackground = activeVariant
    ? `linear-gradient(160deg, ${activeVariant.accentSoft} 0%, ${CARD_GRADIENT_MID} 50%, rgba(255, 255, 255, 0.98) 100%)`
    : `linear-gradient(160deg, ${visual.accentSoft} 0%, ${CARD_GRADIENT_MID} 50%, rgba(255, 255, 255, 0.98) 100%)`
  const cardGlow = activeVariant ? activeVariant.accentGlow : visual.accentGlow

  // Collect-them-all: all archetypes with current one unlocked
  const allArchetypes = ARCHETYPE_CANONICAL_ORDER
  const unlockedCount = displayArchetypeId && allArchetypes.includes(displayArchetypeId) ? 1 : 0

  // Score-tier colors for partner chemistry. Kept as a named map so the
  // palette can be promoted to design-system tokens without scattering hex
  // literals through the render tree.
  const chemistryTierColors = useMemo(
    () => ({
      soul: '#ef4444',
      harmony: '#f97316',
      complement: '#8b5cf6',
      potential: '#64748b',
    }),
    [],
  )

  // Text-safe accent. Canonical archetype colours are sampled from artwork, so
  // six of twelve are pale (cat measures ≈1.4:1 on paper). `visual.accent` is a
  // surface tint, never ink — accent-coloured text uses the deep variant.
  const deepAccent = useMemo(
    () => getDeepContrastArchetypeColor(displayArchetypeId),
    [displayArchetypeId],
  )

  // Build partner data for detail sheet (memoized). `topMatches` is a
  // similarity ranking, so its first row is the viewer's own archetype —
  // selectPartnerMatches removes it before the 4-card cap.
  const partnerData = useMemo(() => {
    return selectPartnerMatches(topMatches, displayArchetypeId).map((match) => {
      const rawScore = Number(match.score)
      const displayScore = normalizeMatchScore(rawScore)
      const chemistryLabel = displayScore >= 85 ? '满分合拍' : displayScore >= 70 ? '默契搭档' : displayScore >= 55 ? '互补组合' : '潜力搭档'
      const chemistryColor =
        displayScore >= 85
          ? chemistryTierColors.soul
          : displayScore >= 70
            ? chemistryTierColors.harmony
            : displayScore >= 55
              ? chemistryTierColors.complement
              : chemistryTierColors.potential
      const accent = getContrastSafeArchetypeColor(match.archetype)
      return {
        ...match,
        score: displayScore,
        chemistryLabel,
        chemistryColor,
        accent,
      }
    })
  }, [topMatches, displayArchetypeId, chemistryTierColors])

  // Identify the dominant trait for the score cover's accent dot. Ties are
  // real — two dimensions can land on the same score — so every joint maximum
  // is marked rather than letting array order pick a winner.
  const topTraitKeys = useMemo(() => {
    if (!traitEntries.length) return new Set<string>()
    const peak = Math.max(...traitEntries.map((trait) => trait.value))
    const leaders = traitEntries.filter((trait) => trait.value === peak)
    // Six identical values mean there is no standout at all; mark none.
    if (leaders.length === traitEntries.length) return new Set<string>()
    return new Set(leaders.map((trait) => trait.key))
  }, [traitEntries])

  // Deterministic summary: names the archetype and gives one picturable
  // moment before the prose. The model reading may fail; this line cannot.
  const readingSummary = useMemo(
    () =>
      buildReadingSummary(
        displayArchetypeName,
        typicalityLabel,
        READING_SIGNATURES[displayArchetypeId],
      ),
    [displayArchetypeId, displayArchetypeName, typicalityLabel],
  )

  // The bars keep the numbers; this caption is the only place a "highest /
  // lowest" claim is made, so the summary sentence never has to carry it.
  const traitCaption = useMemo(() => buildTraitCaption(traitEntries), [traitEntries])

  // Type-level portrait. The eight beats above are evidence about this reader;
  // the portrait describes the archetype, so its pronoun is third person and
  // its claims are deniable without the reader having to argue with us.
  const portrait = useMemo(() => getArchetypePortrait(displayArchetypeId), [displayArchetypeId])

  // Compose the pull-quote body: whyThisFits + blendLine, merged to reduce
  // visual chunks. blendLine acts as a soft "footer" attribution line.
  const pullQuote = useMemo(() => {
    const why = xiaoyueAnalysis?.whyThisFits?.trim() ?? ''
    const blend = xiaoyueAnalysis?.blendLine?.trim() ?? ''
    if (why && blend) return `${why}`
    return why || blend
  }, [xiaoyueAnalysis])
  const pullQuoteFooter = useMemo(() => {
    const why = xiaoyueAnalysis?.whyThisFits?.trim() ?? ''
    const blend = xiaoyueAnalysis?.blendLine?.trim() ?? ''
    return why && blend ? blend : ''
  }, [xiaoyueAnalysis])

  // Split the seven-beat reading into beats for the detail sheet. The server
  // joins the beats with newlines; a single-paragraph payload (older
  // cache entries) is split after its first sentence so the lead line still
  // carries display weight instead of degrading into a wall of body copy.
  const readingBeats = useMemo(() => {
    const raw = xiaoyueAnalysis?.analysis?.trim() ?? ''
    if (!raw) return []
    const byParagraph = raw
      .split(/\n+/)
      .map((part) => part.trim())
      .filter(Boolean)
    if (byParagraph.length > 1) return byParagraph
    // The server separates the seven beats with newlines; a single-paragraph
    // reading (legacy cache, or a model that ignored the format rule) still
    // needs rhythm, so fall back to sentence beats rather than one wall of text.
    const bySentence =
      raw.match(/[^。！？]+[。！？]?/g)?.map((part) => part.trim()).filter(Boolean) ?? []
    return bySentence.length > 1 ? bySentence : [raw]
  }, [xiaoyueAnalysis])
  // v2 payload: six beats, already segmented by the server. The shape is
  // trusted only when it matches the contract exactly — a drifted payload (five
  // or seven paragraphs) falls back to the prose path rather than silently
  // dropping a paragraph.
  const structuredBeats = useMemo(() => {
    const beats = xiaoyueAnalysis?.reading?.beats
    if (!beats || beats.length !== READING_BEAT_ORDER.length) return null
    const complete = beats.every(
      (beat, index) =>
        beat.key === READING_BEAT_ORDER[index] &&
        Boolean(beat.text?.trim()) &&
        Array.isArray(beat.spans) &&
        beat.spans.length > 0,
    )
    return complete ? beats : null
  }, [xiaoyueAnalysis])
  const hasReading = structuredBeats !== null || readingBeats.length > 0
  // Honest extent rather than a duration: the server caps the reading at 760
  // characters, so a minute estimate could only ever print "1 分钟" — false
  // precision. The character count is a fact the reader can verify at a glance.
  const readingChars = structuredBeats
    ? structuredBeats.map((beat) => beat.text).join('').length
    : readingBeats.join('').length
  // The hero prints these same tags as one dot-joined line; the insight card
  // re-reads them as a label row so the key words are scannable on their own.
  const insightTags = xiaoyueAnalysis?.expressionTags ?? []
  const showXiaoyueUnavailableNotice = shouldShowXiaoyueUnavailableNotice({
    xiaoyueAnalysis,
    summary,
    hiddenStrength: visual.hiddenStrength,
  })
  // The fallback quote already prints `summary`, so the hero summary above it
  // would repeat the same paragraph verbatim.
  const isHeroFallback = !isLoadingAnalysis && !xiaoyueAnalysis
  const posterCta = getPosterCtaState({
    isGeneratingPoster,
    generationPhase,
    hasCachedPoster: Boolean(sharePosterPath),
  })
  const renderableSkillSet = getRenderableSkillSet(skillSet)
  // Attribute name is the card's identity fact; the archetype nickname already
  // carries the role noun, so pairing the two nouns read as duplication.
  // Identity is independent of the skill-copy gate: a missing shortEffect hides
  // the skill tiles, but the attribute still names the card.
  const attributeName = normalizeAttributeName(skillSet?.attribute)
  const attributeIconPath = getAttributeIconPath(skillSet?.attribute)

  return (
    <>
      <ScrollView className='personality-results__scroll' scrollY enhanced showScrollbar={false}>
        <View
          className='personality-results__hero-card personality-results__stagger--1'
          style={{
            boxShadow: `0 22rpx 72rpx ${visual.accentGlow}`,
          }}
        >
          <View className='personality-results__hero-copy'>
            <Text className='personality-results__hero-eyebrow'>你的聚会气场</Text>
            <Text className='personality-results__hero-name' aria-label={displayArchetypeName}>
              {/* Slice 5 (2026-07-19): letter-by-letter reveal; suppressed under reduce-motion */}
              {[...displayArchetypeName].map((ch, i) => (
                <Text
                  key={`${ch}-${i}`}
                  className='personality-results__hero-name-char'
                  style={{ animationDelay: `${i * 90}ms` }}
                  aria-hidden='true'
                >
                  {ch}
                </Text>
              ))}
            </Text>
            <View className='personality-results__hero-name-rule' aria-hidden='true'>
              <View
                className='personality-results__hero-name-rule-head'
                style={{ background: visual.accent }}
              />
              <View className='personality-results__hero-name-rule-line' />
            </View>
            {!isHeroFallback && (
              <Text className='personality-results__hero-summary'>{summary}</Text>
            )}
          </View>

          <View
            className='personality-results__hero-art-shell'
            style={{
              backgroundImage: visual.accentSurface,
              borderBottomColor: visual.accentBorder,
            }}
          >
            <Image
              className='personality-results__hero-art'
              mode='aspectFit'
              src={heroSrc}
              ariaLabel={`你的聚会气场形象：${displayArchetypeName}`}
              onError={() => setHeroImgError(true)}
            />
            {/* No text overlay on archetype image — clean art only */}
          </View>

          <View
            className={`personality-results__hero-specs ${badgesVisible ? 'personality-results__hero-specs--visible' : ''}`}
          >
            {typicalityLabel ? (
              <Text
                className='personality-results__hero-spec'
                aria-label={`${typicalityLabel.prefix} ${typicalityLabel.name}`}
              >
                <Text aria-hidden='true'>{typicalityLabel.prefix} </Text>
                <Text style={{ color: typicalityLabel.accent }} aria-hidden='true'>{typicalityLabel.name}</Text>
              </Text>
            ) : null}
            {isRareVariant ? (
              <Text
                className='personality-results__hero-spec personality-results__hero-spec--rare'
                aria-label='闪光命定'
              >
                闪光命定
              </Text>
            ) : null}
            {visual.nickname ? (
              <Text className='personality-results__hero-spec personality-results__hero-spec--nickname'>
                {visual.nickname}
              </Text>
            ) : null}
          </View>

          {isDecisive === false && secondaryDisplayName ? (
            <Text className='personality-results__hero-blend'>
              <Text>你偶尔也像</Text>
              <Text style={{ color: secondaryAccent || visual.accentText }}>{secondaryDisplayName}</Text>
              <Text>。</Text>
            </Text>
          ) : null}

          {/* Xiaoyue short analysis — integrated into hero card */}
          <View className='personality-results__hero-xiaoyue'>
            {isLoadingAnalysis && !xiaoyueAnalysis ? (
              <View className='personality-results__xiaoyue-skeleton'>
                <View className='personality-results__xiaoyue-skeleton-avatar' />
                <View className='personality-results__xiaoyue-skeleton-bubble'>
                  <View className='personality-results__xiaoyue-skeleton-line personality-results__xiaoyue-skeleton-line--short' />
                  <View className='personality-results__xiaoyue-skeleton-line' />
                  <View className='personality-results__xiaoyue-skeleton-line' />
                </View>
              </View>
            ) : xiaoyueAnalysis ? (
              <>
                <View className='personality-results__hero-quote'>
                  <View className='personality-results__hero-quote-head'>
                    <Image
                      className='personality-results__hero-quote-avatar'
                      mode='aspectFit'
                      src={cdnAsset('/assets/personality/xiaoyue/xiaoyue-coach-guide.webp')}
                    />
                  </View>
                  <Text
                    className='personality-results__hero-quote-text'
                  >
                    「{xiaoyueAnalysis.verdict || xiaoyueAnalysis.headline}」
                  </Text>
                  {xiaoyueAnalysis.expressionTags?.length > 0 && (
                    <Text className='personality-results__hero-quote-tags'>
                      {xiaoyueAnalysis.expressionTags.join(' · ')}
                    </Text>
                  )}
                </View>
                <View
                  className='personality-results__hero-cta'
                  onClick={handleCardTap}
                  hoverClass='personality-results__hero-cta--active'
                  role='button'
                  aria-label='打开气场精读'
                >
                  <Text className='personality-results__hero-cta-text'>
                    打开气场精读
                  </Text>
                  <View className='personality-results__hero-cta-chevron' aria-hidden='true' />
                </View>
              </>
            ) : (
              <>
                <View className='personality-results__hero-quote'>
                  <View className='personality-results__hero-quote-head'>
                    <Image
                      className='personality-results__hero-quote-avatar'
                      mode='aspectFit'
                      src={cdnAsset('/assets/personality/xiaoyue/xiaoyue-coach-guide.webp')}
                    />
                  </View>
                  <Text className='personality-results__hero-quote-text personality-results__hero-quote-text--fallback'>
                    这张卡说的是你
                  </Text>
                  <Text className='personality-results__hero-quote-body'>{summary}</Text>
                  <Text className='personality-results__hero-quote-body'>
                    {visual.hiddenStrength || '先坐下，聊几句。'}
                  </Text>
                  {showXiaoyueUnavailableNotice ? (
                    <Text className='personality-results__hero-quote-note'>
                      解读暂时不可用。先看卡面。
                    </Text>
                  ) : null}
                </View>
                <View
                  className='personality-results__hero-cta'
                  onClick={handleCardTap}
                  hoverClass='personality-results__hero-cta--active'
                  role='button'
                  aria-label='打开气场精读'
                >
                  <Text className='personality-results__hero-cta-text'>
                    打开气场精读
                  </Text>
                  <View className='personality-results__hero-cta-chevron' aria-hidden='true' />
                </View>
              </>
            )}
          </View>
        </View>

        <Card className='personality-results__section-card personality-results__stagger--2'>
          <View
            className={`personality-results__pokemon-card ${isTiltActive ? 'personality-results__pokemon-card--tilt' : ''} ${isCardPressed ? 'personality-results__pokemon-card--pressed' : ''}`}
            style={{
              background: cardBackground,
              boxShadow: `0 24rpx 72rpx ${cardGlow}`,
              transform: `perspective(1200rpx) rotateX(${effectiveRotateX}deg) rotateY(${effectiveRotateY}deg) scale(${isCardPressed ? 0.97 : 1})`,
              transformStyle: 'preserve-3d',
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Holographic shimmer overlay */}
            <View className='personality-results__pokemon-holo-shimmer' />
            {/* Corner shine */}
            <View className='personality-results__pokemon-corner-shine personality-results__pokemon-corner-shine--top-right' />
            <View className='personality-results__pokemon-corner-shine personality-results__pokemon-corner-shine--bottom-left' />

            <View className='personality-results__pokemon-card-top'>
              <Text className='personality-results__pokemon-chip personality-results__pokemon-chip--dark'>
                {typicalityLabel ? `${typicalityLabel.prefix}${typicalityLabel.name}` : '悦聚氛围卡'}
              </Text>
            </View>

            <View className='personality-results__pokemon-card-hero'>
              <View className='personality-results__pokemon-art-shell'>
                <Image
                  className='personality-results__pokemon-art'
                  mode='aspectFit'
                  src={pokemonSrc}
                  onError={() => setPokemonImgError(true)}
                />
              </View>
              <View className='personality-results__pokemon-copy'>
                <Text className='personality-results__pokemon-name'>{displayArchetypeName}</Text>
                <Text className='personality-results__pokemon-tagline'>{formatCardTagline(visual.tagline || visual.description)}</Text>
              </View>
            </View>

            {/* Identity rail: attribute on the left, catalogue number on the right */}
            {attributeName || typeof archetypeRank === 'number' ? (
              <View className='personality-results__pokemon-identity-rail'>
                {attributeName ? (
                  <View className='personality-results__pokemon-class'>
                    {attributeIconPath ? (
                      <Image
                        className='personality-results__pokemon-class-icon'
                        mode='aspectFit'
                        src={attributeIconPath}
                      />
                    ) : null}
                    <Text className='personality-results__pokemon-class-text'>{attributeName}</Text>
                  </View>
                ) : (
                  <View />
                )}
                {typeof archetypeRank === 'number' ? (
                  <Text className='personality-results__pokemon-rank-chip'>图鉴编号 #{String(archetypeRank).padStart(2, '0')}</Text>
                ) : null}
              </View>
            ) : null}

            {renderableSkillSet ? (
              <View className='personality-results__pokemon-skill-grid'>
                <View className='personality-results__pokemon-skill personality-results__pokemon-skill--warm'>
                  <Text className='personality-results__pokemon-skill-label'>主动技能</Text>
                  <Text className='personality-results__pokemon-skill-name'>
                    {renderableSkillSet.activeSkill.name}
                  </Text>
                  <Text className='personality-results__pokemon-skill-copy'>
                    {splitSkillEffect(renderableSkillSet.activeSkill.shortEffect)}
                  </Text>
                </View>
                <View className='personality-results__pokemon-skill personality-results__pokemon-skill--cool'>
                  <Text className='personality-results__pokemon-skill-label'>自带效果</Text>
                  <Text className='personality-results__pokemon-skill-name'>
                    {renderableSkillSet.passiveSkill.name}
                  </Text>
                  <Text className='personality-results__pokemon-skill-copy'>
                    {splitSkillEffect(renderableSkillSet.passiveSkill.shortEffect)}
                  </Text>
                </View>
              </View>
            ) : null}

            <View className='personality-results__pokemon-actions'>
              {posterError && (
                <View className='personality-results__poster-error'>
                  <Text className='personality-results__poster-error-text'>卡片没生成，再试一次。</Text>
                  <Button
                    variant='secondary'
                    size='sm'
                    onClick={handleRetryPoster}
                    hoverClass='joy-button--active'
                  >
                    重试生成
                  </Button>
                </View>
              )}
              {personalityShareEnabled && !posterError && (
                <Button
                  variant='secondary'
                  onClick={handleSharePress}
                  disabled={posterCta.disabled}
                  loading={posterCta.loading}
                  hoverClass='joy-button--active'
                >
                  {posterCta.label}
                </Button>
              )}
              {shareAnimatedClipEnabled && onGenerateClip && (
                <Button
                  variant='secondary'
                  onClick={handleClipPress}
                  disabled={isGeneratingClip}
                  loading={isGeneratingClip}
                  hoverClass='joy-button--active'
                >
                  {isGeneratingClip ? '正在生成短片…' : '生成分享短片'}
                </Button>
              )}
            </View>
          </View>
        </Card>

        {/* Collect-them-all teaser */}
        <Card className='personality-results__section-card personality-results__stagger--5'>
          <View className='personality-results__collect-header'>
            <Text className='personality-results__section-label'>气场图鉴</Text>
            <Text className='personality-results__collect-count'>
              已解锁 {unlockedCount}/12
            </Text>
          </View>
          <View className='personality-results__collect-grid'>
            {allArchetypes.map((archetype, idx) => {
              const isUnlocked = archetype === displayArchetypeId
              const archetypeNum = idx + 1
              return (
                <View
                  key={archetype}
                  className={`personality-results__collect-cell ${isUnlocked ? 'personality-results__collect-cell--unlocked' : ''}`}
                >
                  <Text className='personality-results__collect-number'>
                    {String(archetypeNum).padStart(2, '0')}
                  </Text>
                  <Text
                    className='personality-results__collect-name'
                    style={{ opacity: isUnlocked ? 1 : 0.35 }}
                  >
                    {isUnlocked ? (ARCHETYPE_BY_ID[archetype]?.nameCn ?? archetype) : '???'}
                  </Text>
                  {isUnlocked && (
                    <View className='personality-results__collect-glow' style={{ background: visual.accentSoft }} />
                  )}
                </View>
              )
            })}
          </View>
        </Card>

        {/* P5a (2026-09-14): signal-quality retest prompt — quiet secondary
            banner near the bottom CTA area, shown at most once per session
            result (suppression persisted by useSignalRetestPrompt). Never
            blocking; the primary result stays fully readable above it. */}
        {signalRetestPrompt?.visible ? (
          <SignalRetestPrompt
            onRetest={signalRetestPrompt.onRetest}
            onDismiss={signalRetestPrompt.onDismiss}
          />
        ) : null}

        {/* P1c (2026-10-20): guest preview cards — server fail-closed
            (flag + supply ≥3 gates return 200+[]), guests only. The section
            self-suppresses for authenticated users / empty / errored fetch;
            its wow choreography is the one allowed orchestration beat on
            this page and starts ≥400ms after this stage mounts (the slot
            celebration is long settled by the 'result' stage). */}
        <GuestEventPreviewSection
          isAuthenticated={Boolean(isAuthenticated)}
          authIsLoading={authIsLoading}
          onLoginRequest={() => void onContinue()}
        />

        <View className='personality-results__stack-actions personality-results__stack-actions--spacious personality-results__stagger--6'>
          {/* Slice 6 (2026-07-19): next-horizon return hook — plants the pending thread.
              Copy is deliberately soft-truth: guests get the login-gated promise,
              authenticated users get the discover pointer (matching runs in pools). */}
          <Text className='personality-results__next-horizon'>
            {isAuthenticated
              ? '有合适的局，悦仔会在发现页告诉你。'
              : '登录后，悦仔会按这张卡帮你找局。'}
          </Text>
          {/* R2-7: inline login retry surface — mirrors the poster-error
              pattern; the primary CTA below is the retry action. */}
          {loginError ? (
            <View className='personality-results__login-error'>
              <XiaoyueInlineError message={loginError} />
              <Text className='personality-results__login-error-hint'>结果还在，点下面再试一次。</Text>
            </View>
          ) : null}
          <Button variant='wechat' onClick={() => void onContinue()} disabled={authIsLoading || isLoggingIn} loading={isLoggingIn}>
            {continueButtonLabel}
          </Button>
          {/* Tertiary restart (2026-11-30): the stack carries exactly one solid
              button. Retest lives here as a quiet label so it cannot read as a
              second primary CTA. One destructive action gets one entry (PM P0):
              while the low-signal aside is visible it owns retest, and this
              footer label returns once the aside is dismissed. Both entries are
              confirmation-gated at the page. */}
          {!signalRetestPrompt?.visible ? (
            <View
              className='personality-results__restart-link'
              onClick={onRestart}
              hoverClass='personality-results__restart-link--pressed'
              role='button'
              aria-label='重新测一次'
            >
              重新测一次
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Detail Sheet Overlay */}
      {isDetailOpen && (
        <View className='personality-results__detail-overlay' catchMove onClick={handleCloseDetail}>
          <View
            className={`personality-results__detail-sheet ${isDetailClosing ? 'personality-results__detail-sheet--closing' : ''}`}
            onClick={(e) => { e.stopPropagation() }}
            role='dialog'
            aria-modal='true'
            aria-label={`${displayArchetypeName}气场精读`}
          >
            {/* Sheet handle — the only pull-to-dismiss surface; the reading
                body stays scroll-only (TablemateDetailSheet contract). */}
            <View
              className='personality-results__detail-handle'
              onTouchStart={handlePullStart}
              onTouchEnd={handlePullEnd}
              aria-hidden='true'
            />

            {/* Fixed cover — identity and the six-dimension shape stay on
                screen while the reading scrolls. The scorecard used to live
                inside the ScrollView, so it left the viewport the moment the
                reader began reading and looked like it had gone missing
                (2026-12-01 report). */}
            <View className='personality-results__detail-cover'>
              <View className='personality-results__detail-cover-head'>
                <Text className='personality-results__detail-eyebrow'>气场精读</Text>
                <Text className='personality-results__detail-title'>{displayArchetypeName}</Text>
              </View>
            </View>

            <View className='personality-results__detail-scroll-wrap'>
              <ScrollView
                className='personality-results__detail-scroll'
                scrollY
                showScrollbar={false}
              >
                {/* WeChat drops padding on the native ScrollView element, so
                    the top breathing room lives on this inner wrapper — the
                    first mascot line never touches the sheet's rounded edge. */}
                <View className='personality-results__detail-scroll-inner'>

                  {/* Scores moved inside the scroll on 2026-12-11. The pinned
                      cover now holds identity only; the six bars scroll with the
                      reading, which returns ~230px of reading viewport per frame
                      and lets each chapter title stay on screen as it is read. */}
                  <View className='personality-results__detail-scores'>
                  {traitEntries.length > 0 && (
                    <View className='personality-results__detail-cover-traits'>
                      {traitEntries.map((trait) => {
                        const isTop = topTraitKeys.has(trait.key)
                        // Ten steps per track, one step per 10 points. The boundary
                        // step fills fractionally so the bar always agrees with the
                        // numeral (39 must not read as 30) — the math lives in
                        // computeTraitTrackFill so it is tested at the edges.
                        const { filledSteps, boundaryPercent } = computeTraitTrackFill(trait.value)
                        return (
                          <View
                            key={trait.key}
                            className='personality-results__detail-cover-trait'
                            aria-label={`${trait.label} ${trait.value} 分${isTop ? '，最强项' : ''}`}
                          >
                            <View className='personality-results__detail-cover-trait-head'>
                              <Text className='personality-results__detail-cover-trait-label'>{trait.label}</Text>
                              <Text
                                className='personality-results__detail-cover-trait-value'
                                style={isTop ? { color: deepAccent } : undefined}
                              >
                                {trait.value}
                              </Text>
                            </View>
                            <View className='personality-results__detail-cover-trait-track'>
                              {Array.from({ length: TRAIT_TRACK_SEGMENTS }, (_, step) => (
                                <View
                                  key={step}
                                  className='personality-results__detail-cover-trait-segment'
                                >
                                  <View
                                    className='personality-results__detail-cover-trait-segment-fill'
                                    style={{
                                      width: `${step < filledSteps ? 100 : step === filledSteps ? boundaryPercent : 0}%`,
                                      // The peak's bar is the same deep ink as its
                                      // numeral: the "strongest" mark is the data
                                      // itself, not a decoration beside it.
                                      background: isTop ? deepAccent : visual.accent,
                                    }}
                                  />
                                </View>
                              ))}
                            </View>
                          </View>
                        )
                      })}
                    </View>
                  )}
                  {/* Unit sits with the bars it measures. While the scale was
                      pinned in the cover it advertised a maximum for a chart
                      that had already scrolled away, so every scrolled frame
                      carried a number with no referent (2026-12-11 re-review).
                      The rule text ("strongest is dotted") stays deleted: the
                      peak carries its own weight through ink and bar density. */}
                  <View className='personality-results__detail-scores-meta'>
                    {traitCaption ? (
                      <Text className='personality-results__detail-cover-caption'>
                        {traitCaption}
                      </Text>
                    ) : null}
                    <Text className='personality-results__detail-cover-scale'>满分 100</Text>
                  </View>
                  </View>

                  {/* ── 悦仔的完整解读 — one verdict, then three groups.
                      The lead states the verdict; the rows below it are grouped
                      by what each beat does (READING_BEAT_GROUP): core claims,
                      the two machinery footnotes, then the exit. Weight is
                      carried by layout — one rule, one indentation, one gap —
                      never by colour or size (2026-12-09 hierarchy pass).

                      All beats render: the full reading is a few hundred
                      characters, so a fold control saved nothing. The sheet
                      scrolls. The avatar signs the piece as a 56rpx masthead,
                      which buys ~35% more measure per line than the old
                      200rpx left column. ── */}
                  <View className='personality-results__detail-summary'>
                    <Text className='personality-results__detail-summary-title'>
                      {readingSummary.title}
                    </Text>
                    {readingSummary.signature ? (
                      <Text className='personality-results__detail-summary-detail'>
                        {readingSummary.signature}
                      </Text>
                    ) : null}
                  </View>
                  {hasReading && (
                    <View
                      className={`personality-results__detail-reading ${detailDeferEntrance ? 'personality-results__detail-reading--deferred' : ''}`}
                    >
                      <View className='personality-results__detail-reading-head'>
                        <View className='personality-results__detail-reading-avatar'>
                          <Image
                            className='personality-results__detail-reading-avatar-img'
                            mode='aspectFit'
                            src={XIAOYUE_ASSET_BY_EXPRESSION[PERSONALITY_TEST_XIAOYUE_EXPRESSION.resultsCoach]}
                          />
                        </View>
                        <Text className='personality-results__detail-reading-byline'>悦仔 · 为你读</Text>
                        <View className='personality-results__detail-reading-rule' />
                      </View>

                      {structuredBeats ? (
                        <>
                          <Text className='personality-results__detail-reading-lead'>
                            {renderReadingSpans(structuredBeats[0].spans, 'reading-lead')}
                          </Text>
                          <View className='personality-results__detail-reading-points-head'>
                            <Text className='personality-results__detail-reading-points-label'>精读要点</Text>
                          </View>
                          <View className='personality-results__detail-reading-points'>
                            {structuredBeats.slice(1).map((beat) => {
                              const group = READING_BEAT_GROUP[beat.key]
                              return (
                                <View
                                  key={`reading-beat-${beat.key}`}
                                  className={[
                                    'personality-results__detail-reading-point',
                                    `personality-results__detail-reading-point--${group}`,
                                    beat.polarity === 'caution'
                                      ? 'personality-results__detail-reading-point--cost'
                                      : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' ')}
                                >
                                  {/* The two aside beats are unlabelled on purpose:
                                      a bare 六维/顺序 heading introduced a chart,
                                      not the person. Their text keeps the body
                                      column; core and exit beats keep a label. */}
                                  {group === 'aside' ? null : (
                                    <Text className='personality-results__detail-reading-point-index'>
                                      {beat.label}
                                    </Text>
                                  )}
                                  <Text className='personality-results__detail-reading-point-text'>
                                    {renderReadingSpans(beat.spans, `reading-${beat.key}`)}
                                  </Text>
                                </View>
                              )
                            })}
                          </View>
                          <Text className='personality-results__detail-reading-colophon'>
                            全文 {readingChars} 字
                          </Text>
                        </>
                      ) : (
                        <>
                          <Text className='personality-results__detail-reading-lead'>
                            {renderReadingBeat(readingBeats[0], 0, false)}
                          </Text>
                          {readingBeats.length >= 3 ? (
                            <>
                              <View className='personality-results__detail-reading-points-head'>
                                <Text className='personality-results__detail-reading-points-label'>精读要点</Text>
                              </View>
                              <View className='personality-results__detail-reading-points'>
                                {readingBeats.slice(1).map((beat, index) => (
                                  <View
                                    key={`reading-beat-${index}`}
                                    className='personality-results__detail-reading-point'
                                  >
                                    <Text className='personality-results__detail-reading-point-index'>
                                      {String(index + 1).padStart(2, '0')}
                                    </Text>
                                    <Text className='personality-results__detail-reading-point-text'>
                                      {renderReadingBeat(beat, index + 1, true)}
                                    </Text>
                                  </View>
                                ))}
                              </View>
                            </>
                          ) : (
                            readingBeats.slice(1).map((beat, index) => (
                              <Text
                                key={`reading-beat-${index}`}
                                className='personality-results__detail-reading-beat'
                              >
                                {renderReadingBeat(beat, index + 1, true)}
                              </Text>
                            ))
                          )}
                        </>
                      )}
                    </View>
                  )}
                  {!hasReading && (
                    <Text className='personality-results__detail-reading-empty'>
                      {isLoadingAnalysis
                        ? '悦仔正在写你的解读…'
                        : '解读还没生成。先看六维和默契搭档。'}
                    </Text>
                  )}

              {/* ── 为什么是你 — the quiet lift that closes the reading.
                  Deliberately chrome-less: the reading above already owns the
                  mascot and the paper, so a second bubble here read as a
                  sticker stack and flattened the hierarchy. ── */}
              {pullQuote && (
                <View
                  className='personality-results__detail-insight'
                  style={{
                    backgroundImage: visual.accentSurface,
                    borderColor: visual.accentBorder,
                  }}
                >
                  <View
                    className='personality-results__detail-insight-bar'
                    style={{ background: visual.accent }}
                    aria-hidden='true'
                  />
                  <Text className='personality-results__detail-insight-label'>为什么这么说</Text>
                  {insightTags.length > 0 && (
                    <View className='personality-results__detail-insight-tags'>
                      {insightTags.map((tag, index) => (
                        <View
                          key={tag}
                          className={
                            index === 0
                              ? 'personality-results__detail-insight-tag personality-results__detail-insight-tag--lead'
                              : 'personality-results__detail-insight-tag'
                          }
                        >
                          <View
                            className='personality-results__detail-insight-tag-dot'
                            style={{ background: visual.accent }}
                            aria-hidden='true'
                          />
                          <Text className='personality-results__detail-insight-tag-text'>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  <Text className='personality-results__detail-insight-text'>{pullQuote}</Text>
                  {pullQuoteFooter && (
                    <Text className='personality-results__detail-insight-blend'>{pullQuoteFooter}</Text>
                  )}
                </View>
              )}

              {/* ── 图鉴词条 — the type-level portrait.
                  Second person stops here on purpose. Everything above is
                  evidence about this reader; this block describes the type, so
                  the pronoun shift is itself the signal that the register has
                  changed. It sits between "you" and other people's percentages
                  so the sheet reads 近景 → 中景 → 全景 → 装配. ── */}
              {portrait && (
                <View className='personality-results__detail-entry'>
                  <View className='personality-results__detail-entry-head'>
                    <Text className='personality-results__detail-section-label'>图鉴词条</Text>
                    {typeof archetypeRank === 'number' && archetypeRank > 0 && (
                      <Text className='personality-results__detail-entry-folio'>
                        #{String(archetypeRank).padStart(2, '0')}
                      </Text>
                    )}
                  </View>

                  {portrait.chapters.map((chapter, chapterIndex) => (
                    <View
                      key={`portrait-${chapter.title}`}
                      className='personality-results__detail-entry-chapter'
                    >
                      <View className='personality-results__detail-entry-chapter-head'>
                        <Text className='personality-results__detail-entry-chapter-index'>
                          {PORTRAIT_CHAPTER_NUMERALS[chapterIndex] ?? ''}
                        </Text>
                        <Text className='personality-results__detail-entry-chapter-title'>
                          {chapter.title}
                        </Text>
                      </View>
                      {chapter.paragraphs.map((paragraph, paragraphIndex) => (
                        <Text
                          key={`portrait-${chapter.title}-${paragraphIndex}`}
                          className='personality-results__detail-entry-chapter-para'
                        >
                          {paragraph}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              )}

              {/* ── 默契搭档 — horizontal scroll of mini partner cards ── */}
              {partnerData.length > 0 && (
                <View className='personality-results__detail-section'>
                  <View className='personality-results__detail-section-head'>
                    <Text className='personality-results__detail-section-label'>默契搭档</Text>
                  </View>
                  <ScrollView
                    className={`personality-results__detail-partner-scroll ${partnerData.length <= 2 ? 'personality-results__detail-partner-scroll--center' : ''}`}
                    scrollX
                    enhanced
                    showScrollbar={false}
                  >
                    <View
                      className={`personality-results__detail-partner-row ${partnerData.length <= 2 ? 'personality-results__detail-partner-row--center' : ''}`}
                    >
                      {partnerData.map((partner, index) => (
                        <View
                          key={partner.archetype}
                          className='personality-results__detail-partner'
                          style={{ borderColor: `${partner.chemistryColor}33` }}
                        >
                          {/* P2: archetype head art replaces the chemistry dot —
                              the art carries the "person" identity while the
                              tinted border + tier pill keep the chemistry
                              color. ArchetypeHead already falls back
                              local → CDN → initial letter, so a missing asset
                              never renders a broken image box. First sheet
                              open defers the fade until the slide-up completes
                              (+60ms stagger per card); re-opens render
                              instantly, same contract as the bubble sentences. */}
                          <View
                            className={`personality-results__detail-partner-art ${detailDeferEntrance ? 'personality-results__detail-partner-art--deferred' : ''}`}
                            style={
                              detailDeferEntrance
                                ? { animationDelay: `${DETAIL_SHEET_SLIDE_UP_MS + index * 60}ms` }
                                : undefined
                            }
                          >
                            <ArchetypeHead
                              archetype={partner.archetype}
                              size={72}
                              fallbackText={ARCHETYPE_BY_ID[partner.archetype]?.nameCn ?? partner.archetype}
                            />
                          </View>
                          <Text
                            className='personality-results__detail-partner-name'
                            style={{ color: partner.accent }}
                          >
                            {ARCHETYPE_BY_ID[partner.archetype]?.nameCn ?? partner.archetype}
                          </Text>
                          <Text
                            className='personality-results__detail-partner-tag'
                            style={{ color: partner.chemistryColor }}
                          >
                            {partner.chemistryLabel}
                          </Text>
                          <Text className='personality-results__detail-partner-score'>
                            合拍度 {partner.score}%
                          </Text>
                        </View>
                      ))}
                    </View>
                  </ScrollView>
                </View>
              )}
                </View>
              </ScrollView>
              {/* Top/bottom fade masks over the scroll viewport — plain Views
                  with a white-to-transparent gradient (no mask-image, which is
                  unreliable in WeChat). pointer-events: none so scroll passes. */}
              <View className='personality-results__detail-fade personality-results__detail-fade--top' />
              <View className='personality-results__detail-fade personality-results__detail-fade--bottom' />
            </View>

            {/* Footer bar — report link left, dismiss right, one hairline.
                Replaces the floating bordered report chip (which read as a
                disabled button) and the orphaned grey 收起 300rpx below the
                last section (which read as a dead zone). */}
            <View className='personality-results__detail-footer'>
              <View className='personality-results__detail-footer-meta'>
                {aigcLabelsEnabled && (hasReading || Boolean(pullQuote)) && shouldShowAIGCLabel(xiaoyueAnalysis?.meta?.aigc) && (
                  <AIContentReportButton
                    variant='text'
                    className='personality-results__detail-footer-report'
                    options={{
                      reason: '举报“人格测试结果解读”AI 生成内容',
                    }}
                  />
                )}
              </View>
              <View
                className='personality-results__detail-footer-close'
                onClick={handleCloseDetail}
                hoverClass='personality-results__detail-footer-close--active'
                role='button'
                aria-label='收起解读'
              >
                <Text className='personality-results__detail-footer-close-text'>收起</Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </>
  )
}
