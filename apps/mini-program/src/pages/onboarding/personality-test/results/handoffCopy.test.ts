import { describe, expect, it } from 'vitest'
import {
  getHandoffErrorTitle,
  getHandoffFailureCopy,
  getHandoffNextStepNote,
} from './handoffCopy'

describe('login handoff copy', () => {
  it('claims only the destination the server actually returned', () => {
    expect(getHandoffNextStepNote('essential-data')).toBe('下一步：补全资料')
    expect(getHandoffNextStepNote('extended-data')).toBe('下一步：补全资料')
    expect(getHandoffNextStepNote('profile-review')).toBe('下一步：确认资料')
    expect(getHandoffNextStepNote('discover')).toBe('下一步：去看看你的局')
    expect(getHandoffNextStepNote('personality-test')).toBe('下一步：完成氛围原型测试')
    // The umbrella step does not name its own child; the destination page
    // decides, so the handoff stays silent rather than guessing.
    expect(getHandoffNextStepNote('onboarding')).toBe('')
    expect(getHandoffNextStepNote(null)).toBe('')
    expect(getHandoffNextStepNote(undefined)).toBe('')
  })

  it('names the leg that failed and keeps every failure human', () => {
    expect(getHandoffErrorTitle('save')).toBe('档案没收好')
    expect(getHandoffErrorTitle('route')).toBe('下一步没找到')
    expect(getHandoffFailureCopy('deny')).toContain('授权')
    expect(getHandoffFailureCopy('offline')).toContain('网络')
    expect(getHandoffFailureCopy('network')).toContain('再试一次')
    expect(getHandoffFailureCopy('server')).toContain('再试一次')
    expect(getHandoffFailureCopy('unknown')).toContain('再试一次')
  })
})
