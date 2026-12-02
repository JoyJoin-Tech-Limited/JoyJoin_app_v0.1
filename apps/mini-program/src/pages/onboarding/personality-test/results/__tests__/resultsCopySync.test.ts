// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const finalStage = readFileSync(new URL('../FinalStage.tsx', import.meta.url), 'utf8')
const shareActions = readFileSync(new URL('../useResultShareActions.ts', import.meta.url), 'utf8')
const profileReview = readFileSync(
  new URL('../../../profile-review/index.tsx', import.meta.url),
  'utf8',
)
const onboardingVoice = readFileSync(
  new URL('../../../../../../../../packages/shared/src/copy/onboardingVoice.ts', import.meta.url),
  'utf8',
)

describe('results copy sync with the 2026-12-02 charter', () => {
  it('keeps the result promise concrete instead of 同频', () => {
    expect(finalStage).toContain('登录后，悦仔会按这张卡帮你找局。')
    expect(finalStage).not.toContain('同频的人')
  })

  it('gives the fallback reading a direct next step', () => {
    expect(finalStage).toContain('解读暂时不可用。先看卡面。')
  })

  it('uses the direct card-generation failure line without a tilde', () => {
    expect(shareActions).toContain('卡片没生成，再试一次。')
    expect(shareActions).not.toContain('卡片生成遇到小状况，再试试~')
    expect(shareActions).not.toContain('正在渲染全息卡面…')
    expect(shareActions).toContain('短片没生成，先用静态卡面分享。')
  })

  it('removes 同频/圈子 and the exclamation from the entry-card purpose copy', () => {
    expect(profileReview).toContain('入场卡已生效。去挑一场合拍的局。')
    expect(profileReview).toContain('兴趣、性格和想找，会用来排一桌合拍的人。')
    expect(profileReview).toContain('职业和背景，会用来把不同行业的人排到一桌。')
    expect(profileReview).not.toContain('找到同频的一桌')
    expect(profileReview).not.toContain('不同圈子')
    expect(profileReview).not.toContain('入场卡已生效！')
  })

  it('removes 对味 from the discover coachmark voice lines', () => {
    expect(onboardingVoice).not.toContain('对味')
  })
})
