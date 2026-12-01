import { describe, expect, it } from 'vitest'
import { buildEntryCardPersonalityLine, splitPersonalityLine } from '../entryCardPersonality'

describe('buildEntryCardPersonalityLine', () => {
  it('keeps the two most distinctive traits and uses the matching end label', () => {
    expect(
      buildEntryCardPersonalityLine({
        A: 90,
        O: 20,
        C: 50,
        E: 50,
        X: 50,
        P: 50,
      }),
    ).toBe('相处方式：热情亲近 · 传统务实')
  })

  it('uses the low-end label for a trait below the midpoint', () => {
    expect(
      buildEntryCardPersonalityLine({
        A: 50,
        O: 50,
        C: 50,
        E: 18,
        X: 50,
        P: 50,
      }),
    ).toBe('相处方式：情绪敏感')
  })

  it('returns null for a flat profile instead of inventing a claim', () => {
    expect(
      buildEntryCardPersonalityLine({
        A: 50,
        O: 50,
        C: 50,
        E: 50,
        X: 50,
        P: 50,
      }),
    ).toBeNull()
  })

  it('returns null when no scores are available', () => {
    expect(buildEntryCardPersonalityLine(null)).toBeNull()
    expect(buildEntryCardPersonalityLine(undefined)).toBeNull()
    expect(buildEntryCardPersonalityLine({})).toBeNull()
  })

  it('breaks equal-deviation ties by the fixed A/O/C/E/X/P order', () => {
    expect(
      buildEntryCardPersonalityLine({
        A: 80,
        O: 20,
        C: 50,
        E: 50,
        X: 50,
        P: 50,
      }),
    ).toBe('相处方式：热情亲近 · 传统务实')
  })

  it('clamps out-of-range values before ranking them', () => {
    expect(
      buildEntryCardPersonalityLine({
        A: 200,
        O: -20,
        C: 50,
        E: 50,
        X: 50,
        P: 50,
      }),
    ).toBe('相处方式：热情亲近 · 传统务实')
  })
})

describe('splitPersonalityLine', () => {
  it('splits the rendered sentence into the label track key and value', () => {
    expect(splitPersonalityLine('相处方式：热情亲近 · 传统务实')).toEqual({
      label: '相处方式',
      value: '热情亲近 · 传统务实',
    })
  })

  it('returns null for an empty line so no empty row is rendered', () => {
    expect(splitPersonalityLine(null)).toBeNull()
    expect(splitPersonalityLine(undefined)).toBeNull()
    expect(splitPersonalityLine('   ')).toBeNull()
  })

  it('falls back to the whole line as the value if the prefix ever leaves', () => {
    // The builder owns the copy; a future rewording must not print the key twice.
    expect(splitPersonalityLine('热情亲近 · 传统务实')).toEqual({
      label: '相处方式',
      value: '热情亲近 · 传统务实',
    })
  })
})
