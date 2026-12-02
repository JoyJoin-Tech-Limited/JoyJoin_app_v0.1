import { describe, expect, it } from 'vitest'

import { selectPartnerMatches } from '../resultHelpers'

describe('selectPartnerMatches', () => {
  const matches = [
    { archetype: 'dolphin_calm', score: 92 },
    { archetype: 'corgi', score: 78 },
    { archetype: 'fox', score: 61 },
    { archetype: 'koala', score: 54 },
    { archetype: 'owl', score: 40 },
  ]

  it('never lists the viewer as their own partner', () => {
    expect(selectPartnerMatches(matches, 'dolphin_calm').map((m) => m.archetype)).toEqual([
      'corgi',
      'fox',
      'koala',
      'owl',
    ])
  })

  it('caps the strip at four cards after filtering', () => {
    expect(selectPartnerMatches(matches, 'dolphin_calm')).toHaveLength(4)
  })

  it('returns the full list when the primary archetype is unknown', () => {
    expect(selectPartnerMatches(matches, undefined)).toHaveLength(4)
  })
})
