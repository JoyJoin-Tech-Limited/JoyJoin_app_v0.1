import type { ApiTransport } from './core.js'
import type { OnboardingNextStep } from '../onboarding.js'
import {
  buildCustomInterestSlug,
  CUSTOM_INTEREST_TOPIC_PREFIX,
  findInterestByLabel,
  getInterestById,
  INTEREST_HEAT_BY_LEVEL,
  isCustomInterestTopicId,
  isMacroCategory,
  MACRO_CATEGORY_LABELS,
  normalizeInterestLabel,
  parseCustomInterestTopicId,
  validateInterestIds,
  type InterestLevel,
  type MacroCategory,
} from '../interests.js'

export interface EssentialDataPayload {
  displayName?: string
  gender?: string
  birthYear?: number
  birthdate?: string
  currentCity?: string
  hometownRegionCity?: string
  relationshipStatus?: string
  educationLevel?: string
  occupationId?: string
  /** Canonical life stage. Prefer this over workMode for new writes. */
  lifeStage?: string
  /** @deprecated Use lifeStage instead. Kept for one-release read-only fallback. */
  workMode?: string
  intent?: string[]
  /** One-line social signature / bio (≤100 chars). */
  bio?: string
  /** Custom avatar URL override; null clears any previous override. */
  profileImageUrl?: string | null
  [key: string]: unknown
}

export function submitEssentialData(
  api: ApiTransport,
  data: EssentialDataPayload
): Promise<{ success: boolean; nextStep?: OnboardingNextStep }> {
  const { birthYear, birthdate, ...rest } = data
  return api<{ success: boolean; nextStep?: OnboardingNextStep }>({
    path: '/api/profile',
    method: 'PATCH',
    data: {
      ...rest,
      ...(birthdate ? { birthdate } : birthYear ? { birthdate: `${birthYear}-01-01` } : {}),
    },
  })
}

export type InterestSelectionLevel = InterestLevel

export interface InterestSelectionDraft {
  topicId: string
  level?: InterestSelectionLevel
  /**
   * Custom-interest display label. Only used when the topic is not in the
   * taxonomy; the server re-derives every persisted field from it.
   */
  customLabel?: string
  /** Custom-interest category chosen by the user. */
  customCategoryId?: MacroCategory
}

export interface StructuredInterestSelection {
  topicId: string
  emoji: string
  label: string
  fullName: string
  category: string
  categoryId: MacroCategory
  level: InterestSelectionLevel
  heat: 3 | 10 | 25
}

export interface StructuredInterestTopPriority {
  topicId: string
  label: string
  heat: 25
}

export interface StructuredInterestsPayload {
  totalHeat: number
  totalSelections: number
  categoryHeat: Record<string, number>
  selections: StructuredInterestSelection[]
  topPriorities?: StructuredInterestTopPriority[]
}

export interface InterestsPayload {
  interests: StructuredInterestsPayload
}

export type InterestsPayloadInput =
  | InterestsPayload
  | { interests: StructuredInterestsPayload | string[] | InterestSelectionDraft[] }
  | string[]
  | InterestSelectionDraft[]

const food_emoji = '🍜'
const play_emoji = '🎮'
const sports_emoji = '🌿'
const culture_emoji = '🎭'
const life_emoji = '🏠'
const growth_emoji = '💡'
const default_interest_emoji = '✨'

export const INTEREST_CATEGORY_EMOJIS: Record<MacroCategory, string> = {
  food: food_emoji,
  play: play_emoji,
  sports: sports_emoji,
  culture: culture_emoji,
  life: life_emoji,
  growth: growth_emoji,
}

function normalizeInterestSelectionLevel(level: unknown): InterestSelectionLevel {
  return level === 2 || level === 3 ? level : 1
}

function isStructuredInterestsPayload(value: unknown): value is StructuredInterestsPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  const payload = value as Partial<StructuredInterestsPayload>
  return (
    typeof payload.totalHeat === 'number' &&
    typeof payload.totalSelections === 'number' &&
    Array.isArray(payload.selections) &&
    typeof payload.categoryHeat === 'object' &&
    payload.categoryHeat !== null &&
    !Array.isArray(payload.categoryHeat)
  )
}

interface NormalizedInterestDraft {
  topicId: string
  level: InterestSelectionLevel
  customLabel?: string
  customCategoryId?: MacroCategory
}

function normalizeInterestDraft(item: string | InterestSelectionDraft): NormalizedInterestDraft | null {
  const rawTopicId = typeof item === 'string' ? item : item.topicId
  if (typeof rawTopicId !== 'string' || rawTopicId.trim() === '') {
    return null
  }

  const level = normalizeInterestSelectionLevel(typeof item === 'string' ? 1 : item.level)
  const providedTopicId = rawTopicId.trim()
  const customLabel = typeof item === 'string' ? undefined : item.customLabel
  const customCategoryId = typeof item === 'string' ? undefined : item.customCategoryId
  const parsedCustom = parseCustomInterestTopicId(providedTopicId)

  // A label that resolves to the taxonomy always wins, even when the caller
  // started from a custom id. This is the 涮锅 → hotpot guarantee.
  if (parsedCustom || customLabel !== undefined) {
    const labelSource = customLabel ?? parsedCustom?.label
    if (!labelSource) return null

    const taxonomyMatch = findInterestByLabel(labelSource)
    if (taxonomyMatch) {
      return { topicId: taxonomyMatch.id, level }
    }

    const label = normalizeInterestLabel(labelSource)
    const slug = buildCustomInterestSlug(label)
    if (!slug || !isMacroCategory(customCategoryId)) {
      return null
    }

    return {
      topicId: `${CUSTOM_INTEREST_TOPIC_PREFIX}${slug}`,
      level,
      customLabel: label,
      customCategoryId,
    }
  }

  return { topicId: providedTopicId, level }
}

export function buildStructuredInterestsPayload(
  input: Array<string | InterestSelectionDraft>
): StructuredInterestsPayload {
  const drafts = new Map<string, NormalizedInterestDraft>()

  for (const item of input) {
    const draft = normalizeInterestDraft(item)
    if (!draft) continue

    const current = drafts.get(draft.topicId)
    if (!current) {
      drafts.set(draft.topicId, draft)
      continue
    }

    current.level = Math.max(current.level, draft.level) as InterestSelectionLevel
    if (!current.customLabel && draft.customLabel) {
      current.customLabel = draft.customLabel
    }
    if (!current.customCategoryId && draft.customCategoryId) {
      current.customCategoryId = draft.customCategoryId
    }
  }

  const taxonomyIds = Array.from(drafts.values())
    .filter((draft) => !isCustomInterestTopicId(draft.topicId))
    .map((draft) => draft.topicId)
  const validTaxonomyIds = new Set(validateInterestIds(taxonomyIds).valid)

  const selections: StructuredInterestSelection[] = []
  for (const draft of drafts.values()) {
    const level = draft.level
    const heat = INTEREST_HEAT_BY_LEVEL[level]

    if (isCustomInterestTopicId(draft.topicId)) {
      if (!draft.customLabel || !draft.customCategoryId) continue
      const categoryLabel =
        MACRO_CATEGORY_LABELS[draft.customCategoryId] ?? draft.customCategoryId
      selections.push({
        topicId: draft.topicId,
        emoji: INTEREST_CATEGORY_EMOJIS[draft.customCategoryId] ?? default_interest_emoji,
        label: draft.customLabel,
        fullName: `${categoryLabel} · ${draft.customLabel}`,
        category: categoryLabel,
        categoryId: draft.customCategoryId,
        level,
        heat,
      })
      continue
    }

    if (!validTaxonomyIds.has(draft.topicId)) continue
    const definition = getInterestById(draft.topicId)
    if (!definition) continue
    const categoryLabel = MACRO_CATEGORY_LABELS[definition.macroCategory] ?? definition.macroCategory
    selections.push({
      topicId: draft.topicId,
      emoji: INTEREST_CATEGORY_EMOJIS[definition.macroCategory] ?? default_interest_emoji,
      label: definition.label,
      fullName: `${categoryLabel} · ${definition.label}`,
      category: categoryLabel,
      categoryId: definition.macroCategory,
      level,
      heat,
    })
  }

  const categoryHeat = selections.reduce<Record<string, number>>((acc, selection) => {
    acc[selection.categoryId] = (acc[selection.categoryId] ?? 0) + selection.heat
    return acc
  }, {})

  const totalHeat = selections.reduce((sum, selection) => sum + selection.heat, 0)
  const topPriorities = selections
    .filter((selection) => selection.level === 3)
    .map((selection) => ({
      topicId: selection.topicId,
      label: selection.label,
      heat: 25 as const,
    }))

  return {
    totalHeat,
    totalSelections: selections.length,
    categoryHeat,
    selections,
    ...(topPriorities.length > 0 ? { topPriorities } : {}),
  }
}

function normalizeInterestsPayloadInput(data: InterestsPayloadInput): InterestsPayload {
  if (Array.isArray(data)) {
    return {
      interests: buildStructuredInterestsPayload(data),
    }
  }

  if (data && typeof data === 'object' && 'interests' in data) {
    const interests = data.interests as unknown

    if (Array.isArray(interests)) {
      return {
        interests: buildStructuredInterestsPayload(interests as Array<string | InterestSelectionDraft>),
      }
    }

    if (isStructuredInterestsPayload(interests)) {
      return { interests }
    }
  }

  throw new Error('Invalid interests payload')
}

export function submitInterests(
  api: ApiTransport,
  data: InterestsPayloadInput
): Promise<{ success: boolean; nextStep?: OnboardingNextStep | null }> {
  return api<{ success: boolean; nextStep?: OnboardingNextStep | null }>({
    path: '/api/user/interests',
    method: 'POST',
    data: normalizeInterestsPayloadInput(data),
  })
}

export function completeProfileReview(
  api: ApiTransport,
  bio?: string,
): Promise<{ success: boolean; nextStep?: OnboardingNextStep | null }> {
  return api<{ success: boolean; nextStep?: OnboardingNextStep | null }>({
    path: '/api/profile-review/complete',
    method: 'POST',
    data: bio !== undefined ? { bio } : undefined,
  })
}
