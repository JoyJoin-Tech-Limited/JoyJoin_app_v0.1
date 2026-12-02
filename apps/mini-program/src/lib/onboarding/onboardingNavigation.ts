import Taro from '@tarojs/taro'
import type { OnboardingStep } from '../api/api'
import { MINI_PROGRAM_ROUTES, nextStepToMiniProgramRoute } from './onboardingRoutes'
import { buildDuoSharePath, consumePendingDuoContext } from '../duo/duoContext'
import { logWarn } from '../utils/logger'

export type MiniProgramNavigationMode = 'replace' | 'root'
export type MiniProgramNavigationAction = 'switchTab' | 'redirectTo' | 'reLaunch'
export const MINI_PROGRAM_ROUTE_TRANSITION_DELAY_MS = 220

export interface MiniProgramRouteTransition {
  beforeNavigate?: () => Promise<unknown> | unknown
  delayMs?: number
}

export interface MiniProgramNavigator {
  switchTab(options: { url: string }): Promise<unknown> | unknown
  redirectTo(options: { url: string }): Promise<unknown> | unknown
  reLaunch(options: { url: string }): Promise<unknown> | unknown
}

const MINI_PROGRAM_TAB_ROUTES = new Set<string>([
  MINI_PROGRAM_ROUTES.discover,
  MINI_PROGRAM_ROUTES.events,
  MINI_PROGRAM_ROUTES.connections,
  MINI_PROGRAM_ROUTES.profile,
])

export function getMiniProgramRouteNavigationAction(
  route: string,
  mode: MiniProgramNavigationMode = 'replace',
): MiniProgramNavigationAction {
  if (MINI_PROGRAM_TAB_ROUTES.has(route)) {
    return 'switchTab'
  }

  return mode === 'root' ? 'reLaunch' : 'redirectTo'
}

function waitForTransitionDelay(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

export async function runMiniProgramRouteTransition(
  transition?: MiniProgramRouteTransition,
): Promise<void> {
  if (!transition) {
    return
  }

  await Promise.resolve(transition.beforeNavigate?.())

  const delayMs = transition.delayMs ?? MINI_PROGRAM_ROUTE_TRANSITION_DELAY_MS
  if (delayMs > 0) {
    await waitForTransitionDelay(delayMs)
  }
}

export async function navigateToMiniProgramRoute(
  route: string,
  options?: {
    mode?: MiniProgramNavigationMode
    taro?: MiniProgramNavigator
    transition?: MiniProgramRouteTransition
  },
): Promise<void> {
  const navigator = options?.taro ?? Taro
  const action = getMiniProgramRouteNavigationAction(route, options?.mode)

  await runMiniProgramRouteTransition(options?.transition)

  switch (action) {
    case 'switchTab':
      await Promise.resolve(navigator.switchTab({ url: route }))
      return
    case 'reLaunch':
      await Promise.resolve(navigator.reLaunch({ url: route }))
      return
    default:
      await Promise.resolve(navigator.redirectTo({ url: route }))
  }
}

export function navigateToMiniProgramNextStep(
  step: OnboardingStep | string | null | undefined,
  options?: {
    mode?: MiniProgramNavigationMode
    taro?: MiniProgramNavigator
    transition?: MiniProgramRouteTransition
  },
): Promise<void> {
  // Pending duo/invite replay (spec §C.4-3): when onboarding completes
  // (nextStep = discover) with a captured pool invite context, land the user
  // on that pool's registration page instead of discover. Context is consumed
  // exactly once; a pool-less plain referral keeps default discover routing
  // (attribution already happened at login via pendingReferralCode).
  if (step === 'discover') {
    const pendingDuo = consumePendingDuoContext()
    if (pendingDuo?.poolId) {
      const poolRoute = pendingDuo.duo
        ? buildDuoSharePath(pendingDuo.poolId, pendingDuo.invitationCode)
        : `/pages/pool-registration/index?id=${encodeURIComponent(pendingDuo.poolId)}&invitationCode=${encodeURIComponent(pendingDuo.invitationCode)}`
      return navigateToMiniProgramRoute(poolRoute, { ...options, mode: 'root' })
    }
  }

  const route = nextStepToMiniProgramRoute(step)
  if (!route) {
    // Fail closed: never interpret a missing/unknown step as "done". Staying
    // on the current screen is recoverable; skipping 入场卡 is not.
    logWarn('[onboarding] nextStep missing or unknown, navigation skipped', {
      step: step ?? null,
    })
    return Promise.resolve()
  }
  return navigateToMiniProgramRoute(route, options)
}

/**
 * Mark the welcome-back screen as seen so returning users don't show it again.
 * Persists via Taro storage; server-side tracking is handled by the auth endpoint.
 */
export function markWelcomeBackScreenSeen(): void {
  try {
    Taro.setStorageSync('joyjoin_welcome_back_seen', Date.now())
  } catch {
    // Storage write failure is non-critical
  }
}