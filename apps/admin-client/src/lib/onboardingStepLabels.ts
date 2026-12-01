/**
 * Chinese labels for onboarding step ids.
 *
 * Both the funnel endpoint and the terminal-step endpoint speak machine ids
 * (`extended-data`). The older funnel card prints them raw, which reads as
 * debug output; new surfaces must render these labels instead. Keeping the map
 * in one place stops the distribution card and the stalled-user table from
 * drifting into two different vocabularies for the same six steps.
 */
export const ONBOARDING_STEP_LABELS: Record<string, string> = {
  login: '登录',
  'personality-test': '性格测试',
  'personality-test-results': '结果确认',
  'essential-data': '基础资料',
  'extended-data': '兴趣选择',
  'profile-review': '资料回顾',
};

/** Funnel order. The server returns this order; the map is the contract. */
export const ONBOARDING_STEP_ORDER = Object.keys(ONBOARDING_STEP_LABELS);

export function getOnboardingStepLabel(step: string): string {
  return ONBOARDING_STEP_LABELS[step] ?? step;
}
