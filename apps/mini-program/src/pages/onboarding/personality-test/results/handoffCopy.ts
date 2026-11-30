import type { OnboardingNextStep } from '@shared/onboarding'

/**
 * Login-handoff copy lives here so the overlay and the retry path stay in
 * sync. Failure reasons are classified by the hook; this file never invents
 * a mechanism or a duration.
 */
export type LoginHandoffFailureReason =
  | 'deny'
  | 'offline'
  | 'network'
  | 'server'
  | 'unknown'

/**
 * `save` covers the answer-import/auth leg; `route` covers the nextStep lookup
 * that follows a persisted session.
 */
export type LoginHandoffErrorStage = 'save' | 'route'

const FAILURE_COPY: Record<LoginHandoffFailureReason, string> = {
  deny: '你取消了微信授权，档案还在这儿。',
  offline: '网络好像断开了，连上后再试一次。',
  network: '网络有点慢，再试一次。',
  server: '悦仔这边有点忙，稍后再试一次。',
  unknown: '出了点小状况，再试一次。',
}

export function getHandoffFailureCopy(reason: LoginHandoffFailureReason): string {
  return FAILURE_COPY[reason]
}

export function getHandoffErrorTitle(stage: LoginHandoffErrorStage): string {
  return stage === 'route' ? '下一步没找到' : '档案没收好'
}

/**
 * Only claim a destination the server actually returned. Returning users can
 * resolve straight to Discover, so a hard-coded「补全资料」would be false.
 */
const NEXT_STEP_NOTE: Partial<Record<OnboardingNextStep, string>> = {
  'essential-data': '下一步：补全资料',
  'extended-data': '下一步：补全资料',
  'profile-review': '下一步：确认资料',
  discover: '下一步：去看看你的局',
  'personality-test': '下一步：完成氛围原型测试',
  // `onboarding` is the umbrella step; the destination page decides which
  // sub-step comes next, so the handoff stays silent rather than guessing.
}

export function getHandoffNextStepNote(
  nextStep: OnboardingNextStep | null | undefined,
): string {
  if (!nextStep) return ''
  return NEXT_STEP_NOTE[nextStep] ?? ''
}
