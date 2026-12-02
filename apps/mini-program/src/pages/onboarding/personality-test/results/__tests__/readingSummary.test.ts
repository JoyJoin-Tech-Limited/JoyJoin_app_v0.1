import { describe, expect, it } from 'vitest'

import {
  READING_SIGNATURES,
  buildReadingSummary,
  buildTraitCaption,
} from '../resultHelpers'

const TRAITS = [
  { label: '亲和力', value: 82 },
  { label: '开放性', value: 61 },
  { label: '责任心', value: 58 },
  { label: '稳定感', value: 34 },
  { label: '外向度', value: 77 },
  { label: '快乐值', value: 82 },
]

describe('buildReadingSummary', () => {
  it('names the archetype with its typicality label', () => {
    const summary = buildReadingSummary('开心柯基', { prefix: '典型', name: '开心柯基' })

    expect(summary.title).toBe('你是典型开心柯基。')
  })

  it('falls back to the archetype name when there is no typicality label', () => {
    const summary = buildReadingSummary('开心柯基', undefined)

    expect(summary.title).toBe('你是开心柯基。')
  })

  it('returns the approved signature as the second line', () => {
    const summary = buildReadingSummary(
      '开心柯基',
      undefined,
      '人一多，你通常是先开口的那个。',
    )

    expect(summary).toEqual({
      title: '你是开心柯基。',
      signature: '人一多，你通常是先开口的那个。',
    })
  })

  it('omits an empty signature instead of rendering a blank line', () => {
    const summary = buildReadingSummary('开心柯基', undefined, '  ')

    expect(summary.signature).toBeUndefined()
  })

  it('ships 12 unique signatures that address the reader', () => {
    const signatures = Object.values(READING_SIGNATURES)

    expect(signatures).toHaveLength(12)
    expect(new Set(signatures).size).toBe(12)
    for (const signature of signatures) {
      expect(signature.includes('你')).toBe(true)
      expect(signature.endsWith('。')).toBe(true)
    }
  })
})

describe('buildTraitCaption', () => {
  it('names the two highest traits and the lowest', () => {
    expect(buildTraitCaption(TRAITS)).toBe('最高：亲和力、快乐值 · 最低：稳定感')
  })

  it('says balanced when the spread is under 10', () => {
    expect(
      buildTraitCaption([
        { label: '亲和力', value: 60 },
        { label: '稳定感', value: 55 },
      ]),
    ).toBe('六维比较均衡')
  })

  it('keeps a spread of exactly 10 as data', () => {
    expect(
      buildTraitCaption([
        { label: '亲和力', value: 70 },
        { label: '稳定感', value: 60 },
      ]),
    ).toBe('最高：亲和力 · 最低：稳定感')
  })

  it('omits the caption when there are fewer than two traits', () => {
    expect(buildTraitCaption([{ label: '亲和力', value: 80 }])).toBeUndefined()
  })

  it('does not mutate the trait entries', () => {
    const entries = TRAITS.map((trait) => ({ ...trait }))
    const snapshot = entries.map((trait) => trait.value)

    buildTraitCaption(entries)

    expect(entries.map((trait) => trait.value)).toEqual(snapshot)
  })
})
