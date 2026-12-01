import { describe, expect, it } from 'vitest'

import { resolvePersonaPrior } from '../occupations/personaPrior'
import { computeTraitPrior, TRAIT_RULES } from '../occupations/traitRules'
import {
  lookupWorkStructure,
  OCCUPATION_WORK_STRUCTURES,
  CATEGORY_WORK_STRUCTURES,
} from '../occupations/workStructure'

// Priors for investment_banker as produced by the shipped table. Written out
// explicitly so a rule/weight edit cannot silently change the verdicts below.
const IBD_PRIOR = {
  affinity: 80,
  openness: 54,
  conscientiousness: 87,
  emotionalStability: 10,
  extraversion: 73,
}

describe('work structure table', () => {
  it('resolves a canonical occupation before its category', () => {
    const match = lookupWorkStructure({
      standardizedOccupationId: 'investment_banker',
      industryCategory: 'tech',
    })
    expect(match.matchedBy).toBe('occupation')
    expect(match.confidence).toBe(1)
    expect(match.structure?.basis).toContain('交易文件')
  })

  it('falls back to the industry category at 0.55', () => {
    const match = lookupWorkStructure({
      standardizedOccupationId: 'not_in_catalogue',
      industryCategory: 'finance',
    })
    expect(match.matchedBy).toBe('category')
    expect(match.confidence).toBe(0.55)
  })

  it('never borrows a category when the industry is unknown', () => {
    const match = lookupWorkStructure({ occupationId: '投行' })
    expect(match.matchedBy).toBe('none')
    expect(match.structure).toBeNull()
  })

  it('keeps every row inside the 0-1 range and non-empty basis', () => {
    const rows = [...OCCUPATION_WORK_STRUCTURES, ...Object.values(CATEGORY_WORK_STRUCTURES)]
    for (const row of rows) {
      for (const dim of [
        'stakes',
        'precision',
        'coordination',
        'persuasion',
        'ambiguity',
        'novelty',
      ] as const) {
        expect(row[dim]).toBeGreaterThanOrEqual(0)
        expect(row[dim]).toBeLessThanOrEqual(1)
      }
      expect(row.basis.trim().length).toBeGreaterThan(8)
    }
  })

  it('does not put the same occupation in two rows', () => {
    const seen = new Set<string>()
    for (const row of OCCUPATION_WORK_STRUCTURES) {
      for (const id of row.occupationIds) {
        expect(seen.has(id)).toBe(false)
        seen.add(id)
      }
    }
  })
})

describe('trait rules', () => {
  it('stays inside the 20-rule budget and never invents a positivity rule', () => {
    expect(TRAIT_RULES.length).toBeLessThanOrEqual(20)
    expect(TRAIT_RULES.some((rule) => rule.trait === 'positivity')).toBe(false)
  })

  it('produces the documented investment banker priors', () => {
    const structure = lookupWorkStructure({
      standardizedOccupationId: 'investment_banker',
    }).structure!
    expect(computeTraitPrior(structure).scores).toEqual(IBD_PRIOR)
  })

  it('moves with the situation rather than the job title', () => {
    const accountant = lookupWorkStructure({ standardizedOccupationId: 'accountant' })
      .structure!
    const entrepreneur = lookupWorkStructure({ standardizedOccupationId: 'entrepreneur' })
      .structure!

    const accountantPrior = computeTraitPrior(accountant).scores
    const entrepreneurPrior = computeTraitPrior(entrepreneur).scores

    expect(accountantPrior.conscientiousness!).toBeGreaterThan(
      entrepreneurPrior.conscientiousness!,
    )
    expect(entrepreneurPrior.openness!).toBeGreaterThan(accountantPrior.openness!)
  })
})

describe('persona prior gates', () => {
  it('speaks when the measurement agrees with the situation (typical)', () => {
    const verdict = resolvePersonaPrior({
      standardizedOccupationId: 'investment_banker',
      scores: IBD_PRIOR,
    })
    expect(verdict.state).toBe('typical')
    if (verdict.state === 'typical') {
      expect(verdict.divergence).toBeLessThan(12)
      expect(verdict.matchedBy).toBe('occupation')
    }
  })

  it('switches to a difference narrative when the gap is large', () => {
    const verdict = resolvePersonaPrior({
      standardizedOccupationId: 'investment_banker',
      scores: { ...IBD_PRIOR, conscientiousness: 40 },
    })
    expect(verdict.state).toBe('difference')
    if (verdict.state === 'difference') {
      expect(verdict.trait).toBe('conscientiousness')
      expect(verdict.userScore).toBe(40)
      expect(verdict.divergence).toBe(47)
    }
  })

  it('stays silent in the 12-20 grey zone', () => {
    const verdict = resolvePersonaPrior({
      standardizedOccupationId: 'investment_banker',
      scores: { ...IBD_PRIOR, affinity: 95 },
    })
    expect(verdict.state).toBe('silent')
    if (verdict.state === 'silent') {
      expect(verdict.reason).toBe('grey_zone')
    }
  })

  it('never claims a difference from a category-level match', () => {
    const verdict = resolvePersonaPrior({
      standardizedOccupationId: 'not_in_catalogue',
      industryCategory: 'finance',
      scores: { affinity: 10, openness: 10, conscientiousness: 10, emotionalStability: 10, extraversion: 10 },
    })
    expect(verdict.state).toBe('silent')
    if (verdict.state === 'silent') {
      expect(verdict.reason).toBe('low_confidence')
    }
  })

  it('stays silent when the occupation is not covered', () => {
    const verdict = resolvePersonaPrior({
      occupationId: '调香师',
      scores: IBD_PRIOR,
    })
    expect(verdict.state).toBe('silent')
    if (verdict.state === 'silent') {
      expect(verdict.reason).toBe('uncovered')
    }
  })

  it('stays silent without a measured assessment', () => {
    const verdict = resolvePersonaPrior({
      standardizedOccupationId: 'investment_banker',
      scores: null,
    })
    expect(verdict.state).toBe('silent')
    if (verdict.state === 'silent') {
      expect(verdict.reason).toBe('no_scores')
    }
  })

  it('ignores non-finite and missing dimension scores', () => {
    const verdict = resolvePersonaPrior({
      standardizedOccupationId: 'investment_banker',
      scores: { affinity: Number.NaN },
    })
    expect(verdict.state).toBe('silent')
    if (verdict.state === 'silent') {
      expect(verdict.reason).toBe('no_scores')
    }
  })
})
