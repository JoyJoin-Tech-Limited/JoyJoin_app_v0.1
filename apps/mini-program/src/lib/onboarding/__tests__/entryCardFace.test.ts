import { describe, it, expect } from 'vitest'
import { buildEntryCardFace, type EntryCardFaceInterestRow } from '../entryCardFace'

const interest = (
  topicId: string,
  label: string,
  level: 1 | 2 | 3 = 3,
): EntryCardFaceInterestRow => ({ topicId, label, level })

describe('buildEntryCardFace', () => {
  it('keeps three facts and removes the promoted interest from the heat list', () => {
    const face = buildEntryCardFace({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
      interests: [interest('movie', '电影'), interest('hike', '徒步', 2), interest('coffee', '咖啡', 1)],
      identityFacts: ['女', '28岁', '深圳'],
      lifeStage: '职场新人',
    })

    expect(face.thesis.facts).toEqual(['投行(IBD)', '靠谱大象', '电影必聊'])
    expect(face.thesis.usageLine).toBe('三件事都能直接拿来开场')
    expect(face.promotedInterest).toBe('电影')
    expect(face.heatRows.map((row) => row.label)).toEqual(['徒步', '咖啡'])
    expect(face.interestsFullyPromoted).toBe(false)
    expect(face.identityLine).toBe('女 · 28岁 · 深圳 · 职场新人')
  })

  it('degrades to two facts without an interest and keeps every heat row', () => {
    const face = buildEntryCardFace({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
      interests: [],
      identityFacts: ['女', '28岁', '深圳'],
    })

    expect(face.thesis.facts).toEqual(['投行(IBD)', '靠谱大象'])
    expect(face.thesis.usageLine).toBe('两件事，够开个头了')
    expect(face.promotedInterest).toBe('')
    expect(face.heatRows).toEqual([])
    // No interests at all is not "fully promoted" — the heat chapter still
    // owes the user its 兴趣还没标 empty state.
    expect(face.interestsFullyPromoted).toBe(false)
  })

  it('degrades to one fact with no usage sentence and no separator input', () => {
    const face = buildEntryCardFace({ archetypeName: '靠谱大象' })

    expect(face.thesis.facts).toEqual(['靠谱大象'])
    expect(face.thesis.usageLine).toBeNull()
    expect(face.identityLine).toBe('')
  })

  it('claims nothing when every source is empty (the page owns the empty state)', () => {
    const face = buildEntryCardFace({
      occupationLabel: '  ',
      archetypeName: null,
      interests: [interest('movie', '  ')],
      identityFacts: ['', null, undefined],
      lifeStage: '',
    })

    expect(face.thesis.facts).toEqual([])
    expect(face.thesis.usageLine).toBeNull()
    expect(face.identityLine).toBe('')
    expect(face.heatRows).toEqual([])
  })

  it('never lets the industry stand in for a missing occupation', () => {
    // Spec D2: 行业 is not a fallback for 职业. A blank label drops the fact
    // instead of borrowing another field.
    const face = buildEntryCardFace({
      occupationLabel: '',
      archetypeName: '靠谱大象',
      interests: [interest('movie', '电影')],
    })

    expect(face.thesis.facts).toEqual(['靠谱大象', '电影必聊'])
    expect(face.thesis.facts.some((fact) => fact.includes('金融'))).toBe(false)
  })

  it('hides the heat chapter when the only interest became a fact', () => {
    const face = buildEntryCardFace({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
      interests: [interest('movie', '电影')],
    })

    expect(face.thesis.facts).toHaveLength(3)
    expect(face.heatRows).toEqual([])
    expect(face.interestsFullyPromoted).toBe(true)
  })

  it('keeps an interest the builder deduped away — it was never promoted', () => {
    // 职业原话 happens to be `${兴趣}必聊`, so the builder drops the interest
    // fact. Removing the heat row would then delete the interest silently.
    const face = buildEntryCardFace({
      occupationLabel: '电影必聊',
      archetypeName: '靠谱大象',
      interests: [interest('movie', '电影')],
    })

    expect(face.thesis.facts).toEqual(['电影必聊', '靠谱大象'])
    expect(face.promotedInterest).toBe('')
    expect(face.heatRows.map((row) => row.label)).toEqual(['电影'])
  })

  it('drops a lifeStage that repeats a fact instead of saying it twice', () => {
    const face = buildEntryCardFace({
      occupationLabel: '学生',
      archetypeName: '靠谱大象',
      identityFacts: ['男', '21岁', '广州'],
      lifeStage: '学生',
    })

    expect(face.thesis.facts).toContain('学生')
    expect(face.identityLine).toBe('男 · 21岁 · 广州')
  })

  it('dedupes repeated identity fragments (same city twice) in place', () => {
    const face = buildEntryCardFace({
      identityFacts: ['女', '深圳', '深圳'],
      lifeStage: '  ',
    })

    expect(face.identityLine).toBe('女 · 深圳')
  })
})
