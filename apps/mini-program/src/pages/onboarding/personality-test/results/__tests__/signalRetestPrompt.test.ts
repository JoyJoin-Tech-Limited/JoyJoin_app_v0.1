import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import Taro from '@tarojs/taro'

import {
  getSignalRetestDismissKey,
  isSignalRetestDismissed,
  markSignalRetestDismissed,
  shouldShowSignalRetestPrompt,
  SIGNAL_RETEST_DISMISS_STORAGE_PREFIX,
} from '../hooks/useSignalRetestPrompt'

vi.mock('@tarojs/taro', () => {
  const storage = new Map<string, unknown>()
  return {
    default: {
      getStorageSync: vi.fn((key: string) => storage.get(key)),
      setStorageSync: vi.fn((key: string, value: unknown) => {
        storage.set(key, value)
      }),
      removeStorageSync: vi.fn((key: string) => {
        storage.delete(key)
      }),
    },
  }
})

const getStorageSyncMock = Taro.getStorageSync as unknown as Mock
const setStorageSyncMock = Taro.setStorageSync as unknown as Mock

// Logic coverage lives on the pure helpers; the source contracts below lock
// the wiring (page → hook → FinalStage) and the restart URL the CTA lands on.
const pageSource = readFileSync(resolve(__dirname, '../index.tsx'), 'utf8')
const finalStageSource = readFileSync(resolve(__dirname, '../FinalStage.tsx'), 'utf8')
const revealHookSource = readFileSync(resolve(__dirname, '../hooks/useResultsRevealSequence.ts'), 'utf8')
const signalRetestHookSource = readFileSync(resolve(__dirname, '../hooks/useSignalRetestPrompt.ts'), 'utf8')
const promptSource = readFileSync(resolve(__dirname, '../SignalRetestPrompt.tsx'), 'utf8')
const retestGateSource = readFileSync(
  resolve(__dirname, '../../../../../lib/personality/confirmPersonalityRetest.ts'),
  'utf8',
)
const anonymousOnboardingSource = readFileSync(
  resolve(__dirname, '../../../../../lib/auth/anonymousOnboarding.ts'),
  'utf8',
)

describe('P5a signal-quality retest prompt — visibility rule', () => {
  it('shows only when quality is low with a session and no dismissal', () => {
    expect(shouldShowSignalRetestPrompt({ quality: 'low', sessionId: 'sess-1', dismissed: false })).toBe(true)
  })

  it('stays hidden when quality is ok', () => {
    expect(shouldShowSignalRetestPrompt({ quality: 'ok', sessionId: 'sess-1', dismissed: false })).toBe(false)
  })

  it('stays hidden when the verdict is absent (legacy snapshot / degraded compute)', () => {
    expect(shouldShowSignalRetestPrompt({ quality: undefined, sessionId: 'sess-1', dismissed: false })).toBe(false)
    expect(shouldShowSignalRetestPrompt({ quality: null, sessionId: 'sess-1', dismissed: false })).toBe(false)
  })

  it('stays hidden without a session id or after dismissal', () => {
    expect(shouldShowSignalRetestPrompt({ quality: 'low', sessionId: null, dismissed: false })).toBe(false)
    expect(shouldShowSignalRetestPrompt({ quality: 'low', sessionId: '', dismissed: false })).toBe(false)
    expect(shouldShowSignalRetestPrompt({ quality: 'low', sessionId: 'sess-1', dismissed: true })).toBe(false)
  })
})

describe('P5a signal-quality retest prompt — suppression persistence', () => {
  beforeEach(() => {
    // The mocked storage Map persists across tests in this file — clear the
    // keys the round-trip test writes so ordering never matters.
    Taro.removeStorageSync(getSignalRetestDismissKey('sess-1'))
    Taro.removeStorageSync(getSignalRetestDismissKey('sess-2'))
    getStorageSyncMock.mockClear()
    setStorageSyncMock.mockClear()
  })

  it('keys suppression by sessionId', () => {
    expect(getSignalRetestDismissKey('sess-1')).toBe(`${SIGNAL_RETEST_DISMISS_STORAGE_PREFIX}:sess-1`)
    expect(getSignalRetestDismissKey('sess-1')).toBe('joyjoin_signal_retest_dismissed:sess-1')
  })

  it('round-trips dismissal through Taro storage', () => {
    expect(isSignalRetestDismissed('sess-1')).toBe(false)
    markSignalRetestDismissed('sess-1')
    expect(isSignalRetestDismissed('sess-1')).toBe(true)
    // A different session (e.g. after a retake) is unaffected.
    expect(isSignalRetestDismissed('sess-2')).toBe(false)
  })

  it('fails open (prompt visible) when storage is unavailable', () => {
    getStorageSyncMock.mockImplementationOnce(() => {
      throw new Error('storage unavailable')
    })
    expect(isSignalRetestDismissed('sess-1')).toBe(false)
  })
})

describe('P5a signal-quality retest prompt — wiring contracts', () => {
  it('carries signalQuality on the anonymous snapshot result type', () => {
    expect(anonymousOnboardingSource).toContain('signalQuality?: SignalQualityVerdict')
  })

  it('pages the prompt through FinalStage as a gated optional prop', () => {
    expect(finalStageSource).toContain('signalRetestPrompt?: {')
    expect(finalStageSource).toContain('signalRetestPrompt?.visible')
    expect(finalStageSource).toContain('<SignalRetestPrompt')
  })

  it('wires both restart entries through the shared confirmation gate', () => {
    expect(pageSource).toContain('useSignalRetestPrompt({')
    expect(pageSource).toContain("onRestart: () => confirmRestart('aside')")
    expect(pageSource).toContain("onRestart={() => void confirmRestart('footer')}")
    // The gate itself moved to lib/personality/confirmPersonalityRetest; the
    // page must delegate rather than re-inline the modal.
    expect(pageSource).toContain('confirmPersonalityRetest({')
    expect(pageSource).not.toContain('Taro.showModal')
    expect(pageSource).not.toContain('当前结果和氛围卡会一起清空')
    expect(retestGateSource).toContain('Taro.showModal')
    expect(retestGateSource).toContain('当前结果和氛围卡会一起清空')
  })

  it('routes the result-less stages through the same gate with honest copy', () => {
    expect(pageSource).toContain("onRestart={() => void confirmRestart('empty')}")
    expect(pageSource).toContain("onRestart={() => void confirmRestart('error')}")
    expect(retestGateSource).toContain(
      "export type PersonalityRetestSource = 'aside' | 'footer' | 'empty' | 'error' | 'card'",
    )
    expect(retestGateSource).toContain('将重新开始一轮新的测试，确定吗？')
  })

  it('keeps the destructive copy scoped to sources that have a result to lose', () => {
    // 入场卡 review mode joins aside/footer: the card viewer owns a result too.
    expect(retestGateSource).toContain('RESULT_LOSING_RETEST_SOURCES')
    expect(retestGateSource).toContain("'card',")
    // The result-less branches must never receive the destructive sentence.
    expect(retestGateSource).toContain('RESULT_LOSING_RETEST_SOURCES.has(source)')
  })

  it('fails closed and self-heals the single-gate lock', () => {
    expect(retestGateSource).toContain('暂时无法重新开始，请稍后再试')
    expect(retestGateSource).toContain("interaction('signal_retest_confirm_cancelled', { source, failed: true })")
    // A modal that never settles must not wedge retest for the session.
    expect(retestGateSource).toContain('PERSONALITY_RETEST_CONFIRM_STALE_MS')
    expect(retestGateSource).toContain('if (isPersonalityRetestConfirmOpen()) return false')
  })

  it('does not consume the prompt when the confirmation is cancelled', () => {
    const guardIndex = signalRetestHookSource.indexOf('if (!confirmed) return')
    expect(signalRetestHookSource).toContain('const confirmed = await onRestart()')
    expect(guardIndex).toBeGreaterThan(-1)
    // Suppression and acceptance must sit AFTER the confirmation guard, so a
    // cancelled modal leaves the aside visible for this session result.
    const afterGuard = signalRetestHookSource.slice(guardIndex)
    expect(afterGuard).toContain('markSignalRetestDismissed(sessionId)')
    expect(afterGuard).toContain("analytics.interaction('signal_retest_prompt_accepted'")
  })

  it('renders only one restart entry while the aside is visible', () => {
    expect(finalStageSource).toContain('!signalRetestPrompt?.visible')
  })

  it('lands the retest CTA on the restart-mode test URL', () => {
    // The prompt's CTA delegates to handleRestart, which owns this URL.
    expect(revealHookSource).toContain('${MINI_PROGRAM_ROUTES.personalityTest}?mode=restart')
  })

  it('renders the PM-approved copy and never leaks machine-only reasons', () => {
    expect(promptSource).toContain('悦仔有点拿不准你的风格，要不要再聊一轮？')
    expect(promptSource).toContain('重新测一次')
    expect(promptSource).not.toContain('reasons')
    expect(promptSource).not.toContain('score')
  })
})
