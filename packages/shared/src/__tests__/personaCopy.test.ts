import { describe, expect, it } from 'vitest'

import { acoexpToPersonaScores, buildPersonaKey, buildPersonaLine } from '../occupations/personaCopy'
import type { PersonaPriorVerdict } from '../occupations/personaPrior'

const typical = (over: Partial<Extract<PersonaPriorVerdict, { state: 'typical' }>>) =>
  ({
    state: 'typical',
    trait: 'conscientiousness',
    priorScore: 87,
    userScore: 85,
    divergence: 2,
    confidence: 1,
    matchedBy: 'occupation',
    structureBasis: 'x',
    ...over,
  }) as PersonaPriorVerdict

const difference = (
  over: Partial<Extract<PersonaPriorVerdict, { state: 'difference' }>>,
) =>
  ({
    state: 'difference',
    trait: 'extraversion',
    priorScore: 73,
    userScore: 30,
    divergence: 43,
    confidence: 1,
    matchedBy: 'occupation',
    structureBasis: 'x',
    ...over,
  }) as PersonaPriorVerdict

describe('buildPersonaLine', () => {
  it('says nothing when the verdict is silent', () => {
    expect(
      buildPersonaLine({
        state: 'silent',
        reason: 'grey_zone',
        confidence: 1,
        matchedBy: 'occupation',
      }),
    ).toBeNull()
  })

  it('renders the high-band typical line', () => {
    expect(buildPersonaLine(typical({ priorScore: 87 }))).toBe(
      '同行多半会先检查一遍再开口',
    )
  })

  it('renders the low-band typical line', () => {
    expect(
      buildPersonaLine(
        typical({ trait: 'emotionalStability', priorScore: 10, userScore: 12 }),
      ),
    ).toBe('同行对风险普遍更警觉')
  })

  it('stays silent for a mid-band prior even when the states says typical', () => {
    expect(buildPersonaLine(typical({ trait: 'openness', priorScore: 54 }))).toBeNull()
  })

  it('compares in the right direction when the user scores lower', () => {
    expect(buildPersonaLine(difference({ userScore: 30, priorScore: 73 }))).toBe(
      '同行更爱开口，你更习惯先听',
    )
  })

  it('compares in the right direction when the user scores higher', () => {
    expect(buildPersonaLine(difference({ userScore: 95, priorScore: 73 }))).toBe(
      '同行多半收着，你在局里会先热场',
    )
  })

  it('keeps every line inside the 24-character budget and off the banned words', () => {
    const verdicts: PersonaPriorVerdict[] = [
      typical({}),
      typical({ trait: 'affinity' }),
      typical({ trait: 'openness', priorScore: 80 }),
      typical({ trait: 'emotionalStability', priorScore: 10 }),
      typical({ trait: 'extraversion', priorScore: 80 }),
      difference({ trait: 'affinity', userScore: 95 }),
      difference({ trait: 'openness', userScore: 20 }),
      difference({ trait: 'conscientiousness', userScore: 30 }),
      difference({ trait: 'emotionalStability', userScore: 90 }),
    ]
    const banned = ['吃香', '适合你', '你们这行', '%', '一定会', '大概率']
    for (const verdict of verdicts) {
      const line = buildPersonaLine(verdict)
      expect(line).toBeTruthy()
      // Count characters, not bytes.
      expect([...(line as string)].length).toBeLessThanOrEqual(24)
      for (const word of banned) {
        expect(line as string).not.toContain(word)
      }
    }
  })
})

describe('buildPersonaKey', () => {
  it('names the trait and band behind the rendered sentence', () => {
    expect(buildPersonaKey(typical({ trait: 'conscientiousness', priorScore: 87 }))).toBe(
      'conscientiousness:high',
    )
    expect(
      buildPersonaKey(typical({ trait: 'emotionalStability', priorScore: 10, userScore: 12 })),
    ).toBe('emotionalStability:low')
    expect(buildPersonaKey(difference({ userScore: 95, priorScore: 73 }))).toBe(
      'extraversion:high',
    )
    expect(buildPersonaKey(difference({ userScore: 20, priorScore: 73 }))).toBe(
      'extraversion:low',
    )
  })

  it('returns no key when no sentence would render', () => {
    expect(
      buildPersonaKey({
        state: 'silent',
        reason: 'grey_zone',
        confidence: 1,
        matchedBy: 'occupation',
      }),
    ).toBeNull()
    // Mid-band: the verdict is "typical" but the line is intentionally empty,
    // so there is nothing for the user to have rejected.
    expect(buildPersonaKey(typical({ trait: 'openness', priorScore: 54 }))).toBeNull()
  })

  it('keeps the key format inside the server validation pattern', () => {
    const pattern = /^[a-zA-Z]{3,32}:(high|low)$/
    const keys = [
      buildPersonaKey(typical({ trait: 'conscientiousness', priorScore: 87 })),
      buildPersonaKey(difference({ trait: 'extraversion', userScore: 20, priorScore: 73 })),
    ]
    for (const key of keys) {
      expect(key).toBeTruthy()
      expect(key as string).toMatch(pattern)
    }
  })
})

describe('acoexpToPersonaScores', () => {
  it('maps the six assessment keys onto trait names', () => {
    expect(
      acoexpToPersonaScores({ A: 1, O: 2, C: 3, E: 4, X: 5, P: 6 }),
    ).toEqual({
      affinity: 1,
      openness: 2,
      conscientiousness: 3,
      emotionalStability: 4,
      extraversion: 5,
      positivity: 6,
    })
  })

  it('keeps missing keys as null instead of inventing a neutral 50', () => {
    expect(acoexpToPersonaScores({ A: 70 })).toEqual({
      affinity: 70,
      openness: null,
      conscientiousness: null,
      emotionalStability: null,
      extraversion: null,
      positivity: null,
    })
  })

  it('returns null without an assessment', () => {
    expect(acoexpToPersonaScores(null)).toBeNull()
  })
})
