import { describe, expect, it } from 'vitest'
import {
  buildCustomInterestSlug,
  buildCustomInterestTopicId,
  CUSTOM_INTEREST_TOPIC_PREFIX,
  findInterestByLabel,
  normalizeInterestLabel,
  parseCustomInterestTopicId,
} from '../interests.js'
import { buildStructuredInterestsPayload } from '../api/profile.js'

describe('custom interest normalization', () => {
  it('matches taxonomy labels and synonyms before creating a custom topic', () => {
    expect(findInterestByLabel('火锅')?.id).toBe('hotpot')
    expect(findInterestByLabel(' 涮锅！')?.id).toBe('hotpot')
    expect(findInterestByLabel('ＨＯＴＰＯＴ')?.id).toBe('hotpot')
    expect(findInterestByLabel('Hotpot')?.id).toBe('hotpot')
    // Canonical labels beat earlier definitions' synonyms.
    expect(findInterestByLabel('咖啡')?.id).toBe('coffee')
    expect(findInterestByLabel('下午茶')?.id).toBe('dessert')
  })

  it('normalizes punctuation, whitespace and NFKC before building a slug', () => {
    expect(normalizeInterestLabel('  Ｆｌｙｉｎｇ  ｄｉｓｃ！ ')).toBe('Flying disc')
    expect(buildCustomInterestSlug(' 飞盘！ ')).toBe(encodeURIComponent('飞盘'))
    expect(buildCustomInterestTopicId('飞盘')).toBe(`${CUSTOM_INTEREST_TOPIC_PREFIX}${encodeURIComponent('飞盘')}`)
  })

  it('round-trips a custom topic id to its canonical label', () => {
    const topicId = buildCustomInterestTopicId('飞盘')
    expect(topicId).not.toBeNull()
    expect(parseCustomInterestTopicId(topicId)).toEqual({
      slug: encodeURIComponent('飞盘'),
      label: '飞盘',
    })
    expect(parseCustomInterestTopicId('custom:%E0%A4%A')).toBeNull()
    expect(parseCustomInterestTopicId('hotpot')).toBeNull()
  })
})

describe('buildStructuredInterestsPayload custom selections', () => {
  it('preserves a valid custom selection end-to-end', () => {
    const payload = buildStructuredInterestsPayload([
      { topicId: 'hotpot', level: 3 },
      {
        topicId: buildCustomInterestTopicId('飞盘')!,
        level: 2,
        customLabel: '飞盘',
        customCategoryId: 'sports',
      },
    ])

    expect(payload.totalSelections).toBe(2)
    expect(payload.totalHeat).toBe(25 + 10)
    expect(payload.selections[1]).toEqual({
      topicId: `${CUSTOM_INTEREST_TOPIC_PREFIX}${encodeURIComponent('飞盘')}`,
      emoji: '🌿',
      label: '飞盘',
      fullName: '运动户外 · 飞盘',
      category: '运动户外',
      categoryId: 'sports',
      level: 2,
      heat: 10,
    })
  })

  it('canonicalizes a custom-looking draft whose label is a taxonomy synonym', () => {
    const payload = buildStructuredInterestsPayload([
      {
        topicId: 'custom:whatever',
        level: 3,
        customLabel: '涮锅',
        customCategoryId: 'food',
      },
    ])

    expect(payload.selections).toHaveLength(1)
    expect(payload.selections[0].topicId).toBe('hotpot')
    expect(payload.selections[0].label).toBe('火锅')
    expect(payload.topPriorities?.[0].topicId).toBe('hotpot')
  })

  it('dedupes custom labels by canonical slug and keeps the highest level', () => {
    const payload = buildStructuredInterestsPayload([
      {
        topicId: 'custom:one',
        level: 1,
        customLabel: '飞盘',
        customCategoryId: 'sports',
      },
      {
        topicId: 'custom:two',
        level: 3,
        customLabel: ' 飞盘！ ',
        customCategoryId: 'sports',
      },
    ])

    expect(payload.selections).toHaveLength(1)
    expect(payload.selections[0].level).toBe(3)
    expect(payload.totalHeat).toBe(25)
  })

  it('drops invalid custom labels and custom selections without a category', () => {
    const payload = buildStructuredInterestsPayload([
      { topicId: 'hotpot', level: 1 },
      {
        topicId: 'custom:long',
        level: 1,
        customLabel: '这是一个超过八个字的兴趣',
        customCategoryId: 'life',
      },
      {
        topicId: 'custom:no-category',
        level: 1,
        customLabel: '飞盘',
      },
    ])

    expect(payload.selections.map((selection) => selection.topicId)).toEqual(['hotpot'])
  })

  it('keeps taxonomy-only behavior unchanged', () => {
    const payload = buildStructuredInterestsPayload(['hotpot', { topicId: 'hiking', level: 2 }])
    expect(payload.selections.map((selection) => selection.topicId)).toEqual(['hotpot', 'hiking'])
    expect(payload.totalSelections).toBe(2)
  })
})
