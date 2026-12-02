import { describe, expect, it } from 'vitest'

import { formatCardTagline, splitSkillEffect } from '../resultHelpers'

describe('splitSkillEffect', () => {
  it('keeps a one-line effect untouched', () => {
    expect(splitSkillEffect('你一坐下就聊开了。')).toBe('你一坐下就聊开了。')
  })

  it('breaks an 11-character active skill at its comma', () => {
    expect(splitSkillEffect('气氛一僵，你能圆回来。')).toBe('气氛一僵，\n你能圆回来。')
  })

  it('breaks the real 12-character passive skill into its two-line form', () => {
    expect(splitSkillEffect('你一坐下，旁边就聊开了。')).toBe('你一坐下，\n旁边就聊开了。')
  })

  it('breaks a long effect at its first comma', () => {
    expect(splitSkillEffect('你走一条街，会记住没招牌的店。')).toBe(
      '你走一条街，\n会记住没招牌的店。',
    )
  })

  it('stops at the first comma when the effect carries more than one', () => {
    expect(splitSkillEffect('第一句，第二句，第三句。')).toBe('第一句，\n第二句，第三句。')
  })

  it('is idempotent', () => {
    const broken = splitSkillEffect('你走一条街，会记住没招牌的店。')

    expect(splitSkillEffect(broken)).toBe(broken)
  })

  it('returns an effect that already carries a line break unchanged', () => {
    expect(splitSkillEffect('你一坐下，\n旁边就聊开了。')).toBe('你一坐下，\n旁边就聊开了。')
  })

  it('leaves a long effect without a comma alone', () => {
    expect(splitSkillEffect('一二三四五六七八九十一二三四五')).toBe(
      '一二三四五六七八九十一二三四五',
    )
  })

  it('holds the nine-to-ten character boundary', () => {
    expect(splitSkillEffect('一二三四五，六七。')).toBe('一二三四五，六七。')
    expect(splitSkillEffect('一二三四五，六七八。')).toBe('一二三四五，\n六七八。')
  })
})

describe('formatCardTagline', () => {
  it('keeps short taglines on one line', () => {
    expect(formatCardTagline('稳定输出的暖意基线')).toBe('稳定输出的暖意基线')
  })

  it('balances a 12-character tagline into two 6-character lines', () => {
    expect(formatCardTagline('在情绪波动时的气氛调频手')).toBe('在情绪波动时\n的气氛调频手')
  })

  it('balances a 13-character tagline into 7 + 6', () => {
    expect(formatCardTagline('带来新鲜玩法与地点的发现官')).toBe('带来新鲜玩法与\n地点的发现官')
  })

  it('leaves a long fallback description to natural wrapping', () => {
    expect(formatCardTagline('你的氛围已经有了清晰的轮廓，先坐下聊几句。')).toBe(
      '你的氛围已经有了清晰的轮廓，先坐下聊几句。',
    )
  })

  it('is idempotent', () => {
    const broken = formatCardTagline('发现共同点并牵线交流的连接器')

    expect(formatCardTagline(broken)).toBe(broken)
  })
})
