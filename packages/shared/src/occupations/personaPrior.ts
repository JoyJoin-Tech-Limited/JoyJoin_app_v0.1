/**
 * Persona prior verdict — the gate that decides whether the product is allowed
 * to say anything at all.
 *
 * Design: docs/design/profession-persona-system-20261201.md §6.
 *
 * The measured assessment is the authority. A work-structure prior may only
 * speak when it is either close to the measurement (typical) or far from it
 * (difference). Everything in between is a grey zone and stays silent: a
 * half-confident sentence about someone's personality is worse than no
 * sentence.
 */
import {
  computeTraitPrior,
  type PersonaTrait,
} from './traitRules'
import {
  lookupWorkStructure,
  type WorkStructureLookupInput,
  type WorkStructureMatch,
} from './workStructure'

export type PersonaScores = Partial<Record<PersonaTrait, number | null>>

export type PersonaPriorInput = WorkStructureLookupInput & {
  scores?: PersonaScores | null
}

export type PersonaPriorSilentReason =
  | 'no_scores'
  | 'uncovered'
  | 'low_confidence'
  | 'grey_zone'
  | 'no_rule'

export type PersonaPriorVerdict =
  | {
      state: 'silent'
      reason: PersonaPriorSilentReason
      confidence: number
      matchedBy: WorkStructureMatch['matchedBy']
    }
  | {
      state: 'typical' | 'difference'
      trait: PersonaTrait
      priorScore: number
      userScore: number
      /** Absolute distance between the prior and the measured score. */
      divergence: number
      confidence: number
      matchedBy: WorkStructureMatch['matchedBy']
      structureBasis: string
    }

/** A trait may only be called atypical when the structure match is solid. */
export const DIFFERENCE_MIN_CONFIDENCE = 0.7
export const MIN_CONFIDENCE = 0.55
export const DIFFERENCE_THRESHOLD = 20
export const GREY_ZONE_THRESHOLD = 12

export function resolvePersonaPrior(input: PersonaPriorInput): PersonaPriorVerdict {
  const match = lookupWorkStructure(input)
  if (!match.structure) {
    return {
      state: 'silent',
      reason: 'uncovered',
      confidence: match.confidence,
      matchedBy: match.matchedBy,
    }
  }

  if (match.confidence < MIN_CONFIDENCE) {
    return {
      state: 'silent',
      reason: 'low_confidence',
      confidence: match.confidence,
      matchedBy: match.matchedBy,
    }
  }

  const scores = input.scores
  if (!scores) {
    return {
      state: 'silent',
      reason: 'no_scores',
      confidence: match.confidence,
      matchedBy: match.matchedBy,
    }
  }

  const prior = computeTraitPrior(match.structure)
  let best:
    | {
        trait: PersonaTrait
        priorScore: number
        userScore: number
        divergence: number
      }
    | null = null

  for (const [trait, priorScore] of Object.entries(prior.scores) as [
    PersonaTrait,
    number,
  ][]) {
    const userScore = scores[trait]
    if (typeof userScore !== 'number' || !Number.isFinite(userScore)) continue
    const divergence = Math.abs(userScore - priorScore)
    if (!best || divergence > best.divergence) {
      best = { trait, priorScore, userScore, divergence }
    }
  }

  if (!best) {
    return {
      state: 'silent',
      reason: 'no_scores',
      confidence: match.confidence,
      matchedBy: match.matchedBy,
    }
  }

  if (best.divergence >= DIFFERENCE_THRESHOLD) {
    if (match.confidence < DIFFERENCE_MIN_CONFIDENCE) {
      return {
        state: 'silent',
        reason: 'low_confidence',
        confidence: match.confidence,
        matchedBy: match.matchedBy,
      }
    }
    return {
      state: 'difference',
      ...best,
      confidence: match.confidence,
      matchedBy: match.matchedBy,
      structureBasis: match.structure.basis,
    }
  }

  if (best.divergence < GREY_ZONE_THRESHOLD) {
    return {
      state: 'typical',
      ...best,
      confidence: match.confidence,
      matchedBy: match.matchedBy,
      structureBasis: match.structure.basis,
    }
  }

  return {
    state: 'silent',
    reason: 'grey_zone',
    confidence: match.confidence,
    matchedBy: match.matchedBy,
  }
}
