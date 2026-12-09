import Taro from '@tarojs/taro'

import { logWarn } from '../utils/logger'

/**
 * Retest is destructive: confirming clears the anonymous result snapshot and the
 * 氛围卡 before relaunching the test. Every retest entry therefore shares ONE
 * confirmation gate — the results aside and footer (which have a result to
 * lose), the empty/error stages (which do not, so their copy must not claim
 * one), and 入场卡 review mode (which has a result to lose).
 *
 * Invariants this module owns:
 * - a cancelled modal leaves the result — and the aside's suppression — untouched;
 * - the platform modal failing fails closed, clearing nothing;
 * - only one confirmation can be open at a time, so a double tap cannot spend
 *   the result twice.
 *
 * The lock is self-healing rather than a component ref. A modal that never
 * settles (page destroyed mid-dialog) must not wedge retest for the rest of the
 * app session, so a lock older than PERSONALITY_RETEST_CONFIRM_STALE_MS is
 * treated as stale instead of holding forever.
 */

export type PersonalityRetestSource = 'aside' | 'footer' | 'empty' | 'error' | 'card'

/** Sources with a result to lose — these get the destructive copy. */
export const RESULT_LOSING_RETEST_SOURCES: ReadonlySet<PersonalityRetestSource> = new Set([
  'aside',
  'footer',
  'card',
])

export const PERSONALITY_RETEST_CONFIRM_STALE_MS = 30_000

let confirmLockedAt: number | null = null

export function isPersonalityRetestConfirmOpen(now: number = Date.now()): boolean {
  return confirmLockedAt !== null && now - confirmLockedAt < PERSONALITY_RETEST_CONFIRM_STALE_MS
}

/** Test-only escape hatch; production relies on the staleness window. */
export function resetPersonalityRetestConfirmGate(): void {
  confirmLockedAt = null
}

export interface PersonalityRetestAnalytics {
  interaction: (event: string, metadata?: Record<string, unknown>) => void
}

export interface ConfirmPersonalityRetestOptions {
  source: PersonalityRetestSource
  analytics?: PersonalityRetestAnalytics
  onConfirmed: () => void
}

/**
 * @returns true only when the user confirmed and `onConfirmed` ran.
 */
export async function confirmPersonalityRetest({
  source,
  analytics,
  onConfirmed,
}: ConfirmPersonalityRetestOptions): Promise<boolean> {
  if (isPersonalityRetestConfirmOpen()) return false
  confirmLockedAt = Date.now()
  analytics?.interaction('signal_retest_confirm_shown', { source })
  try {
    const losesResult = RESULT_LOSING_RETEST_SOURCES.has(source)
    const { confirm } = await Taro.showModal({
      title: '重新测一次？',
      content: losesResult
        ? '当前结果和氛围卡会一起清空，确定重新开始吗？'
        : '将重新开始一轮新的测试，确定吗？',
      confirmText: '重新开始',
      cancelText: '再看看',
      confirmColor: '#7C3AED',
    })
    if (!confirm) {
      analytics?.interaction('signal_retest_confirm_cancelled', { source })
      return false
    }
    analytics?.interaction('signal_retest_confirm_accepted', { source })
    onConfirmed()
    return true
  } catch (error) {
    logWarn('[PersonalityRetest] Restart confirmation failed', {
      source,
      message: error instanceof Error ? error.message : String(error),
    })
    analytics?.interaction('signal_retest_confirm_cancelled', { source, failed: true })
    void Taro.showToast({ title: '暂时无法重新开始，请稍后再试', icon: 'none' })
    return false
  } finally {
    confirmLockedAt = null
  }
}
