import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  getProfilePersonalityActionLabel,
  getProfileV17DataPolicy,
  isProfileV17Enabled,
  MILESTONES,
  ARCHETYPE_FAMILY_NAME,
  stripChapterDatePrefix,
  buildGrowthLine,
  buildTicketWallet,
  splitLevelLabel,
  PROFILE_STORY_ARTWORK_PATH,
} from './profileConstants'
import type { PoolRegistrationSummary } from '@shared/api'
import type { AuthUser } from '../../hooks/useAuth'

function makeUser(partial: Partial<AuthUser>): AuthUser {
  return {
    id: 'u1',
    nickname: 'Test',
    displayName: 'Test',
    nextStep: 'discover',
    ...partial,
  } as AuthUser
}

describe('profileConstants', () => {
  it('keeps the Profile story artwork in the main package', () => {
    expect(PROFILE_STORY_ARTWORK_PATH).toMatch(/^\/assets\//)
    expect(PROFILE_STORY_ARTWORK_PATH).not.toContain('/pages/alang/')
    expect(existsSync(resolve(process.cwd(), 'src', PROFILE_STORY_ARTWORK_PATH.slice(1)))).toBe(true)
    expect(readFileSync(resolve(process.cwd(), 'config/index.ts'), 'utf8'))
      .toContain('dist/assets/lovart/alang-result-candidate.webp')
    expect(readFileSync(resolve(process.cwd(), 'scripts/clean-cdn-assets.mjs'), 'utf8'))
      .toContain("'alang-result-candidate.webp'")
  })

  describe('isProfileV17Enabled', () => {
    it('keeps the production default enabled when the server omits the flag', () => {
      expect(isProfileV17Enabled(null)).toBe(true)
      expect(isProfileV17Enabled(makeUser({ features: {} }))).toBe(true)
    })

    it('honours both explicit server-owned rollout paths', () => {
      expect(isProfileV17Enabled(makeUser({
        features: { profileRedesignEnabled: true },
      }))).toBe(true)
      expect(isProfileV17Enabled(makeUser({
        features: { profileRedesignEnabled: false },
      }))).toBe(false)
    })
  })

  describe('getProfileV17DataPolicy', () => {
    it('stops both V1.7-only requests when the redesign flag is off', () => {
      expect(getProfileV17DataPolicy(makeUser({
        features: { profileRedesignEnabled: false },
      }))).toEqual({
        gamificationEnabled: false,
        equipmentEnabled: false,
        personalStoryEnabled: false,
      })
    })

    it('keeps pixel inventory and personal story on independent server flags', () => {
      const user = makeUser({
        features: {
          profileRedesignEnabled: true,
          profilePixelAvatarEnabled: true,
          personalStoryEnabled: true,
        },
      })

      expect(getProfileV17DataPolicy(user)).toEqual({
        gamificationEnabled: true,
        equipmentEnabled: true,
        personalStoryEnabled: true,
      })
    })
  })

  describe('getProfilePersonalityActionLabel', () => {
    it('keeps the personality result entry in compact rollback mode', () => {
      expect(getProfilePersonalityActionLabel('corgi')).toBe('回看氛围报告')
    })

    it('keeps the personality test entry before an archetype is available', () => {
      expect(getProfilePersonalityActionLabel(null)).toBe('完成氛围测试')
    })
  })

  describe('milestone catalog', () => {
    it('lists milestones in ascending threshold order', () => {
      const thresholds = MILESTONES.map((m) => m.threshold)
      expect(thresholds).toEqual([...thresholds].sort((a, b) => a - b))
    })

    // Growth-system sprint (2026-12-02): the ladder is fixed at 1/3/6/12 with
    // labels only. A threshold or label edit is a copy change that reaches
    // every user, so lock the full row list rather than just sort order.
    it('keeps the 1/3/6/12 label-only ladder', () => {
      expect(MILESTONES.map((m) => [m.threshold, m.label])).toEqual([
        [1, '初次见面'],
        [3, '三场连击'],
        [6, '熟面孔'],
        [12, '老地方'],
      ])
      expect(MILESTONES.every((m) => m.badge === null || m.threshold <= 3)).toBe(true)
    })

    it('has a family name for every supported archetype', () => {
      const archetypes = ['corgi', 'rooster', 'fox', 'koala', 'cat']
      archetypes.forEach((id) => {
        expect(ARCHETYPE_FAMILY_NAME[id]).toBeTruthy()
      })
    })
  })

  // Growth-system sprint (2026-12-02): the 悦历 line is the only place the
  // milestone ladder is promised to the user, so the (count → sentence) rows
  // are locked here. The ladder is deliberately uneven (1/3/6/12), which is why
  // there is no progress bar: only the remaining count is honest.
  describe('buildGrowthLine', () => {
    const rows: Array<[number, string]> = [
      [0, '第一场之后，你会是「初次见面」'],
      [1, '再 2 场，就是「三场连击」'],
      [2, '再 1 场，就是「三场连击」'],
      [3, '再 3 场，就是「熟面孔」'],
      [5, '再 1 场，就是「熟面孔」'],
      [6, '再 6 场，就是「老地方」'],
      [11, '再 1 场，就是「老地方」'],
      [12, '12 场了，「老地方」就是你家'],
      [20, '20 场了，「老地方」就是你家'],
    ]

    it('maps every event count to its next-label sentence', () => {
      rows.forEach(([count, expected]) => {
        expect(buildGrowthLine({ joinedEventsCount: count, level: 1, levelNameCn: '新芽' })?.right).toBe(
          expected,
        )
      })
    })

    it('reads 悦历 from level and the canonical Chinese level name', () => {
      expect(buildGrowthLine({ joinedEventsCount: 2, level: 3, levelNameCn: '连接者' })?.left).toBe(
        '悦历 Lv.3 连接者',
      )
    })

    it('falls back to a bare level label when the name is missing', () => {
      expect(buildGrowthLine({ joinedEventsCount: 2, level: 1 })?.left).toBe('悦历 Lv.1')
      expect(buildGrowthLine({ joinedEventsCount: 2, level: 1, levelNameCn: '   ' })?.left).toBe(
        '悦历 Lv.1',
      )
    })

    it('defaults an unknown level to 1 instead of printing Lv.0', () => {
      expect(buildGrowthLine({ joinedEventsCount: 2 })?.left).toBe('悦历 Lv.1')
      expect(buildGrowthLine({ joinedEventsCount: 2, level: 0 })?.left).toBe('悦历 Lv.1')
    })

    it('returns null when the event count is unknown', () => {
      expect(buildGrowthLine({})).toBeNull()
      expect(buildGrowthLine({ joinedEventsCount: null })).toBeNull()
      expect(buildGrowthLine({ joinedEventsCount: -1 })).toBeNull()
      expect(buildGrowthLine({ joinedEventsCount: Number.NaN })).toBeNull()
    })

    // 2026-12-07 (profile-pass): the hero's stub renders the same two facts on
    // ONE 22rpx row at 320px. `compact` only shortens the ink — the ladder, the
    // level fallback and the null contract are the same function, so the
    // (count → row) table is locked here too.
    describe('compact (hero stub)', () => {
      const compactRows: Array<[number, string]> = [
        [0, '第一场 · 初次见面'],
        [1, '再 2 场 · 三场连击'],
        [2, '再 1 场 · 三场连击'],
        [3, '再 3 场 · 熟面孔'],
        [5, '再 1 场 · 熟面孔'],
        [6, '再 6 场 · 老地方'],
        [11, '再 1 场 · 老地方'],
        [12, '已是「老地方」'],
        [20, '已是「老地方」'],
      ]

      it('maps every event count to its compact row', () => {
        compactRows.forEach(([count, expected]) => {
          expect(buildGrowthLine({ joinedEventsCount: count, level: 1, compact: true })?.right).toBe(
            expected,
          )
        })
      })

      it('leads the left end with the count, and never repeats a number', () => {
        expect(buildGrowthLine({ joinedEventsCount: 2, level: 1, compact: true })?.left).toBe(
          '2 局 · 悦历 Lv.1',
        )
        // The level name is dropped only in compact — the row has two ends.
        expect(
          buildGrowthLine({ joinedEventsCount: 2, level: 3, levelNameCn: '连接者', compact: true })?.left,
        ).toBe('2 局 · 悦历 Lv.3')
      })

      it('omits the count at zero instead of printing 0 局', () => {
        expect(buildGrowthLine({ joinedEventsCount: 0, level: 1, compact: true })?.left).toBe(
          '悦历 Lv.1',
        )
      })

      it('keeps the non-compact sentences unchanged', () => {
        expect(buildGrowthLine({ joinedEventsCount: 2, level: 1 })?.left).toBe('悦历 Lv.1')
        expect(buildGrowthLine({ joinedEventsCount: 2, level: 1 })?.right).toBe(
          '再 1 场，就是「三场连击」',
        )
      })
    })
  })
})

// ---- Full-marks Wave A (2026-10-23, PM plan) -------------------------------

function makeRegistration(partial: Partial<PoolRegistrationSummary>): PoolRegistrationSummary {
  return {
    id: 'reg-1',
    matchStatus: 'pending',
    poolDateTime: '2026-10-25T11:30:00.000Z',
    finalDateTime: null,
    poolDistrict: null,
    ...partial,
  } as PoolRegistrationSummary
}

describe('stripChapterDatePrefix (P0, re-audit #3)', () => {
  it('strips the server canonical YYYY.MM.DD prefix (real production format)', () => {
    expect(stripChapterDatePrefix('2026.07.15 · 闪现')).toBe('闪现')
    expect(stripChapterDatePrefix('2026.10.18 · 深夜食堂局')).toBe('深夜食堂局')
  })

  it('passes date-free titles through unchanged', () => {
    expect(stripChapterDatePrefix('深夜食堂局')).toBe('深夜食堂局')
    expect(stripChapterDatePrefix('2026 年的第一场局')).toBe('2026 年的第一场局')
  })

  it('handles null/empty and falls back when nothing would remain', () => {
    expect(stripChapterDatePrefix(null)).toBeNull()
    expect(stripChapterDatePrefix(undefined)).toBeNull()
    expect(stripChapterDatePrefix('2026.07.15 · ')).toBe('2026.07.15 · ')
  })
})

describe('splitLevelLabel (2026-12-08 Lv. micro-typography)', () => {
  it('splits the marker out of the sentence so it can be set small', () => {
    expect(splitLevelLabel('2 局 · 悦历 Lv.1')).toEqual([
      { text: '2 局 · 悦历', marker: false },
      { text: 'Lv.', marker: true },
      { text: '1', marker: false },
    ])
  })

  it('returns one run when the label carries no marker', () => {
    expect(splitLevelLabel('已是「老地方」')).toEqual([
      { text: '已是「老地方」', marker: false },
    ])
  })

  it('returns no runs for an empty label — never an empty Text', () => {
    expect(splitLevelLabel('')).toEqual([])
  })
})

describe('buildTicketWallet (2026-12-08 票夹 card)', () => {
  const now = new Date('2026-12-08T00:00:00.000Z').getTime()
  const inDays = (days: number) => new Date(now + days * 24 * 60 * 60 * 1000).toISOString()

  it('is fail-closed: nothing held → no card content at all', () => {
    expect(buildTicketWallet({ entitlement: null, coupons: null, availableCouponCount: 0, now }))
      .toEqual({ balance: null, coupon: null, statusLine: null, hasContent: false })
  })

  it('prints credits as a number and the card days as the note', () => {
    const model = buildTicketWallet({
      entitlement: {
        mode: 'subscription',
        eventCredits: 3,
        subscription: { planType: 'monthly', daysRemaining: 12 },
      },
      coupons: null,
      availableCouponCount: 0,
      now,
    })
    expect(model.balance).toEqual({ value: '3', unit: '局可用', note: '悦聚月卡剩 12 天' })
    expect(model.statusLine).toBeNull()
    expect(model.hasContent).toBe(true)
  })

  it('names 季卡 when the plan is quarterly', () => {
    const model = buildTicketWallet({
      entitlement: {
        mode: 'subscription',
        eventCredits: 6,
        subscription: { planType: 'quarterly', daysRemaining: 80 },
      },
      coupons: null,
      availableCouponCount: 0,
      now,
    })
    expect(model.balance?.note).toBe('悦聚季卡剩 80 天')
  })

  it('falls back to a text line when the plan has no credits left', () => {
    const model = buildTicketWallet({
      entitlement: {
        mode: 'subscription',
        eventCredits: 0,
        subscription: { planType: 'monthly', daysRemaining: 5 },
      },
      coupons: null,
      availableCouponCount: 0,
      now,
    })
    expect(model.balance).toBeNull()
    expect(model.statusLine).toBe('悦聚月卡剩 5 天')
    expect(model.hasContent).toBe(true)
  })

  it('labels event-pack credits and test credits without inventing a date', () => {
    expect(buildTicketWallet({
      entitlement: { mode: 'event_pack', eventCredits: 2 },
      coupons: null,
      availableCouponCount: 0,
      now,
    }).balance?.note).toBe('局包可用')

    expect(buildTicketWallet({
      entitlement: { mode: 'test', eventCredits: 1 },
      coupons: null,
      availableCouponCount: 0,
      now,
    }).balance?.note).toBe('测试额度')
  })

  it('prints the coupon amount and the earliest expiry, and never a wrong discount', () => {
    const model = buildTicketWallet({
      entitlement: null,
      coupons: [
        { status: 'used', discountType: 'fixed_amount', discountValue: 5000, validUntil: inDays(2) },
        { status: 'available', discountType: 'fixed_amount', discountValue: 2000, validUntil: inDays(8) },
        { status: 'available', discountType: 'fixed_amount', discountValue: 3000, validUntil: inDays(20) },
      ],
      availableCouponCount: 2,
      now,
    })
    expect(model.coupon).toEqual({ value: '¥20 立减', note: '8 天后过期' })
    expect(model.hasContent).toBe(true)
  })

  it('converts fixed amounts from cents to yuan, keeping sub-yuan precision', () => {
    const model = buildTicketWallet({
      entitlement: null,
      coupons: [{ status: 'available', discountType: 'fixed_amount', discountValue: 1990, validUntil: null }],
      availableCouponCount: 1,
      now,
    })
    expect(model.coupon?.value).toBe('¥19.9 立减')
  })

  it('prints the percentage coupon as the share the payment service actually takes off', () => {
    // paymentService.ts:1030 → amount * (value / 100), so 20 means 20% off.
    const model = buildTicketWallet({
      entitlement: null,
      coupons: [
        { status: 'available', discountType: 'percentage', discountValue: 20, validUntil: inDays(3) },
      ],
      availableCouponCount: 1,
      now,
    })
    expect(model.coupon?.value).toBe('立减 20%')
  })

  it('drops an expired coupon instead of advertising it', () => {
    const model = buildTicketWallet({
      entitlement: null,
      coupons: [
        { status: 'available', discountType: 'fixed_amount', discountValue: 2000, validUntil: inDays(-1) },
      ],
      availableCouponCount: 0,
      now,
    })
    expect(model.coupon).toBeNull()
    expect(model.hasContent).toBe(false)
  })

  it('keeps the amount when the expiry is unknown, but says nothing about a date', () => {
    const model = buildTicketWallet({
      entitlement: null,
      coupons: [{ status: 'available', discountType: 'fixed_amount', discountValue: 2000, validUntil: null }],
      availableCouponCount: 1,
      now,
    })
    expect(model.coupon).toEqual({ value: '¥20 立减', note: null })
  })

  it('falls back to a count when the coupon payload is not contracted', () => {
    const model = buildTicketWallet({
      entitlement: null,
      coupons: [],
      availableCouponCount: 2,
      now,
    })
    expect(model.coupon).toEqual({ value: '2 张券', note: null })
  })

  it('says nothing for an unknown discount type', () => {
    const model = buildTicketWallet({
      entitlement: null,
      coupons: [{ status: 'available', discountType: 'mystery', discountValue: 2000, validUntil: null }],
      availableCouponCount: 0,
      now,
    })
    expect(model.coupon).toBeNull()
  })
})
