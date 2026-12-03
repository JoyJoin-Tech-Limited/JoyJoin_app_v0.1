// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Batch 1 of the 2026-12-02 copy charter (charter §12): the first pass that
// shortened the interest page, the matching-status state lines and the results
// discover promise. These are source locks, not render tests — the point is to
// stop the old explanatory versions from quietly coming back.

const extendedData = readFileSync(new URL('../index.tsx', import.meta.url), 'utf8')
const matchingStatus = readFileSync(
  new URL('../../../matching-status/index.tsx', import.meta.url),
  'utf8',
)
const matchingSections = readFileSync(
  new URL('../../../matching-status/MatchingStatusSections.tsx', import.meta.url),
  'utf8',
)
const finalStage = readFileSync(
  new URL('../../personality-test/results/FinalStage.tsx', import.meta.url),
  'utf8',
)

describe('copy charter Batch 1 contract (2026-12-02)', () => {
  it('keeps the interest page on the matching promise, not 同好/对味', () => {
    expect(extendedData).toContain('标为热衷的，排桌时会优先看')
    expect(extendedData).toContain('画像好了，最想聊的标热衷，排桌优先看')
    expect(extendedData).toContain('填完就能预览入场卡')
    expect(extendedData).not.toContain('帮你找到同好')
    expect(extendedData).not.toContain('帮你排得更对味')
    expect(extendedData).not.toContain('更有你的味道')
  })

  it('keeps one fill fact per matching-status state', () => {
    expect(matchingStatus).toContain('这场没成行，报名费已原路退回')
    expect(matchingStatus).toContain('桌友和活动信息已解锁，今晚的安排在下面')
    expect(matchingStatus).toContain('桌友已经定了，活动详情在下一页')
    expect(matchingStatus).toContain('悦仔做完最后确认就通知你')

    expect(matchingStatus).not.toContain('去发现页看看下一场吧')
    expect(matchingStatus).not.toContain('继续查看今晚的安排')
    expect(matchingStatus).not.toContain('继续逐步揭晓')
    expect(matchingStatus).not.toContain('最后一轮加桌确认')
    expect(matchingSections).not.toContain('自动刷新中')
  })

  it('keeps the results discover promise concrete', () => {
    expect(finalStage).toContain('有合适的局，悦仔会在发现页告诉你。')
    expect(finalStage).not.toContain('悦仔会在发现页为你留意同频的人')
  })
})
