import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { GUIDANCE_TIP_IDS } from '@shared/api'
import { GUIDANCE_TIP_REGISTRY, isTabPageSurface, isTabPageRoute } from '../registry'
import {
  CEREMONY_IDS,
  __resetCeremoniesForTests,
  enterCeremony,
  exitCeremony,
  isCeremonyActive,
} from '../ceremonyState'
import {
  __resetGuidanceQueueForTests,
  evaluateGuidanceQueue,
  getMountedGuidanceTipId,
  getSessionShownTipIds,
  markTipShown,
  unmountTip,
} from '../../../hooks/useGuidanceQueue'
import { __resetArrivalMigrationForTests } from '../arrivalMigration'

/**
 * GuidanceQueue contract test (C4 onboarding guidance iteration, 2026-08-27 —
 * sprint-contract.c4-guidance-queue, Verification table). Pattern follows
 * miniscriptClientPathContract.test.ts: behavioral assertions against the
 * pure arbitration layer plus structural (source) assertions for the wiring
 * that cannot run under jsdom.
 */

const hookSource = readFileSync(
  resolve(process.cwd(), 'src/hooks/useGuidanceQueue.ts'),
  'utf8',
)
const unboxingCeremonySource = readFileSync(
  resolve(process.cwd(), 'src/components/onboarding/UnboxingCeremony.tsx'),
  'utf8',
)
const squadUnboxingSource = readFileSync(
  resolve(process.cwd(), 'src/pages/squad-unboxing/index.tsx'),
  'utf8',
)
const flashHomeSource = readFileSync(
  resolve(process.cwd(), 'src/pages/alang/event/index.tsx'),
  'utf8',
)
const icebreakerSessionSource = readFileSync(
  resolve(process.cwd(), 'src/pages/icebreaker-session/index.tsx'),
  'utf8',
)
const discoverPageSource = readFileSync(
  resolve(process.cwd(), 'src/pages/discover/index.tsx'),
  'utf8',
)
const discoverScssSource = readFileSync(
  resolve(process.cwd(), 'src/pages/discover/index.scss'),
  'utf8',
)
const profilePageSource = readFileSync(
  resolve(process.cwd(), 'src/pages/profile/index.tsx'),
  'utf8',
)
const profileScssSource = readFileSync(
  resolve(process.cwd(), 'src/pages/profile/index.scss'),
  'utf8',
)
const tipCardTsxSource = readFileSync(
  resolve(process.cwd(), 'src/components/guidance/GuidanceTipCard.tsx'),
  'utf8',
)

const baseCtx = {
  flagEnabled: true,
  surface: 'discover' as const,
  seenGuidance: {} as Record<string, string>,
  arrivalPending: true,
}

beforeEach(() => {
  __resetGuidanceQueueForTests()
  __resetCeremoniesForTests()
  __resetArrivalMigrationForTests()
})

describe('C5 — registry ⊆ shared server enum', () => {
  it('every registered tip id is a member of GUIDANCE_TIP_IDS (never a silent 400 on dismiss)', () => {
    expect(GUIDANCE_TIP_REGISTRY.length).toBeGreaterThan(0)
    for (const tip of GUIDANCE_TIP_REGISTRY) {
      expect(GUIDANCE_TIP_IDS).toContain(tip.id)
    }
  })

  it('wave ordering (append-only): W1 discover_arrival, W2 (P6) profile_first_visit, W3 first-entitlement — never renumbered', () => {
    expect(GUIDANCE_TIP_REGISTRY.map((tip) => tip.id)).toEqual([
      'discover_arrival',
      'profile_first_visit',
      'profile_equipment_first_entitlement',
    ])
  })

  it('profile_first_visit is a profile-surface tip with an unconditional trigger (seen-state gates first visit)', () => {
    const tip = GUIDANCE_TIP_REGISTRY.find((entry) => entry.id === 'profile_first_visit')
    expect(tip?.surface).toBe('profile')
    expect(tip?.copyKey).toBe('profile_first_visit')
    expect(tip?.priority).toBeGreaterThan(10)
    expect(tip?.trigger({ surface: 'profile', arrivalPending: false })).toBe(true)
  })
})

describe('C1 — ≤1 tip mounted app-wide per session', () => {
  it('fires the eligible tip once, then refuses every further evaluation this session', () => {
    const tip = evaluateGuidanceQueue(baseCtx)
    expect(tip?.id).toBe('discover_arrival')

    markTipShown(tip!.id)
    expect(getMountedGuidanceTipId()).toBe('discover_arrival')

    // Same surface, same trigger state — refused.
    expect(evaluateGuidanceQueue(baseCtx)).toBeNull()
    // Different surface — still refused (≤1 app-wide).
    expect(evaluateGuidanceQueue({ ...baseCtx, surface: 'events' })).toBeNull()
    expect(getSessionShownTipIds().has('discover_arrival')).toBe(true)
  })

  it('a second tip can never mount while one is mounted', () => {
    const tip = evaluateGuidanceQueue(baseCtx)
    markTipShown(tip!.id)
    unmountTip(tip!.id)
    expect(getMountedGuidanceTipId()).toBeNull()
    // Mount slot released, but the session shown-set still blocks refire.
    expect(evaluateGuidanceQueue(baseCtx)).toBeNull()
  })
})

describe('C1 amendment — session = JS runtime lifetime; shown-set authoritative', () => {
  it('useDidShow re-fires and backgrounding do NOT reset the shown-set', () => {
    const tip = evaluateGuidanceQueue(baseCtx)
    markTipShown(tip!.id)
    // Repeated evaluations (what useDidShow re-entry does) never refire and
    // never clear module state — only the test-only reset can.
    for (let i = 0; i < 3; i += 1) {
      expect(evaluateGuidanceQueue(baseCtx)).toBeNull()
    }
    expect(getSessionShownTipIds().size).toBe(1)
  })

  it('the in-memory shown-set wins over a stale cached seenGuidance payload', () => {
    const tip = evaluateGuidanceQueue(baseCtx)
    markTipShown(tip!.id)
    // Cached auth payload WITHOUT the tip (stale until refetch) must not
    // re-derive eligibility — the shown-set is consulted first.
    expect(evaluateGuidanceQueue({ ...baseCtx, seenGuidance: {} })).toBeNull()
  })

  it('server-persisted seenGuidance blocks a never-shown-this-session tip', () => {
    expect(
      evaluateGuidanceQueue({ ...baseCtx, seenGuidance: { discover_arrival: '2026-08-27T00:00:00.000Z' } }),
    ).toBeNull()
  })

  it('the hook never resets session state outside the test-only export', () => {
    expect(hookSource).toContain('const sessionShownTipIds = new Set<GuidanceTipId>()')
    // The test-only reset may be DEFINED but never CALLED in product code.
    const nameOccurrences = hookSource.match(/__resetGuidanceQueueForTests/g) ?? []
    expect(nameOccurrences.length).toBe(1)
    expect(hookSource).toContain('export function __resetGuidanceQueueForTests(): void {')
  })
})

describe('C2 — evaluation order and gates', () => {
  it('flag off refuses before anything else', () => {
    expect(evaluateGuidanceQueue({ ...baseCtx, flagEnabled: false })).toBeNull()
  })

  it('refuses while any ceremony is active and recovers after exit', () => {
    enterCeremony(CEREMONY_IDS.unboxing)
    expect(isCeremonyActive()).toBe(true)
    expect(evaluateGuidanceQueue(baseCtx)).toBeNull()
    exitCeremony(CEREMONY_IDS.unboxing)
    expect(isCeremonyActive()).toBe(false)
    expect(evaluateGuidanceQueue(baseCtx)?.id).toBe('discover_arrival')
  })

  it('fires only on tab-page surfaces', () => {
    expect(isTabPageSurface('discover')).toBe(true)
    expect(isTabPageSurface('centerHub')).toBe(true)
    expect(isTabPageSurface('alang')).toBe(false)
    expect(isTabPageRoute('pages/discover/index')).toBe(true)
    expect(isTabPageRoute('/pages/center-hub/index')).toBe(true)
    expect(isTabPageRoute('pages/alang/event/index')).toBe(false)
    expect(evaluateGuidanceQueue({ ...baseCtx, surface: 'alang' as never })).toBeNull()
  })

  it('the hook also checks the live route against the tab-page list', () => {
    expect(hookSource).toContain('isTabPageRoute(routePath)')
    expect(hookSource).toContain('useDidShow(() => {')
  })

  it('the discover_arrival trigger requires the arrival-pending signal', () => {
    expect(evaluateGuidanceQueue({ ...baseCtx, arrivalPending: false })).toBeNull()
  })
})

describe('C3 — dismiss persists before the exit animation starts', () => {
  it('markGuidanceSeen is committed ahead of setExiting in the dismiss handler', () => {
    const dismissStart = hookSource.indexOf('const dismiss = useCallback(')
    const dismissEnd = hookSource.indexOf('const dismissRef = useRef(dismiss)')
    expect(dismissStart).toBeGreaterThan(-1)
    expect(dismissEnd).toBeGreaterThan(dismissStart)
    const dismissSource = hookSource.slice(dismissStart, dismissEnd)
    const commitIndex = dismissSource.indexOf('markGuidanceSeen(tip.id)')
    const exitIndex = dismissSource.indexOf('setExiting(true)')
    expect(commitIndex).toBeGreaterThan(-1)
    expect(exitIndex).toBeGreaterThan(-1)
    expect(commitIndex).toBeLessThan(exitIndex)
  })

  it('auto-dismiss also persists (the dwell timer routes through the same dismiss)', () => {
    expect(hookSource).toContain("dismissRef.current('auto')")
    expect(hookSource).toContain('GUIDANCE_TIP_DWELL_MS')
  })

  it('a failed write keeps the tip eligible next session (fail-safe, logged)', () => {
    expect(hookSource).toContain('tip remains eligible next session')
    expect(hookSource).toContain('persistError: true')
  })

  it('emits guidance_shown and guidance_dismissed through the discover analytics pipe', () => {
    expect(hookSource).toContain("discoverAnalytics.track('guidance_shown'")
    expect(hookSource).toContain("discoverAnalytics.track('guidance_dismissed'")
  })
})

describe('D1/D2 — ceremony suppression surfaces', () => {
  const surfaces = [
    { name: 'UnboxingCeremony', source: unboxingCeremonySource, id: 'CEREMONY_IDS.unboxing' },
    { name: 'squad-unboxing', source: squadUnboxingSource, id: 'CEREMONY_IDS.squadUnboxing' },
    { name: 'Flash home', source: flashHomeSource, id: 'CEREMONY_IDS.flash' },
    { name: 'icebreaker session', source: icebreakerSessionSource, id: 'CEREMONY_IDS.icebreakerSession' },
  ]

  for (const { name, source, id } of surfaces) {
    it(`${name} registers balanced enter/exit with exitCeremony bound to page onUnload`, () => {
      expect(source).toContain(`enterCeremony(${id})`)
      // exitCeremony appears at least twice: effect cleanup AND the onUnload
      // binding — an abnormal teardown must not leak ceremony state.
      const exitCalls = source.match(new RegExp(`exitCeremony\\(${id}\\)`, 'g')) ?? []
      expect(exitCalls.length).toBeGreaterThanOrEqual(2)
      // onUnload binding uses Taro's native page lifecycle hook.
      expect(source).toMatch(/useUnload\(\(\) => exitCeremony\(/)
      expect(source).toMatch(/import[^;]*useUnload[^;]*from '@tarojs\/taro'/)
    })
  }
})

describe('B2/E1 — flag-mutually-exclusive coachmark paths', () => {
  it('the legacy discover coachmark render is flag-gated (off → byte-for-byte legacy)', () => {
    expect(discoverPageSource).toContain('{!guidanceQueueEnabled && showArrivalCoachmark ? (')
  })

  it('the queue tip renders only with the flag on and reuses the arrival copy', () => {
    expect(discoverPageSource).toContain('arrivalTipShowing')
    expect(discoverPageSource).toContain('useGuidanceQueue({ surface: \'discover\', user })')
    expect(discoverPageSource).toContain("getGuidanceTipCopy('discover_arrival')")
  })

  it('the arrivalHookDay tagline yield is preserved under the flag-on path (E1)', () => {
    expect(discoverPageSource).toContain('arrivalHookDayEffective')
    expect(discoverPageSource).toContain('arrivalSeenToday')
    expect(discoverPageSource).toContain('joyjoin_discover_arrival_seen_date')
  })

  it('the consuming page SCSS @use\'s the component SCSS (subpackage rule)', () => {
    expect(discoverScssSource).toContain("@use '../../components/guidance/GuidanceTipCard.scss'")
    // The component must NOT side-effect import its own SCSS in TSX.
    expect(tipCardTsxSource).not.toMatch(/import\s+['"][^'"]*GuidanceTipCard\.scss['"]/)
    expect(tipCardTsxSource).not.toMatch(/require\(['"][^'"]*GuidanceTipCard\.scss['"]\)/)
  })
})

describe('P6 — profile_first_visit wiring (2026-09-11)', () => {
  it('fires on the profile surface when unseen, and the seen-stamp blocks it', () => {
    expect(
      evaluateGuidanceQueue({ ...baseCtx, surface: 'profile', arrivalPending: false })?.id,
    ).toBe('profile_first_visit')
    expect(
      evaluateGuidanceQueue({
        ...baseCtx,
        surface: 'profile',
        arrivalPending: false,
        seenGuidance: { profile_first_visit: '2026-09-11T00:00:00.000Z' },
      }),
    ).toBeNull()
  })

  it('the profile page consumes the queue for the profile surface with the shared copy', () => {
    expect(profilePageSource).toContain("useGuidanceQueue({\n    surface: 'profile',\n    user: authUser,")
    expect(profilePageSource).toContain("getGuidanceTipCopy(profileGuidanceTip?.copyKey ?? 'profile_first_visit')")
  })

  it('the tip renders docked above the tab bar — never pushing page content down', () => {
    expect(profilePageSource).toContain('profile-page__guidance-dock')
    expect(profileScssSource).toContain('&__guidance-dock')
    expect(profileScssSource).toContain('position: fixed')
  })

  it('the consuming page SCSS @use\'s the component SCSS (subpackage rule)', () => {
    expect(profileScssSource).toContain("@use '../../components/guidance/GuidanceTipCard.scss'")
  })
})

describe('W3 — profile_equipment_first_entitlement (equipment guidance V1, 2026-10-15, grill Q1/Q3/Q5)', () => {
  const entitlementCtx = {
    ...baseCtx,
    surface: 'profile' as const,
    arrivalPending: false,
    pendingEntitlements: 1,
    equipmentGuidanceEligible: true,
  }

  it('preempts P6 (p15 < p20) exactly when the umbrella is on and an entitlement is pending', () => {
    expect(evaluateGuidanceQueue(entitlementCtx)?.id).toBe('profile_equipment_first_entitlement')
    // Same visit without an entitlement still lands on P6 (unchanged).
    expect(
      evaluateGuidanceQueue({ ...entitlementCtx, pendingEntitlements: 0 })?.id,
    ).toBe('profile_first_visit')
  })

  it('never fires when the equipment umbrella is off (Q5 — all guidance silent)', () => {
    expect(
      evaluateGuidanceQueue({ ...entitlementCtx, equipmentGuidanceEligible: false })?.id,
    ).toBe('profile_first_visit')
  })

  it('fires once on the FIRST entitlement only; seen-state blocks re-fires (no new seen rules)', () => {
    expect(evaluateGuidanceQueue(entitlementCtx)?.id).toBe('profile_equipment_first_entitlement')
    // Server seen-state (the existing dismiss / tap-through semantics) blocks
    // the equipment tip itself. P6 stays unseen here BY DESIGN — Q3 defers it
    // (顺延下个会话补发) — so a seen entitlement tip legitimately hands the
    // slot to P6 on a LATER session.
    const seenEquipment = {
      ...entitlementCtx,
      seenGuidance: { profile_equipment_first_entitlement: '2026-10-15T00:00:00.000Z' },
    }
    expect(evaluateGuidanceQueue(seenEquipment)?.id).toBe('profile_first_visit')
    // Same session: ≤1 tip app-wide, so the entitlement tip can neither
    // re-fire nor hand the slot to P6 mid-session.
    markTipShown('profile_equipment_first_entitlement')
    expect(evaluateGuidanceQueue(seenEquipment)).toBeNull()
  })

  it('is profile-surface only (no cross-surface pull, Q3)', () => {
    expect(
      evaluateGuidanceQueue({ ...entitlementCtx, surface: 'events' }),
    ).toBeNull()
    expect(
      evaluateGuidanceQueue({ ...entitlementCtx, surface: 'discover' }),
    ).toBeNull()
  })

  it('copy red lines: zero banned vocabulary, zero emoji, zero countdown/FOMO', async () => {
    const { GUIDANCE_TIP_COPY } = await import('@shared/copy/guidanceCopy')
    const copy = GUIDANCE_TIP_COPY.profile_equipment_first_entitlement
    const text = [
      copy.kicker,
      copy.title ?? '',
      copy.dismissLabel,
      copy.dismissHint,
      ...copy.rows.flatMap((row) => [row.title, row.caption]),
    ].join('\n')
    expect(text).not.toMatch(/匹配|社交|灵魂|撮合|AI|抽奖|概率|十连/)
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u)
    expect(text).not.toMatch(/倒计时|[0-9]+[天日小时分钟秒]内/)
  })

  // 2026-12-04: the profile tab was cut to four blocks (9af81a83e); the
  // equipment-wait dot/chip lost its host and only dead SCSS remained. The
  // queue wiring is still real, so assert that and lock the retired
  // affordance out instead of expecting a node the page no longer renders.
  it('profile page wires pendingEntitlements + umbrella without the retired equipment-wait dot', () => {
    expect(profilePageSource).toContain('pendingEntitlements: pendingEntitlementCount')
    expect(profilePageSource).toContain('equipmentGuidanceEligible: equipmentGuidanceEligible')
    expect(profilePageSource).not.toContain('profile-page__equipment-wait-dot')
    expect(profilePageSource).toContain('profile-page__guidance-dock')
    expect(profileScssSource).not.toContain('&__equipment-wait-dot')
    expect(profileScssSource).not.toContain('&__equipment-wait-chip')
  })
})

describe('2026-09-07 redesign — interaction guards and resilience', () => {
  it('close and row taps are inert while exiting (no duplicate analytics/navigation)', () => {
    const guards = tipCardTsxSource.match(/if \(exiting\) return/g) ?? []
    expect(guards.length).toBe(2)
  })

  it('the card body is inert — no root onClick, role=note', () => {
    expect(tipCardTsxSource).toContain("role='note'")
    expect(tipCardTsxSource).not.toMatch(/className=\{rootClass\}[^>]*onClick/)
  })

  it('row icons degrade to the brand dot on decode failure', () => {
    expect(tipCardTsxSource).toContain('failedRowIcons')
    expect(tipCardTsxSource).toContain('onError')
    expect(tipCardTsxSource).toContain("guidance-tip-card__row-dot")
  })

  it('row keys derive from the shared copy contract (no duplicated union)', () => {
    expect(tipCardTsxSource).toContain("import type { GuidanceTipRowKey } from '@shared/copy/guidanceCopy'")
    expect(tipCardTsxSource).not.toContain("export type GuidanceTipCardRowKey = 'event' | 'street'")
  })
})
