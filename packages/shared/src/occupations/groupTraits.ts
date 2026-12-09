/**
 * Group trait lines — 「这一行的人普遍怎样」, never 「你怎样」.
 *
 * Design: docs/design/profession-persona-system-20261201.md §5, revised
 * 2026-12-08. The profession card states two things, both about the trade and
 * neither about the reader: 工作要求 (`WorkStructure.basis`, hand-written) and
 * 群体特质 (this module). The person-level comparison stays on the entry card,
 * where measured scores exist.
 *
 * Mutual exclusivity here is STRUCTURAL, not editorial — three rules:
 *
 *  1. A trait speaks at most once. Ranking is per trait, never per dimension,
 *     so `novelty` and `ambiguity` cannot both produce a sentence about
 *     openness the way a naive top-N-over-dimensions would.
 *  2. Two traits that describe the same behavioural domain collapse to the
 *     stronger one. A coordination-heavy *and* persuasion-heavy job gets one
 *     sentence about dealing with people, not two.
 *  3. A trait whose prior lands in the 40–60 dead zone says nothing, and the
 *     list is allowed to be shorter than three. Padding to a fixed count is the
 *     only real source of overlap.
 *
 * Ranking uses the UNNORMALISED evidence `|Σ w × centered|` rather than the
 * prior's distance from 50. Reason: `computeTraitPrior` divides by `Σ|w|` per
 * trait, so a single-rule trait saturates the whole 0–100 range regardless of
 * how weak its rule is (emotionalStability has one −0.35 rule and lands at 10
 * for a high-stakes job). Distance-from-50 would then let the thinnest evidence
 * outrank everything. Evidence weight keeps the ordering honest without
 * touching the prior maths that the entry card depends on.
 */
import type { WorkStructure, WorkStructureDim } from './workStructure'
import { TRAIT_RULES, computeTraitPrior, type PersonaTrait } from './traitRules'
import { TYPICAL_COPY } from './personaCopy'
import {
  resolveTraitLabelRow,
  type GroupTraitLabelKind,
} from './groupTraitLabels'

/** Coarse behavioural domains. One sentence per domain, at most. */
export type GroupTraitDomain = 'work' | 'unknown' | 'people' | 'pressure' | 'mood'

const DOMAIN_BY_TRAIT: Record<PersonaTrait, GroupTraitDomain> = {
  conscientiousness: 'work',
  openness: 'unknown',
  affinity: 'people',
  extraversion: 'people',
  emotionalStability: 'pressure',
  // Never reachable today (no rule produces a positivity prior) — kept so the
  // mapping stays total and a future rule cannot silently collide with E.
  positivity: 'mood',
}

export const MAX_GROUP_TRAITS = 3
export const GROUP_TRAIT_HIGH_BAND = 60
export const GROUP_TRAIT_LOW_BAND = 40

export type GroupTraitLine = {
  trait: PersonaTrait
  domain: GroupTraitDomain
  band: 'high' | 'low'
  /** 0-100, the same scale as the result screen. Never rendered as a number. */
  score: number
  line: string
  /** Which work-structure dimensions produced the claim — audit trail. */
  dims: WorkStructureDim[]
}

type Candidate = GroupTraitLine & {
  /** `|Σ w × centered|` — ordering only, never shown. */
  strength: number
}

function dimsForTrait(trait: PersonaTrait): WorkStructureDim[] {
  return TRAIT_RULES.filter((rule) => rule.trait === trait).map((rule) => rule.dim)
}

function strengthForTrait(structure: WorkStructure, trait: PersonaTrait): number {
  let sum = 0
  for (const rule of TRAIT_RULES) {
    if (rule.trait !== trait) continue
    sum += rule.weight * ((structure[rule.dim] - 0.5) * 2)
  }
  return Math.abs(sum)
}

function bandForScore(score: number): 'high' | 'low' | null {
  if (score >= GROUP_TRAIT_HIGH_BAND) return 'high'
  if (score <= GROUP_TRAIT_LOW_BAND) return 'low'
  return null
}

/**
 * Derive the group-trait lines for one work structure.
 *
 * Deterministic, offline-safe, and total: an unknown or all-middle structure
 * returns `[]` rather than a hedged sentence.
 */
function rankCandidates(candidates: Candidate[]): Candidate[] {
  // Rule 2 — one claim per domain, keep the strongest evidence. Tie-break by
  // trait order so the output is stable across runs and across devices.
  const byDomain = new Map<GroupTraitDomain, Candidate>()
  for (const candidate of candidates) {
    const existing = byDomain.get(candidate.domain)
    if (!existing || candidate.strength > existing.strength) {
      byDomain.set(candidate.domain, candidate)
    }
  }

  const traitOrder = Object.keys(DOMAIN_BY_TRAIT)
  return [...byDomain.values()].sort((a, b) => {
    if (b.strength !== a.strength) return b.strength - a.strength
    return traitOrder.indexOf(a.trait) - traitOrder.indexOf(b.trait)
  })
}

export function deriveGroupTraits(structure: WorkStructure | null | undefined): GroupTraitLine[] {
  if (!structure) return []

  const { scores } = computeTraitPrior(structure)
  const candidates: Candidate[] = []

  for (const trait of Object.keys(scores) as PersonaTrait[]) {
    const score = scores[trait]
    if (typeof score !== 'number') continue
    const band = bandForScore(score)
    if (!band) continue
    const copy = TYPICAL_COPY[trait]?.[band]
    if (!copy) continue
    candidates.push({
      trait,
      domain: DOMAIN_BY_TRAIT[trait],
      band,
      score,
      line: copy,
      dims: dimsForTrait(trait),
      strength: strengthForTrait(structure, trait),
    })
  }

  return rankCandidates(candidates)
    .slice(0, MAX_GROUP_TRAITS)
    .map(({ strength: _strength, ...line }) => line)
}

/**
 * A rendered group-trait pill: the selected trait plus its frozen label.
 *
 * `text` comes from the reviewed table, never from a template — that is what
 * lets a lawyer and a doctor read differently at the same trait and the same
 * band. Ordering is by evidence strength, so the first pill is the row's
 * sharpest claim, not its most extreme score.
 */
export type GroupTraitPill = {
  trait: PersonaTrait
  domain: GroupTraitDomain
  band: 'high' | 'low'
  score: number
  text: string
  kind: GroupTraitLabelKind
  object: string
}

/**
 * Derive display pills for one row. A selected trait with no label is dropped
 * rather than falling back to a generic sentence — an unlabelled row should look
 * thin to the author, and `check-group-trait-labels` fails the build before it
 * can ship that way.
 */
export function deriveGroupTraitPills(
  structure: WorkStructure | null | undefined,
  occupationKey?: string | null,
  categoryKey?: string | null,
): GroupTraitPill[] {
  if (!structure) return []

  const labelRow = resolveTraitLabelRow(occupationKey, categoryKey)
  if (!labelRow) return []

  const { scores } = computeTraitPrior(structure)
  const candidates: Candidate[] = []

  for (const trait of Object.keys(scores) as PersonaTrait[]) {
    const score = scores[trait]
    if (typeof score !== 'number') continue
    const band = bandForScore(score)
    if (!band) continue
    const label = labelRow[trait]
    if (!label) continue
    candidates.push({
      trait,
      domain: DOMAIN_BY_TRAIT[trait],
      band,
      score,
      line: label.text,
      dims: dimsForTrait(trait),
      strength: strengthForTrait(structure, trait),
    })
  }

  return rankCandidates(candidates)
    .slice(0, MAX_GROUP_TRAITS)
    .map((candidate) => {
      const label = labelRow[candidate.trait]!
      return {
        trait: candidate.trait,
        domain: candidate.domain,
        band: candidate.band,
        score: candidate.score,
        text: label.text,
        kind: label.kind,
        object: label.object,
      }
    })
}
