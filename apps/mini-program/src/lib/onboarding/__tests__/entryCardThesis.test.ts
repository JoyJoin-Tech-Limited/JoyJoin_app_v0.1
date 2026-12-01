import { describe, it, expect } from 'vitest'
import { buildEntryCardThesis } from '../entryCardThesis'

describe('buildEntryCardThesis', () => {
  it('three facts carry the full claim set', () => {
    const thesis = buildEntryCardThesis({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
      topInterest: '电影',
    })
    expect(thesis.facts).toEqual(['投行(IBD)', '靠谱大象', '电影必聊'])
    expect(thesis.usageLine).toBe('三件事都能直接拿来开场')
    expect(thesis.degraded).toBe(false)
  })

  it('two facts keep a shorter usage line', () => {
    const thesis = buildEntryCardThesis({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
      topInterest: null,
    })
    expect(thesis.facts).toEqual(['投行(IBD)', '靠谱大象'])
    expect(thesis.usageLine).toBe('两件事，够开个头了')
    expect(thesis.degraded).toBe(true)
  })

  it('one fact never gets a usage sentence', () => {
    const thesis = buildEntryCardThesis({ archetypeName: '靠谱大象' })
    expect(thesis.facts).toEqual(['靠谱大象'])
    expect(thesis.usageLine).toBeNull()
    expect(thesis.degraded).toBe(true)
  })

  it('no facts returns an empty thesis (page owns the empty state)', () => {
    const thesis = buildEntryCardThesis({})
    expect(thesis.facts).toEqual([])
    expect(thesis.usageLine).toBeNull()
    expect(thesis.degraded).toBe(true)
  })

  it('trims and drops blank facts instead of rendering dangling separators', () => {
    const thesis = buildEntryCardThesis({
      occupationLabel: '  ',
      archetypeName: ' 靠谱大象 ',
      topInterest: '   ',
    })
    expect(thesis.facts).toEqual(['靠谱大象'])
  })

  it('dedupes a fact repeated across sources', () => {
    const thesis = buildEntryCardThesis({
      occupationLabel: '学生',
      archetypeName: '学生',
      topInterest: '电影',
    })
    expect(thesis.facts).toEqual(['学生', '电影必聊'])
  })
})
