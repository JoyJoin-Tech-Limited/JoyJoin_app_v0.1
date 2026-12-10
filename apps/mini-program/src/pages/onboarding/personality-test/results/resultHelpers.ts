
import { getErrorMessage } from '@shared/copy/errorBaselines'
import {
  ARCHETYPE_CANONICAL_ORDER,
  getArchetypeIndex,
  resolveArchetype,
} from '@shared/personality/archetypeNames'
import { getArchetypeSkills, type ArchetypeSkillSet } from '@shared/personality/archetypeSkills'
import { questionsV4 } from '@shared/personality/questionsV4'
import { READING_TRAIT_LABELS } from '@shared/personality/readingBeats'
import {
  hasAnonymousAssessmentResult,
  readAnonymousAssessmentAnswers,
  type AnonymousAssessmentResult,
  type AnonymousAssessmentSessionSnapshot,
  type AnonymousAssessmentTopMatch,
} from '../../../../lib/auth/anonymousOnboarding'

export type FlowStage = 'loading' | 'slot' | 'reveal' | 'bridge' | 'result' | 'error' | 'empty'
export type SlotPhase = 'anticipation' | 'spinning' | 'holding' | 'slowing' | 'nearMiss' | 'landed'
export type RevealPhase = 'silhouette' | 'fill' | 'sparkle'

export interface ResolvedResultState {
  sessionId: string
  completedAt?: string
  result: AnonymousAssessmentResult
  topMatches: AnonymousAssessmentTopMatch[]
}

export const ARCHETYPE_SEQUENCE = [...ARCHETYPE_CANONICAL_ORDER]

export interface CanvasImageCacheEntry {
  asset: string
  path: string
  width?: number
  height?: number
}

/**
 * Resolve the image used by poster canvases without allowing a path from a
 * previously displayed archetype to leak into the current result.
 */
export async function resolveCurrentCanvasImage(
  asset: string,
  candidates: string[],
  cached: CanvasImageCacheEntry | null,
  resolveImage: (options: { src: string }) => Promise<{ path?: string; width?: number; height?: number }>,
  timeoutMs = 5000,
): Promise<CanvasImageCacheEntry> {
  if (cached?.asset === asset && cached.path) return cached

  for (const candidate of candidates.filter(Boolean)) {
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined
    try {
      const info = await Promise.race([
        resolveImage({ src: candidate }),
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => reject(new Error(`Canvas image resolution timed out: ${candidate}`)), timeoutMs)
        }),
      ])
      if (info.path) {
        return {
          asset,
          path: info.path,
          ...(info.width && info.height ? { width: info.width, height: info.height } : {}),
        }
      }
    } catch {
      // Try the next same-archetype format/source.
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle)
    }
  }

  throw new Error(`Unable to resolve canvas image for archetype: ${asset}`)
}

// Labels come from the shared reading contract so the six-cell grid, the prose
// and the share cards can never name the same axis differently (the server used
// to say 情绪稳定性 / 外向性 / 正能量性 for the same three rows).
export const TRAIT_LABELS: Array<{ key: string; label: string }> = [
  { key: 'A', label: READING_TRAIT_LABELS.affinity },
  { key: 'O', label: READING_TRAIT_LABELS.openness },
  { key: 'C', label: READING_TRAIT_LABELS.conscientiousness },
  { key: 'E', label: READING_TRAIT_LABELS.emotionalStability },
  { key: 'X', label: READING_TRAIT_LABELS.extraversion },
  { key: 'P', label: READING_TRAIT_LABELS.positivity },
]

/**
 * Centralized animation timing profile.
 * All timing constants are consolidated here for easy tuning and A/B testing.
 * Override via env or query param: `?animationProfile=fast`
 */
export interface AnimationProfile {
  slotAnticipationMs: number
  slotSpinMs: number
  slotSpinIntervalMs: number
  slotHoldIntervalMs: number
  slotSlowStepDelays: number[]
  slotNearMissMs: number
  slotNearMissProbability: number
  /**
   * F1 blend reframe (2026-07-19 satisfaction audit): 'blend' overshoots onto the
   * user's secondary archetype — "almost you" instead of a random neighbour.
   * 'random' retains the legacy neighbour-overshoot for rollback.
   */
  slotNearMissMode: 'blend' | 'random'
  slotRevealPauseMs: number
  revealSilhouetteMs: number
  revealFillMs: number
  revealGlowMs: number
  bridgeMs: number
  slowNetworkMs: number
  flowSafetyTimeoutMs: number
}

const DEFAULT_PROFILE: AnimationProfile = {
  slotAnticipationMs: 900,
  slotSpinMs: 2500,
  slotSpinIntervalMs: 120,
  slotHoldIntervalMs: 180,
  slotSlowStepDelays: [80, 130, 180, 230, 280, 330, 380, 430, 480, 530],
  slotNearMissMs: 360,
  slotNearMissProbability: 0.3,
  slotNearMissMode: 'blend',
  slotRevealPauseMs: 280,
  revealSilhouetteMs: 520,
  revealFillMs: 760,
  revealGlowMs: 500,
  bridgeMs: 300,
  slowNetworkMs: 3200,
  flowSafetyTimeoutMs: 16000,
}

const FAST_PROFILE: AnimationProfile = {
  ...DEFAULT_PROFILE,
  slotSpinMs: 1800,
  revealSilhouetteMs: 350,
  revealFillMs: 450,
  revealGlowMs: 300,
  bridgeMs: 150,
}

const DRAMATIC_PROFILE: AnimationProfile = {
  ...DEFAULT_PROFILE,
  slotAnticipationMs: 1400,
  slotSpinMs: 3600,
  slotSpinIntervalMs: 150,
  slotHoldIntervalMs: 240,
  slotSlowStepDelays: [120, 180, 240, 300, 360, 420, 480, 540, 600, 660],
  slotNearMissMs: 520,
  slotRevealPauseMs: 400,
  revealSilhouetteMs: 700,
  revealFillMs: 1000,
  revealGlowMs: 680,
  bridgeMs: 450,
  flowSafetyTimeoutMs: 18000,
}

export type AnimationProfileName = 'baseline' | 'fast' | 'dramatic'

const PROFILE_BY_NAME: Record<AnimationProfileName, AnimationProfile> = {
  baseline: DEFAULT_PROFILE,
  fast: FAST_PROFILE,
  dramatic: DRAMATIC_PROFILE,
}

/**
 * Resolve the slot animation timing profile.
 *
 * Precedence (K3 Phase 1+, 2026-08-01):
 *  1. Web-sandbox query param `?animationProfile=` (design-audit:intentional —
 *     mini-program has no `window`, so this branch never runs in production).
 *  2. `profileName` — server-selected via the `personalitySlotProfileFast` /
 *     `personalitySlotProfileDramatic` feature flags (dramatic wins, both
 *     false = baseline).
 *  3. Baseline default.
 */
export function getAnimationProfile(profileName: AnimationProfileName = 'baseline'): AnimationProfile {
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href) // design-audit:intentional — web sandbox only; mini-program skips this branch
    const sandboxName = url.searchParams.get('animationProfile')
    if (sandboxName === 'fast' || sandboxName === 'dramatic') {
      return PROFILE_BY_NAME[sandboxName]
    }
  }
  return PROFILE_BY_NAME[profileName]
}

/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const SLOT_ANTICIPATION_MS = DEFAULT_PROFILE.slotAnticipationMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const SLOT_SPIN_MS = DEFAULT_PROFILE.slotSpinMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const SLOT_NEAR_MISS_MS = DEFAULT_PROFILE.slotNearMissMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const SLOT_REVEAL_PAUSE_MS = DEFAULT_PROFILE.slotRevealPauseMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const SLOT_SPIN_INTERVAL_MS = DEFAULT_PROFILE.slotSpinIntervalMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const SLOT_HOLD_INTERVAL_MS = DEFAULT_PROFILE.slotHoldIntervalMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const SLOT_SLOW_STEP_DELAYS = DEFAULT_PROFILE.slotSlowStepDelays
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const RESULT_SLOW_NETWORK_MS = DEFAULT_PROFILE.slowNetworkMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const FLOW_SAFETY_TIMEOUT_MS = DEFAULT_PROFILE.flowSafetyTimeoutMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const REVEAL_SILHOUETTE_MS = DEFAULT_PROFILE.revealSilhouetteMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const REVEAL_FILL_MS = DEFAULT_PROFILE.revealFillMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const REVEAL_SPARKLE_MS = DEFAULT_PROFILE.revealGlowMs
/** @deprecated Use AnimationProfile via getAnimationProfile() */
export const RESULT_BRIDGE_MS = DEFAULT_PROFILE.bridgeMs
export const GENERIC_API_ERROR_PREFIX = 'Request failed with status'

export function waitFor(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/** Max echo whispers rotated during the spin (2026-07-19 PM spec). */
export const ECHO_WHISPER_MAX = 3
/** Answers shorter than this are skipped as whispers (too trivial to quote). */
export const ECHO_WHISPER_MIN_CHARS = 4
/** Spin steps between whisper rotations (7 × 120ms ≈ 840ms). */
export const ECHO_WHISPER_ROTATE_STEPS = 7

/**
 * Slice 3 (2026-07-19): answer-echo whispers for the spin phase.
 * Maps locally stored anonymous answers back to their option texts so the slot
 * can quote the user ("你说过「…」") — proof of analysis, not chance.
 * Returns up to ECHO_WHISPER_MAX unique texts; empty for authenticated users
 * (their answers are not stored locally).
 */
export function buildEchoWhispers(): string[] {
  const answers = readAnonymousAssessmentAnswers()
  if (!Array.isArray(answers) || answers.length === 0) return []
  const whispers: string[] = []
  for (const answer of answers.slice(-8)) {
    const question = questionsV4.find((q) => q.id === answer.questionId)
    const optionText = trimSentence(
      question?.options?.find((o) => o.value === answer.selectedOption)?.text ?? '',
    )
    if (optionText.length >= ECHO_WHISPER_MIN_CHARS && !whispers.includes(optionText)) {
      whispers.push(optionText)
      if (whispers.length >= ECHO_WHISPER_MAX) break
    }
  }
  return whispers
}

export function trimSentence(text: string | undefined): string {
  return (text ?? '').replace(/[。！!？?]+$/g, '').trim()
}

export function buildShareLine(archetype: string, tagline: string, summary: string): string {
  const detail = trimSentence(tagline) || trimSentence(summary)
  if (!detail) {
    return `在 JoyJoin 解锁了 ${archetype} 聚会气场，来看看你的。`
  }

  return `${archetype}：${detail}。`
}

/**
 * Share title for the WeChat card. The only JoyJoin copy a non-user ever reads,
 * so it is chosen from the archetype's `shareTitles` and rotated per user per
 * day: same archetype, different people, different line. `seed` is expected to
 * be `${userId}:${YYYY-MM-DD}` — deterministic, so the title does not flicker
 * between renders or between the chat card and the timeline card.
 *
 * Falls back to the pre-2026-12-09 formula when the archetype is unknown (a
 * renamed label, a legacy snapshot) so the share path never breaks on copy.
 */
export function buildShareTitle(
  archetype: string,
  tagline: string,
  titles: string[] = [],
  seed = '',
): string {
  if (titles.length > 0) {
    let hash = 0
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
    }
    return titles[hash % titles.length]
  }

  const detail = trimSentence(tagline)
  if (!detail) {
    return `我在 JoyJoin 解锁了 ${archetype}`
  }

  return `${archetype}已解锁：${detail}`
}

export function resolveResultErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message && !error.message.startsWith(GENERIC_API_ERROR_PREFIX)) {
    return error.message
  }

  return getErrorMessage('sync-failed')
}

const traitKeyAliases: Record<string, readonly string[]> = {
  A: ['A', 'affinity'],
  O: ['O', 'openness'],
  C: ['C', 'conscientiousness'],
  E: ['E', 'emotionalStability'],
  X: ['X', 'extraversion'],
  P: ['P', 'positivity'],
}

export function getTraitEntries(
  result: AnonymousAssessmentResult | null | undefined,
): Array<{ key: string; label: string; value: number }> {
  const traitScores = result?.traitScores ?? {}

  return TRAIT_LABELS.flatMap(({ key, label }) => {
    // The V4 results payload ships long-form keys (`affinity`, `openness`, …)
    // while older payloads and the assessment session use ACOEXP letters.
    // They are the same six numbers; read either, or the whole scorecard
    // silently disappears (2026-12-01).
    const rawValue = (traitKeyAliases[key] ?? [key])
      .map((alias) => traitScores[alias])
      .find((value): value is number => typeof value === 'number' && Number.isFinite(value))

    if (typeof rawValue !== 'number') return []

    return [{
      key,
      label,
      value: Math.max(0, Math.min(Math.round(rawValue), 100)),
    }]
  })
}

/** Segments in the six-dimension track on the 气场精读 cover. */
// G12 (2026-12-02): ten segments read as instrumentation, not meaning. Five
// steps still let the boundary segment stay fractional, so the numeral and the
// track cannot disagree.
export const TRAIT_TRACK_SEGMENTS = 5

export interface TraitTrackFill {
  /** Whole segments that fill completely. */
  filledSteps: number
  /** Percent fill of the next segment — the partial step. */
  boundaryPercent: number
}

/**
 * Maps a 0–100 trait score onto the five-step track.
 *
 * The boundary step fills fractionally so the bar never disagrees with the
 * numeral: 39 must not draw as one full segment (20). The honesty rule sits
 * here, not in JSX, so it can be tested at the edges (2026-12-01).
 */
export function computeTraitTrackFill(value: number): TraitTrackFill {
  if (!Number.isFinite(value)) return { filledSteps: 0, boundaryPercent: 0 }

  const clamped = Math.max(0, Math.min(100, value))
  const filledSteps = Math.min(TRAIT_TRACK_SEGMENTS, Math.floor(clamped / (100 / TRAIT_TRACK_SEGMENTS)))
  const remainder = clamped % (100 / TRAIT_TRACK_SEGMENTS)

  return {
    filledSteps,
    // At 5/5 there is no next step to fill; a leftover 0% segment would
    // reserve a fully-empty track cell after a full bar.
    boundaryPercent:
      filledSteps >= TRAIT_TRACK_SEGMENTS
        ? 0
        : Math.round(remainder * TRAIT_TRACK_SEGMENTS),
  }
}

export function getTopMatches(
  result: AnonymousAssessmentResult | null | undefined,
  storedMatches: AnonymousAssessmentTopMatch[] | null | undefined,
): AnonymousAssessmentTopMatch[] {
  if (Array.isArray(storedMatches) && storedMatches.length > 0) {
    return storedMatches
  }

  return Array.isArray(result?.topMatches) ? result.topMatches : []
}

export interface AuthUserResultSource {
  id?: string | number | null
  archetype?: string | null
  primaryArchetype?: string | null
  secondaryArchetype?: string | null
  completedAt?: string | null
  traitScores?: AnonymousAssessmentResult['traitScores'] | null
  topMatches?: AnonymousAssessmentTopMatch[] | null
  topArchetypes?: AnonymousAssessmentTopMatch[] | null
  archetypeConfidence?: number | null
  isDecisive?: boolean | null
}

function resolveAuthResultArchetype(user: AuthUserResultSource | null | undefined): string | null {
  const primaryArchetype = typeof user?.primaryArchetype === 'string' ? user.primaryArchetype.trim() : ''
  if (primaryArchetype) return resolveArchetype(primaryArchetype)?.id ?? primaryArchetype

  const legacyArchetype = typeof user?.archetype === 'string' ? user.archetype.trim() : ''
  if (legacyArchetype) return resolveArchetype(legacyArchetype)?.id ?? legacyArchetype

  return null
}

/**
 * Build a displayable fallback from genuine auth fields only. An archetype on
 * the profile proves identity, not a perfect match, so missing assessment data
 * stays absent instead of becoming synthetic scores or a decisive claim.
 */
export function buildAuthUserResultState(
  user: AuthUserResultSource | null | undefined,
): ResolvedResultState | null {
  const archetype = resolveAuthResultArchetype(user)
  if (!archetype) return null

  const topMatches = Array.isArray(user?.topArchetypes) && user.topArchetypes.length > 0
    ? user.topArchetypes
    : Array.isArray(user?.topMatches)
      ? user.topMatches
      : []
  const archetypeConfidence = typeof user?.archetypeConfidence === 'number'
    && Number.isFinite(user.archetypeConfidence)
    ? user.archetypeConfidence
    : undefined

  return {
    sessionId: `profile-${user?.id ?? archetype}`,
    completedAt: user?.completedAt ?? new Date().toISOString(),
    result: {
      primaryArchetype: archetype,
      secondaryArchetype: user?.secondaryArchetype ?? undefined,
      traitScores: user?.traitScores ?? {},
      topMatches,
      archetypeConfidence,
      isDecisive: typeof user?.isDecisive === 'boolean' ? user.isDecisive : undefined,
    },
    topMatches,
  }
}

export interface ResultCardComposition {
  skillSet: ArchetypeSkillSet | undefined
  archetypeRank: number | undefined
  serialNumber: string | undefined
}

/**
 * Compose optional card metadata only from genuine sources. In particular, an
 * auth-only revisit has no anonymous session serial, and an unrecognized
 * archetype has neither canonical skills nor rank.
 */
export function buildResultCardComposition({
  archetype,
  sessionId,
}: {
  archetype?: string | null
  sessionId?: string | null
}): ResultCardComposition {
  const normalizedSessionId = typeof sessionId === 'string' ? sessionId.trim() : ''
  let serialNumber: string | undefined
  if (normalizedSessionId) {
    let hash = 0
    for (let i = 0; i < normalizedSessionId.length; i++) {
      hash = ((hash << 5) - hash + normalizedSessionId.charCodeAt(i)) | 0
    }
    serialNumber = `#${Math.abs(hash) % 90000 + 10000}`
  }

  return {
    skillSet: archetype ? getArchetypeSkills(archetype) : undefined,
    archetypeRank: archetype ? (getArchetypeIndex(archetype) ?? undefined) : undefined,
    serialNumber,
  }
}

export function getVisibleReelItems(currentIndex: number): string[] {
  const length = ARCHETYPE_SEQUENCE.length
  const previousIndex = (currentIndex - 1 + length) % length
  const nextIndex = (currentIndex + 1) % length
  return [
    ARCHETYPE_SEQUENCE[previousIndex] ?? ARCHETYPE_SEQUENCE[0],
    ARCHETYPE_SEQUENCE[currentIndex] ?? ARCHETYPE_SEQUENCE[0],
    ARCHETYPE_SEQUENCE[nextIndex] ?? ARCHETYPE_SEQUENCE[0],
  ]
}

/**
 * Re-map raw matcher scores (often 0-100, but can cluster low) to a
 * user-facing 18-100 scale so the metric never reads insultingly low.
 * Preserves rank order and makes the number feel meaningful rather than
 * algorithmically raw.
 */
export function normalizeMatchScore(raw: number): number {
  if (!Number.isFinite(raw)) return 0
  const pct = raw > 1 ? raw : raw * 100
  return Math.max(18, Math.min(100, Math.round(pct * 0.72 + 28)))
}

export interface TypicalityLabel {
  /** Semantic prefix (典型 / 非典型 / 混合型). */
  prefix: string
  /** Archetype display name rendered in brand/accent colour. */
  name: string
  /** Contrast-safe archetype accent colour for text on light backgrounds. */
  accent: string
}

/**
 * Build a user-facing typicality label that avoids misleading raw scores.
 * - Decisive match  → "典型[archetype]"
 * - Non-decisive    → "非典型[archetype]"
 * - Missing data    → undefined
 *
 * The archetype name is returned separately so callers can render it in the
 * archetype's branded accent colour with no separator space. Use
 * `accentText` (contrast-safe) rather than the raw `accent` so the label
 * remains readable on light card backgrounds.
 */
export function buildTypicalityLabel(
  isDecisive: boolean | undefined,
  archetypeName: string,
  accentText: string,
): TypicalityLabel | undefined {
  if (typeof isDecisive !== 'boolean' || !archetypeName) return undefined
  const prefix = isDecisive ? '典型' : '非典型'
  return { prefix, name: archetypeName, accent: accentText }
}

export interface ReadingSummary {
  title: string
  signature?: string
}

/**
 * One picturable moment per archetype. This is the strip's second line; the
 * six-axis numbers stay in the bars and their caption, so the sentence never
 * has to translate a score into a degree word.
 */
export const READING_SIGNATURES: Record<string, string> = {
  corgi: '人一多，你通常是先开口的那个。',
  rooster: '有人不太说话，你会给他留一个能接的话头。',
  hamster_praise: '你夸人不说“厉害”，你会说出对方具体哪里好。',
  fox: '一条街走下来，你会记住那家没挂招牌的店。',
  dolphin_calm: '别人急起来的时候，你说话还是原来的速度。',
  spider: '谁和谁熟、谁和谁别扭，你坐一会儿就看出来。',
  koala: '聊着聊着，对方会把没跟别人讲的事讲给你听。',
  octopus: '你接话会跳到别处，过两分钟又绕回原点。',
  owl: '问题抛过来，你会先停一下，再开口。',
  elephant: '场面一乱，大家会先看向你。',
  turtle: '新场合里，你习惯先看一圈，再决定坐到哪。',
  cat: '你到了，先不出声，等找到舒服的位置再开口。',
}

/**
 * The one line that survives a failed model call: who the reader is, in plain
 * language, plus one moment they can recognize. The prose reading can be
 * absent, late, or fall back to curated copy — this cannot.
 */
export function buildReadingSummary(
  archetypeName: string,
  typicalityLabel: Pick<TypicalityLabel, 'prefix' | 'name'> | undefined,
  signature?: string,
): ReadingSummary {
  const name = typicalityLabel ? `${typicalityLabel.prefix}${typicalityLabel.name}` : archetypeName
  const title = `你是${name}。`
  const trimmed = signature?.trim()
  return trimmed ? { title, signature: trimmed } : { title }
}

/**
 * Keep the six-axis numbers as data: a quiet caption under the bars, never a
 * sentence that asks a score to mean a personality.
 */
export function buildTraitCaption(
  traitEntries: Array<{ label: string; value: number }>,
): string | undefined {
  if (traitEntries.length < 2) return undefined
  const ranked = [...traitEntries].sort((left, right) => right.value - left.value)
  const highest = ranked[0]?.value
  const lowest = ranked[ranked.length - 1]?.value
  if (highest === undefined || lowest === undefined) return undefined
  if (highest - lowest < 10) return '六维比较均衡'

  const leaders = ranked.filter((entry) => entry.value === highest).slice(0, 2)
  const laggard = ranked.find((entry) => entry.value === lowest)
  if (!laggard || leaders.length === 0) return undefined

  return `最高：${leaders.map((entry) => entry.label).join('、')} · 最低：${laggard.label}`
}

/**
 * Keep the two-column skill cards readable. The 22rpx tile fits about nine
 * characters per line, so an 11-character effect without a break renders as
 * 9+2 (`来。` on its own line). Break at the natural comma as soon as the
 * effect stops fitting one line instead of shrinking the approved copy.
 */
export function splitSkillEffect(effect: string): string {
  if (effect.length <= 9 || effect.includes('\n')) return effect
  const commaIndex = effect.indexOf('，')
  if (commaIndex <= 0 || commaIndex >= effect.length - 1) return effect
  return `${effect.slice(0, commaIndex + 1)}\n${effect.slice(commaIndex + 1)}`
}

/**
 * The collectible card's tagline column fits ~11 characters at 24rpx. Longer
 * taglines (two are 12, four are 13) wrap with a single-character widow, so
 * split them into two balanced lines. Short taglines stay on one line.
 */
export function formatCardTagline(tagline: string): string {
  const text = tagline.trim()
  // Only the 12–14 character band widows at the card's column width. Longer
  // fallback descriptions should wrap naturally, never at a hard midpoint.
  if (text.length < 12 || text.length > 14 || text.includes('\n')) return text
  const breakAt = Math.ceil(text.length / 2)
  return `${text.slice(0, breakAt)}\n${text.slice(breakAt)}`
}

/**
 * 默契搭档 must never list the viewer as their own partner. `topMatches` is a
 * similarity ranking whose first entry is always the primary archetype, so
 * filter self before capping the horizontal strip.
 */
export function selectPartnerMatches<T extends { archetype: string }>(
  matches: readonly T[],
  selfArchetype: string | null | undefined,
): T[] {
  const partners = selfArchetype
    ? matches.filter((match) => match.archetype !== selfArchetype)
    : [...matches]
  return partners.slice(0, 4)
}

/**
 * Deterministic near-miss based on sessionId hash.
 * Replaces Math.random() for reproducibility and analytics.
 * Probability capped at 30% to reduce casino-feel manipulation.
 */
export function shouldNearMiss(sessionId: string | undefined, probability = 0.3): boolean {
  if (!sessionId) return false
  let hash = 0
  for (let i = 0; i < sessionId.length; i++) {
    hash = ((hash << 5) - hash + sessionId.charCodeAt(i)) | 0
  }
  return (Math.abs(hash) % 100) < Math.round(probability * 100)
}

export function buildResolvedResultState(
  snapshot: AnonymousAssessmentSessionSnapshot | null,
): ResolvedResultState | null {
  if (!snapshot?.sessionId || !snapshot.result || !hasAnonymousAssessmentResult(snapshot)) {
    return null
  }

  return {
    sessionId: snapshot.sessionId,
    completedAt: snapshot.completedAt,
    result: snapshot.result,
    topMatches: getTopMatches(snapshot.result, snapshot.topArchetypes),
  }
}
