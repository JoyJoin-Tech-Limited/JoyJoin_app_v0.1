import React from 'react'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MINI_PROGRAM_ROUTES } from '../../lib/onboarding/onboardingRoutes'
import { buildEntryCardFace } from '../../lib/onboarding/entryCardFace'
import { ARCHETYPE_BY_ID } from '@shared/personality/archetypeNames'
import { resolveOccupationDisplayLabel } from '@shared/occupations'
import { profileAnalytics } from '../../lib/analytics/profileAnalytics'
import { logError } from '../../lib/utils/logger'
import ProfilePage from './index'

const state = vi.hoisted(() => ({
  user: null as Record<string, unknown> | null,
  queryStates: new Map<string, Record<string, unknown>>(),
  enabledByKey: new Map<string, boolean>(),
  storyState: {} as Record<string, unknown>,
  storyEnabled: false,
  navigateTo: vi.fn(),
  switchTab: vi.fn(),
  showToast: vi.fn(),
  equipmentRefetch: vi.fn(),
  systemInfo: {} as Record<string, unknown>,
  storage: new Map<string, unknown>(),
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    navigateTo: state.navigateTo,
    switchTab: state.switchTab,
    showActionSheet: vi.fn(),
    showToast: state.showToast,
    reLaunch: vi.fn(),
    getSystemInfoSync: () => state.systemInfo,
    getStorageSync: (key: string) => state.storage.get(key),
    setStorageSync: (key: string, value: unknown) => { state.storage.set(key, value) },
  },
  useDidShow: vi.fn(),
  useDidHide: vi.fn(),
}))

vi.mock('../../lib/analytics/profileAnalytics', () => ({
  profileAnalytics: { track: vi.fn() },
}))

vi.mock('../../lib/utils/accessibility', () => ({
  getSystemReducedMotion: () => true,
}))

vi.mock('../../lib/utils/frameBudget', () => ({
  getDegradationTier: () => Promise.resolve('minimal'),
}))

vi.mock('@tarojs/components', () => ({
  View: ({ children, hoverClass: _hoverClass, ...props }: React.HTMLAttributes<HTMLDivElement> & { hoverClass?: string }) => <div {...props}>{children}</div>,
  Text: ({ children, ...props }: React.HTMLAttributes<HTMLSpanElement>) => <span {...props}>{children}</span>,
  Image: ({ lazyLoad: _lazyLoad, mode: _mode, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { lazyLoad?: boolean; mode?: string }) => <img {...props} />,
  ScrollView: ({ children, scrollY: _scrollY, enhanced: _enhanced, showScrollbar: _showScrollbar, ...props }: React.HTMLAttributes<HTMLDivElement> & { scrollY?: boolean; enhanced?: boolean; showScrollbar?: boolean }) => <div {...props}>{children}</div>,
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: string[]; enabled?: boolean }) => {
    const key = options.queryKey.join('/')
    state.enabledByKey.set(key, options.enabled !== false)
    return {
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: state.equipmentRefetch,
      ...state.queryStates.get(key),
    }
  },
}))

vi.mock('../../hooks/navigation/useMiniPageGate', () => ({
  useMiniPageGate: () => ({
    authLoading: false,
    authUser: state.user,
    renderGate: (node: React.ReactNode) => node,
  }),
}))

vi.mock('../../hooks/navigation/useCustomTabBarSync', () => ({
  useCustomTabBarSync: vi.fn(),
}))

vi.mock('../../lib/alang/useAlangMission', () => ({
  useStoryArchives: (enabled: boolean) => {
    state.storyEnabled = enabled
    return { data: [], isLoading: false, isError: false, ...state.storyState }
  },
}))

vi.mock('../../lib/alang/alangAccess', () => ({
  shouldShowAlangEntry: () => true,
}))

vi.mock('../../lib/alang/alangAssets', () => ({
  useAlangAssetSource: () => ({ src: '/story.webp', onError: vi.fn(), usingFallback: true }),
}))

vi.mock('../../lib/api/queryClient', () => ({
  queryClient: { invalidateQueries: vi.fn() },
}))

vi.mock('../../components/mascot/ArchetypeHead', () => ({
  default: () => <div data-testid='archetype-head' />,
}))

vi.mock('../../components/ui/JoyJoinIcon', () => ({
  default: () => <span data-testid='joyjoin-icon' />,
}))

vi.mock('../../components/ui/Card', () => ({
  default: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
}))

vi.mock('../../components/ui/Button', () => ({
  default: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
}))

vi.mock('../../lib/utils/archetypeAssets', () => ({
  // The hero seal renders the watercolour medallion for a resolved archetype;
  // an empty map would silently exercise the flat-head fallback instead.
  ARCHETYPE_ASSET_MAP: {
    corgi: {
      webp: 'https://cdn.test/archetype-corgi.webp',
      png: 'https://cdn.test/archetype-corgi.png',
    },
  },
}))

vi.mock('../../lib/utils/haptics', () => ({ haptics: vi.fn() }))
vi.mock('../../lib/utils/logger', () => ({ logError: vi.fn(), logInfo: vi.fn() }))
vi.mock('../../lib/payment/paymentEntry', () => ({ openMiniProgramPaymentPage: vi.fn() }))
vi.mock('../../lib/api/authSession', () => ({
  clearMiniProgramAuthSession: vi.fn(),
  getApiErrorStatusCode: vi.fn(),
  isUnauthorizedApiError: vi.fn(() => false),
}))

function makeUser(profileRedesignEnabled: boolean) {
  return {
    id: 'profile-user',
    nickname: '小悦',
    displayName: '小悦',
    archetype: 'corgi',
    primaryArchetype: 'corgi',
    nextStep: 'discover',
    experiencePoints: 0,
    profileEssentialComplete: false,
    profileExtendedComplete: false,
    features: {
      profileRedesignEnabled,
      alangEnabled: true,
      profilePixelAvatarEnabled: true,
      equipmentRewardsEnabled: true,
      personalStoryEnabled: true,
    },
  }
}

const follows = (a: HTMLElement, b: HTMLElement) =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

describe('Profile — 4-block reduction (sprint profile-page-reduction)', () => {
  beforeEach(() => {
    state.user = makeUser(true)
    state.queryStates.clear()
    state.enabledByKey.clear()
    state.storyState = { data: [] }
    state.storyEnabled = false
    state.systemInfo = {}
    state.storage.clear()
    state.queryStates.set('mini-program/equipment/me', {
      data: {
        archetypeId: 'corgi',
        outfit: {
          topItemId: 'top-1',
          bottomItemId: 'bottom-1',
          shoesItemId: 'shoes-1',
          accessoryItemId: 'accessory-1',
          version: 1,
        },
        inventory: [],
        recentItems: [],
        wallet: { fragmentBalance: 0, pityMisses: 0, pityTarget: 4 },
        pendingEntitlements: [],
        rewardsEnabled: true,
      },
    })
    state.navigateTo.mockReset()
    state.switchTab.mockReset()
    state.showToast.mockReset()
    state.equipmentRefetch.mockReset()
    ;(profileAnalytics.track as ReturnType<typeof vi.fn>).mockClear()
  })

  it('2026-12-07: the seal renders the archetype medallion, not a code placeholder', () => {
    const { container } = render(<ProfilePage />)

    expect(container.querySelector('.profile-page__identity-seal-art')).toBeTruthy()
    // Neither the old code placeholder nor the retired pixel paper-doll.
    expect(container.querySelector('.pixel-avatar')).toBeNull()
    expect(container.querySelector('.pixel-avatar-composite__body')).toBeNull()
  })

  it('AC-4: no growth widget on the page while XP stays wired', () => {
    const { container, getByTestId } = render(<ProfilePage />)

    expect(getByTestId('profile-v4')).toBeTruthy()
    // 2026-12-07: the growth card, its level plate and the streak capsule are
    // gone — their styles were deleted with the surfaces, and standing now
    // lives in the pass's hairline stub.
    expect(container.querySelector('[data-testid="profile-growth-line"]')).toBeNull()
    expect(container.querySelector('[data-testid="profile-data-band"]')).toBeNull()
    expect(container.querySelector('.profile-page__growth-card')).toBeNull()
    // ...but the XP request is untouched: the stub is its only consumer now.
    expect(state.enabledByKey.get('mini-program/gamification')).toBe(true)
  })

  it('keeps V4 visible when one optional request fails', () => {
    state.queryStates.set('mini-program/gamification', { isError: true })

    const { getByTestId, queryByText } = render(<ProfilePage />)

    expect(getByTestId('profile-v4')).toBeTruthy()
    expect(getByTestId('profile-entries')).toBeTruthy()
    expect(queryByText('个人资料简洁模式')).toBeNull()
  })

  it('uses compact mode only for an explicit false and stops V4-only requests', () => {
    state.user = makeUser(false)

    const { queryByTestId, getByLabelText } = render(<ProfilePage />)

    expect(queryByTestId('profile-v4')).toBeNull()
    expect(getByLabelText('个人资料简洁模式')).toBeTruthy()
    expect(state.enabledByKey.get('mini-program/gamification')).toBe(false)
    expect(state.enabledByKey.get('mini-program/equipment/me')).toBe(false)
  })

  it('AC-1: the page renders three surfaces in order — hero → entries → duo', () => {
    state.user = { ...makeUser(true), features: { ...makeUser(true).features, duoRegistrationEnabled: true } }
    state.queryStates.set('mini-program/shell/profile', {
      data: { stats: { eventsJoined: 4, connectionsCount: 2 }, coupons: { availableCount: 0 } },
    })
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [{ id: 'r1', poolId: 'pool-9', matchStatus: 'pending' }],
    })
    state.queryStates.set('mini-program/duo-status/pool-9', { data: { state: 'none' } })

    const { getByTestId, queryByTestId } = render(<ProfilePage />)
    const hero = getByTestId('profile-v4')
    const entries = getByTestId('profile-entries')
    const duo = getByTestId('profile-duo-card')

    expect(follows(hero, entries)).toBe(true)
    expect(follows(entries, duo)).toBe(true)
    // 2026-12-07 pass: the data band + standalone growth line merged INTO the
    // pass stub. Two surfaces on the first screen, not four bands.
    expect(queryByTestId('profile-data-band')).toBeNull()
    expect(queryByTestId('profile-growth-line')).toBeNull()
  })

  it('Q1: the hero is read-only and no longer opens profile-review as a viewer', () => {
    const { queryByTestId, container } = render(<ProfilePage />)

    // Read-only identity: no card tap, no report affordance, no avatar tap,
    // and no profile-review CTA (Q1 2026-12-03: the onboarding confirm page is
    // not a card viewer). 2026-12-07: the pass itself is never a button.
    expect(queryByTestId('profile-identity-copy-card')).toBeNull()
    expect(queryByTestId('profile-identity-affordance')).toBeNull()
    expect(queryByTestId('profile-partner-touch')).toBeNull()
    expect(queryByTestId('profile-entry-card-cta')).toBeNull()
    expect(container.querySelector('.profile-page__identity-body [role="button"]')).toBeNull()
    expect(container.querySelector('.profile-page__identity-seal [role="button"]')).toBeNull()
  })

  it('AC-7: the identity run is buildEntryCardFace output, verbatim', () => {
    state.user = {
      ...makeUser(true),
      standardizedOccupationId: 'product_manager',
      gender: 'female',
      age: 27,
      currentCity: '深圳',
      lifeStage: '职场新人',
    }

    // Same shared resolver the page uses — the assertion locks OWNERSHIP (the
    // page renders the builder's output) without re-typing the copy. The run is
    // role → life stage → city since 2026-12-07 (gender/age dropped: you know
    // them, and they invite a dating-app read).
    const expected = buildEntryCardFace({
      identityFacts: [
        resolveOccupationDisplayLabel({ standardizedOccupationId: 'product_manager' }),
        '职场新人',
        '深圳',
      ],
    })

    const { container, getByText, queryByText } = render(<ProfilePage />)

    expect(expected.identityLine).toBe('产品经理 · 职场新人 · 深圳')
    // 2026-12-08: the run is typeset as three weighted parts joined by 1rpx
    // rules, so the joined string is no longer one text node. The builder still
    // owns the copy (identityLine above); the page only owns the ink.
    const metaParts = Array.from(
      container.querySelectorAll('.profile-page__identity-meta-part'),
    ).map((node) => node.textContent)
    expect(metaParts).toEqual(['产品经理', '职场新人', '深圳'])
    expect(container.querySelectorAll('.profile-page__identity-meta-sep').length).toBe(2)
    expect(getByText('产品经理')).toBeTruthy()
    // Three inks (2026-12-08): the role leads, the stage recedes, the city is
    // the quietest thing on the row. Purely positional — the page never learns
    // which slot a fact came from, the builder owns order and dedupe.
    expect(
      Array.from(container.querySelectorAll('.profile-page__identity-meta-part')).map((node) => {
        const cls = node.getAttribute('class') ?? ''
        if (cls.includes('--lead')) return 'lead'
        return cls.includes('--mid') ? 'mid' : 'tail'
      }),
    ).toEqual(['lead', 'mid', 'tail'])
    // The thesis fact line + usage sentence left this surface: the archetype
    // used to appear three times on one card (pill, fact line, avatar).
    expect(queryByText('两件事，够开个头了')).toBeNull()
    expect(queryByText('三件事都能直接拿来开场')).toBeNull()
  })

  it('AC-7: a lone identity fact is not inked as the role', () => {
    // Regression (2026-12-08, caught by the rendered screenshot): with a single
    // fact the row still rendered `--lead`, so a lone 人生阶段 arrived as a
    // second bold line under the name and competed with it.
    state.user = { ...makeUser(true), lifeStage: '职场新人' }

    const { container } = render(<ProfilePage />)
    const parts = Array.from(container.querySelectorAll('.profile-page__identity-meta-part'))

    expect(parts.map((node) => node.textContent)).toEqual(['职场新人'])
    expect(parts[0].getAttribute('class')).toContain('--mid')
    expect(parts[0].getAttribute('class')).not.toContain('--lead')
    // No dangling rule beside a single fact.
    expect(container.querySelectorAll('.profile-page__identity-meta-sep').length).toBe(0)
  })

  it('AC-7: the summary degrades to no claim lines for a user with no facts', () => {
    const { container, queryByText } = render(<ProfilePage />)

    // archetype-only user: no run, no usage sentence, no dangling separator.
    expect(queryByText('两件事，够开个头了')).toBeNull()
    expect(container.querySelector('.profile-page__identity-usage')).toBeNull()
    expect(container.querySelector('.profile-page__identity-meta')).toBeNull()
  })

  it('AC-2: the user signature renders only when the profile holds one', () => {
    state.user = { ...makeUser(true), bio: '正在寻找探店搭子' }
    const { getByText, rerender, container } = render(<ProfilePage />)
    expect(getByText('正在寻找探店搭子')).toBeTruthy()

    state.user = makeUser(true)
    rerender(<ProfilePage />)
    expect(container.querySelector('.profile-page__identity-bio')).toBeNull()
  })

  it('AC-3: the stub carries standing + next milestone on ONE row', () => {
    state.queryStates.set('mini-program/shell/profile', {
      data: { stats: { eventsJoined: 4, connectionsCount: 2 }, coupons: { availableCount: 0 } },
    })
    state.queryStates.set('mini-program/gamification', {
      data: { currentLevel: 1, levelConfig: { nameCn: '新芽' } },
    })

    const { getByTestId } = render(<ProfilePage />)
    const stub = getByTestId('profile-stub')

    // Left leads with the count (the two ends never repeat a number), right is
    // the distance to the next label — both from `buildGrowthLine({compact})`.
    // No space is asserted before「Lv.」: `splitLevelLabel` trims it (flex items
    // drop trailing whitespace) and the 6rpx gap is owned by CSS instead.
    expect(stub.querySelector('.profile-page__identity-stub-left')?.textContent)
      .toMatch(/^4 局 · 悦历Lv\.\d$/)
    expect(stub.querySelector('.profile-page__identity-stub-right')?.textContent)
      .toBe('再 2 场 · 熟面孔')
  })

  it('AC-3: the stub hides while the sources load — never a placeholder 0', () => {
    state.queryStates.set('mini-program/shell/profile', { data: undefined, isLoading: true })
    const { queryByTestId } = render(<ProfilePage />)

    expect(queryByTestId('profile-stub')).toBeNull()
  })

  it('AC-3: the stub hides entirely when every stats source fails', () => {
    state.queryStates.set('mini-program/shell/profile', { isError: true })
    state.queryStates.set('mini-program/joined-events', { isError: true })
    state.queryStates.set('mini-program/gamification', { data: { currentLevel: 1 } })
    const { queryByTestId } = render(<ProfilePage />)

    expect(queryByTestId('profile-stub')).toBeNull()
  })

  it('AC-8: the story surface is one entry row, not an artwork card', () => {
    const { getByTestId, container } = render(<ProfilePage />)

    expect(getByTestId('profile-story-entry')).toBeTruthy()
    expect(container.querySelector('.profile-page__story-image')).toBeNull()
    expect(container.querySelector('.profile-page__story-card')).toBeNull()
  })

  it('hides the personal story row while its rollout flag is disabled', () => {
    state.user = {
      ...makeUser(true),
      features: { ...makeUser(true).features, personalStoryEnabled: false },
    }

    const { queryByTestId } = render(<ProfilePage />)

    expect(queryByTestId('profile-story-entry')).toBeNull()
    expect(state.navigateTo).not.toHaveBeenCalled()
  })

  it('AC-8: the story row note carries the latest chapter, then pending experiences', () => {
    state.queryStates.set('mini-program/personal-story/profile-teaser', {
      data: {
        story: {
          chapters: [
            // Real server title format (formatPersonalStoryChapterTitle);
            // the display strips the date prefix so it never renders twice.
            { id: 'c1', title: '2026.10.10 · 第一次破冰', body: '', activityType: 'blind_box', occurredAt: '2026-10-10T12:00:00Z' },
            { id: 'c2', title: '2026.10.18 · 深夜食堂局', body: '', activityType: 'blind_box', occurredAt: '2026-10-18T12:00:00Z' },
          ],
        },
        pendingExperienceCount: 0,
        aiEnabled: false,
        canUpdate: false,
        updateJob: null,
      },
    })

    const { getByText, rerender, queryByText } = render(<ProfilePage />)
    expect(getByText('第 2 章 · 深夜食堂局')).toBeTruthy()

    state.queryStates.set('mini-program/personal-story/profile-teaser', {
      data: {
        story: { chapters: [] },
        pendingExperienceCount: 2,
        aiEnabled: false,
        canUpdate: false,
        updateJob: null,
      },
    })
    rerender(<ProfilePage />)
    expect(getByText('2 段新经历待写成')).toBeTruthy()
    expect(queryByText('第 2 章 · 深夜食堂局')).toBeNull()
  })

  it('AC-8: settings closes the entry list, outside the top navigation', () => {
    const { getByTestId } = render(<ProfilePage />)
    const settings = getByTestId('profile-settings-entry')
    const story = getByTestId('profile-story-entry')
    const report = getByTestId('profile-report-entry')
    const edit = getByTestId('profile-edit-entry')
    const card = getByTestId('profile-entry-card')
    const entries = getByTestId('profile-entries')

    expect(getByTestId('profile-top-navigation').contains(settings)).toBe(false)
    expect(entries.contains(settings)).toBe(true)
    // 2026-12-08: the card leads (it is the object the tab is about), then the
    // self-service rows (explain me → correct me), then browsing, then utility.
    // Settings must stay last.
    expect(follows(card, report)).toBe(true)
    expect(follows(report, edit)).toBe(true)
    expect(follows(edit, story)).toBe(true)
    expect(follows(story, settings)).toBe(true)

    fireEvent.click(settings)
    expect(state.navigateTo).toHaveBeenCalledWith({ url: MINI_PROGRAM_ROUTES.profileSettings })
  })

  it('shows a visible recovery message when the settings subpackage does not open', async () => {
    state.navigateTo.mockRejectedValueOnce(new Error('subpackage unavailable'))
    state.showToast.mockResolvedValueOnce(undefined)
    const { getByTestId } = render(<ProfilePage />)

    fireEvent.click(getByTestId('profile-settings-entry'))

    await waitFor(() => expect(state.showToast).toHaveBeenCalledWith({
      title: '设置没有打开，请稍后再试',
      icon: 'none',
    }))
    expect(logError).toHaveBeenCalledWith('profile:open_settings_fail', {
      error: 'Error: subpackage unavailable',
    })
  })

  // 2026-12-08: the card itself was unreachable, and a naive link would have
  // bounced the user to 发现 (the page is an onboarding step). Review mode makes
  // it a stable destination; the row is the handle.
  it('AC-11: 我的入场卡 opens the card in review mode in one tap', () => {
    const { getByTestId } = render(<ProfilePage />)

    expect(getByTestId('profile-entry-card').textContent).toContain('我的入场卡')

    fireEvent.click(getByTestId('profile-entry-card'))

    expect(state.navigateTo).toHaveBeenCalledWith({
      url: `${MINI_PROGRAM_ROUTES.profileReview}?mode=review`,
    })
    expect(profileAnalytics.track).toHaveBeenCalledWith(
      'profile_menu_tap',
      { menu: 'entry_card' },
    )
  })

  it('AC-11: a failed card push keeps the page usable and says so', async () => {
    state.navigateTo.mockRejectedValueOnce(new Error('subpackage unavailable'))
    state.showToast.mockResolvedValueOnce(undefined)
    const { getByTestId } = render(<ProfilePage />)

    fireEvent.click(getByTestId('profile-entry-card'))

    await waitFor(() => expect(state.showToast).toHaveBeenCalledWith({
      title: '入场卡没有打开，请稍后再试',
      icon: 'none',
    }))
    expect(logError).toHaveBeenCalledWith('profile:open_entry_card_fail', {
      error: 'Error: subpackage unavailable',
    })
  })

  // A mid-onboarding user still owes a step, so the card is not theirs to
  // revisit yet — and tapping it would be replaced straight back to that step.
  // The row waits for the same disposition the card itself honours.
  it('AC-11: the card row waits until the profile has no owed step', () => {
    state.user = { ...makeUser(true), nextStep: 'personality-test' }
    const { queryByTestId } = render(<ProfilePage />)
    expect(queryByTestId('profile-entry-card')).toBeNull()
  })

  // 2026-12-08: the tab could explain and correct itself nowhere. The report had
  // no path at all for a completed user (the results page is only reachable
  // through the onboarding step machine), and edit sat two taps inside a
  // utility page. Both rows are one tap and both are gated on the redesign flag.
  it('AC-10: the report row opens the stored result in one tap', () => {
    const { getByTestId } = render(<ProfilePage />)

    expect(getByTestId('profile-report-entry').textContent).toContain('回看氛围报告')

    fireEvent.click(getByTestId('profile-report-entry'))

    expect(state.navigateTo).toHaveBeenCalledWith({
      url: `${MINI_PROGRAM_ROUTES.personalityTestResults}?source=profile`,
    })
    expect(profileAnalytics.track).toHaveBeenCalledWith(
      'profile_personality_action_tap',
      { source: 'entry_row' },
    )
  })

  it('AC-10: a user without an archetype gets 完成氛围测试, never a dead 回看', () => {
    state.user = { ...makeUser(true), archetype: null, primaryArchetype: null }

    const { getByTestId, queryByText } = render(<ProfilePage />)

    expect(getByTestId('profile-report-entry').textContent).toContain('完成氛围测试')
    expect(queryByText('回看氛围报告')).toBeNull()

    fireEvent.click(getByTestId('profile-report-entry'))
    expect(state.navigateTo).toHaveBeenCalledWith({
      url: `${MINI_PROGRAM_ROUTES.personalityTest}?source=profile`,
    })
  })

  it('AC-10: the edit row opens 编辑资料 in one tap and records the menu', () => {
    const { getByTestId } = render(<ProfilePage />)

    fireEvent.click(getByTestId('profile-edit-entry'))

    expect(state.navigateTo).toHaveBeenCalledWith({
      url: MINI_PROGRAM_ROUTES.editProfile,
    })
    expect(profileAnalytics.track).toHaveBeenCalledWith(
      'profile_menu_tap',
      { menu: 'edit-profile', source: 'profile_entries' },
    )
  })

  it('AC-10: a failed edit push keeps the page usable and says so', async () => {
    state.navigateTo.mockRejectedValueOnce(new Error('subpackage unavailable'))
    state.showToast.mockResolvedValueOnce(undefined)
    const { getByTestId } = render(<ProfilePage />)

    fireEvent.click(getByTestId('profile-edit-entry'))

    await waitFor(() => expect(state.showToast).toHaveBeenCalledWith({
      title: '资料页没有打开，请稍后再试',
      icon: 'none',
    }))
    expect(logError).toHaveBeenCalledWith('profile:open_edit_fail', {
      error: 'Error: subpackage unavailable',
    })
  })

  it('AC-10: the new rows leave with the redesign flag', () => {
    state.user = makeUser(false)

    const { queryByTestId } = render(<ProfilePage />)

    expect(queryByTestId('profile-entry-card')).toBeNull()
    expect(queryByTestId('profile-report-entry')).toBeNull()
    expect(queryByTestId('profile-edit-entry')).toBeNull()
  })

  it('AC-9: the 票夹 card is fail-closed while the user holds nothing', () => {
    const { queryByTestId } = render(<ProfilePage />)

    expect(queryByTestId('profile-wallet')).toBeNull()
    expect(queryByTestId('profile-wallet-cta')).toBeNull()
    // 优惠券 is no longer a list row: the wallet absorbed it (one fact, one home).
    expect(queryByTestId('profile-coupon-entry')).toBeNull()
    // The fixed pill row is gone for good (pass pill included).
    expect(queryByTestId('profile-entitlement-strip')).toBeNull()
    expect(queryByTestId('profile-entitlement-pill-pass')).toBeNull()
  })

  it('AC-9: the 票夹 prints credits, card days and the coupon, and its CTA opens 发现', () => {
    const expiresAt = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString()
    state.queryStates.set('mini-program/shell/profile', {
      data: {
        stats: { eventsJoined: 0, connectionsCount: 0 },
        coupons: {
          availableCount: 1,
          coupons: [
            {
              status: 'available',
              discountType: 'fixed_amount',
              discountValue: 2000,
              validUntil: expiresAt,
            },
          ],
        },
        entitlement: {
          mode: 'subscription',
          eventCredits: 3,
          subscription: { planType: 'monthly', daysRemaining: 12 },
        },
      },
    })

    const { getByTestId, getByText } = render(<ProfilePage />)

    expect(getByTestId('profile-wallet')).toBeTruthy()
    expect(getByText('3')).toBeTruthy()
    expect(getByText('局可用')).toBeTruthy()
    expect(getByText('悦聚月卡剩 12 天')).toBeTruthy()
    expect(getByText('¥20 立减')).toBeTruthy()
    expect(getByText('8 天后过期')).toBeTruthy()

    fireEvent.click(getByTestId('profile-wallet-cta'))
    expect(state.switchTab).toHaveBeenCalledWith({ url: MINI_PROGRAM_ROUTES.discover })
    expect(profileAnalytics.track).toHaveBeenCalledWith(
      'profile_entitlement_pill_tap',
      { pill: 'wallet_cta' },
    )
    expect(state.navigateTo).not.toHaveBeenCalled()
  })

  it('AC-9: the Duo card owns the single CTA — the 票夹 stays read-only while it is up', () => {
    const user = makeUser(true)
    state.user = { ...user, features: { ...user.features, duoRegistrationEnabled: true } }
    state.queryStates.set('mini-program/shell/profile', {
      data: {
        stats: { eventsJoined: 0, connectionsCount: 0 },
        coupons: {
          availableCount: 1,
          coupons: [
            { status: 'available', discountType: 'fixed_amount', discountValue: 2000, validUntil: null },
          ],
        },
      },
    })
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [
        {
          id: 'reg-p1',
          poolId: 'pool-1',
          matchStatus: 'pending',
          poolDateTime: '2099-01-01T11:30:00.000Z',
        },
      ],
    })

    const { getByTestId, queryByTestId } = render(<ProfilePage />)

    expect(getByTestId('profile-wallet')).toBeTruthy()
    expect(queryByTestId('profile-wallet-cta')).toBeNull()
    expect(getByTestId('profile-duo-card')).toBeTruthy()
    expect(getByTestId('profile-duo-card-cta')).toBeTruthy()
  })

  it('AC-5: quest, foil sweep and the signature nudge are gone', () => {
    const { queryByTestId, container } = render(<ProfilePage />)

    expect(queryByTestId('profile-quest')).toBeNull()
    expect(queryByTestId('profile-foil-sweep')).toBeNull()
    expect(queryByTestId('profile-bio-prompt')).toBeNull()
    expect(container.querySelector('.profile-page__identity-foil-sweep')).toBeNull()
  })

  it('AC-8: the badge wall entry and the next-event row left the page', () => {
    state.queryStates.set('mini-program/shell/profile', {
      data: { stats: { eventsJoined: 4, connectionsCount: 0 }, coupons: { availableCount: 0 } },
    })
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [{ id: 'reg-p1', matchStatus: 'pending', poolDateTime: '2099-01-01T11:30:00.000Z' }],
    })

    const { queryByTestId } = render(<ProfilePage />)
    expect(queryByTestId('profile-milestones-entry')).toBeNull()
    expect(queryByTestId('profile-next-event')).toBeNull()
    expect(queryByTestId('profile-more-services')).toBeNull()
  })

  it('keeps the primary Profile entry actionable without service clutter', () => {
    const { getByTestId, queryByTestId } = render(<ProfilePage />)

    fireEvent.click(getByTestId('profile-story-entry'))

    expect(state.navigateTo).toHaveBeenCalledTimes(1)
    expect(state.navigateTo).toHaveBeenCalledWith({ url: MINI_PROGRAM_ROUTES.personalStory })
    expect(queryByTestId('profile-more-services')).toBeNull()
  })

  it('P2-4: Duo card shows for a pending registration and navigates to the invite duo lane', () => {
    const duoFeatures = { ...makeUser(true).features, duoRegistrationEnabled: true }
    state.user = { ...makeUser(true), features: duoFeatures }
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [{ id: 'r1', poolId: 'pool-9', matchStatus: 'pending' }],
    })
    state.queryStates.set('mini-program/duo-status/pool-9', { data: { state: 'none' } })
    state.navigateTo.mockClear()

    const { getByTestId, getByText } = render(<ProfilePage />)
    expect(getByTestId('profile-duo-card')).toBeTruthy()
    expect(getByText('你报名的那场局，还差一位同桌')).toBeTruthy()

    fireEvent.click(getByTestId('profile-duo-card-cta'))
    expect(state.navigateTo).toHaveBeenCalledWith({
      url: `${MINI_PROGRAM_ROUTES.invite}?poolId=pool-9`,
    })
  })

  it('P2-4: Duo card never occupies a slot without a pending registration', () => {
    state.user = { ...makeUser(true), features: { ...makeUser(true).features, duoRegistrationEnabled: true } }
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [{ id: 'r1', poolId: 'pool-9', matchStatus: 'matched' }],
    })

    const { queryByTestId } = render(<ProfilePage />)
    expect(queryByTestId('profile-duo-card')).toBeNull()
  })

  it('P2-4: Duo card hides when the pool is already duo-bound', () => {
    const duoFeatures = { ...makeUser(true).features, duoRegistrationEnabled: true }
    state.user = { ...makeUser(true), features: duoFeatures }
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [{ id: 'r1', poolId: 'pool-9', matchStatus: 'pending' }],
    })
    state.queryStates.set('mini-program/duo-status/pool-9', { data: { state: 'bound' } })

    const { queryByTestId } = render(<ProfilePage />)
    expect(queryByTestId('profile-duo-card')).toBeNull()
  })

  it('P2-4: dismiss writes a 72h per-pool snooze and hides the card', async () => {
    const duoFeatures = { ...makeUser(true).features, duoRegistrationEnabled: true }
    state.user = { ...makeUser(true), features: duoFeatures }
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [{ id: 'r1', poolId: 'pool-9', matchStatus: 'pending' }],
    })
    state.queryStates.set('mini-program/duo-status/pool-9', { data: { state: 'none' } })

    const { getByTestId, queryByTestId } = render(<ProfilePage />)
    expect(getByTestId('profile-duo-card')).toBeTruthy()

    fireEvent.click(getByTestId('profile-duo-card-dismiss'))
    await waitFor(() => expect(queryByTestId('profile-duo-card')).toBeNull(), { timeout: 1000 })
    expect(typeof state.storage.get('jj_profile_duo_card_dismissed:pool-9')).toBe('number')
  })

  it('2026-11-17 title parity: 我的 lives in the fixed nav, no duplicated hero title', () => {
    const { getByTestId } = render(<ProfilePage />)
    const nav = getByTestId('profile-top-navigation')

    expect(nav.querySelector('.tab-page-nav__title')?.textContent).toBe('我的')
    expect(document.querySelector('.profile-page__large-title')).toBeNull()
    // AC-5: the quiet date line left with the meta row.
    expect(document.querySelector('[data-testid="profile-date-line"]')).toBeNull()
  })

  it('2026-12-07: the pass is one object — window → seal → name → type line', () => {
    const { getByTestId } = render(<ProfilePage />)
    const stage = getByTestId('profile-v4')

    // 1. art window (scene host taller than the window so the pavement crops)
    expect(stage.querySelector('.profile-page__identity-stage-window')).toBeTruthy()
    expect(stage.querySelector('.profile-page__identity-stage-scene .identity-stage')).toBeTruthy()
    // The scene's content slot stays empty so it cannot compete for layout.
    expect(stage.querySelector('.identity-stage__content')?.children.length).toBe(0)
    // 2-4. seal, then the text block, then the stub.
    expect(stage.querySelector('.profile-page__identity-seal')).toBeTruthy()
    expect(stage.querySelector('.profile-page__identity-body')).toBeTruthy()
  })

  it('2026-12-07 quiet-identity pass: archetype + tribe are TYPE, not two pills', () => {
    state.user = {
      ...makeUser(true),
      lifeStage: '探索生活的新阶段',
      gender: 'female',
    }
    const { container, getByText, rerender } = render(<ProfilePage />)

    // The archetype used to render three times on one card (pill, fact line,
    // avatar). It is now one accent word beside the tribe name.
    expect(container.querySelectorAll('.profile-page__identity-tag').length).toBe(0)
    expect(container.querySelector('.profile-page__identity-type')).toBeTruthy()
    expect(getByText(ARCHETYPE_BY_ID.corgi.nameCn)).toBeTruthy()
    // The context run comes from the face builder, not a local join.
    expect(getByText(buildEntryCardFace({
      identityFacts: ['探索生活的新阶段'],
    }).identityLine)).toBeTruthy()

    // No meta run at all when neither field exists — never an empty gap.
    state.user = makeUser(true)
    rerender(<ProfilePage />)
    expect(container.querySelector('.profile-page__identity-meta')).toBeNull()
  })

  it('2026-12-07: one depiction — the watercolour seal, never a full-body sprite', () => {
    const { container } = render(<ProfilePage />)

    expect(container.querySelector('.profile-page__identity-seal-disc')).toBeTruthy()
    // The pixel paper-doll is gone from this page: it was the same archetype
    // drawn a second time and the only element carrying no information.
    expect(container.querySelector('.profile-page__partner-visual')).toBeNull()
    expect(container.querySelector('.pixel-avatar-composite')).toBeNull()
    expect(container.querySelector('[data-testid="profile-partner-breath"]')).toBeNull()
  })

  it('2026-12-07: the hero is identical with the pixel-avatar flag off', () => {
    state.user = {
      ...makeUser(true),
      features: {
        ...makeUser(true).features,
        profilePixelAvatarEnabled: false,
      },
    }

    const { container } = render(<ProfilePage />)

    // The flag still gates the equipment guidance dock, but it no longer
    // chooses the hero's art — one depiction, one composition.
    expect(container.querySelector('.profile-page__identity-seal')).toBeTruthy()
    expect(container.querySelector('.profile-page__partner-visual')).toBeNull()
  })

  it('2026-12-07: a user with no archetype gets the brand mark + honest copy', () => {
    state.user = { ...makeUser(true), archetype: null, primaryArchetype: null }
    const { container, getByText, queryByText } = render(<ProfilePage />)

    expect(container.querySelector('[aria-label="未知人格原型"]')).toBeTruthy()
    expect(getByText('氛围原型待解锁')).toBeTruthy()
    // No dangling tribe separator without an archetype.
    expect(queryByText('·')).toBeNull()
  })

  it('emits the fallback-row analytics source when the compact personality action is used', () => {
    state.user = makeUser(false)
    state.navigateTo.mockClear()
    ;(profileAnalytics.track as ReturnType<typeof vi.fn>).mockClear()

    const { getByLabelText } = render(<ProfilePage />)
    fireEvent.click(getByLabelText('回看氛围报告'))

    expect(state.navigateTo).toHaveBeenCalledWith({
      url: `${MINI_PROGRAM_ROUTES.personalityTestResults}?source=profile`,
    })
    expect(profileAnalytics.track).toHaveBeenCalledWith(
      'profile_personality_action_tap',
      { source: 'fallback_row' },
    )
  })

  it('prompts the personality test in compact mode when no archetype exists', () => {
    state.user = { ...makeUser(false), archetype: null, primaryArchetype: null }
    state.navigateTo.mockClear()

    const { getByText, getByLabelText } = render(<ProfilePage />)
    expect(getByText('完成氛围测试')).toBeTruthy()

    fireEvent.click(getByLabelText('完成氛围测试'))
    expect(state.navigateTo).toHaveBeenCalledWith({
      url: `${MINI_PROGRAM_ROUTES.personalityTest}?source=profile`,
    })
  })

  it('shows a toast when the personality report does not open (compact mode)', async () => {
    state.user = makeUser(false)
    state.navigateTo.mockRejectedValueOnce(new Error('navigation failed'))
    state.showToast.mockResolvedValueOnce(undefined)
    const { getByLabelText } = render(<ProfilePage />)

    fireEvent.click(getByLabelText('回看氛围报告'))

    await waitFor(() => expect(state.showToast).toHaveBeenCalledWith({
      title: '报告没有打开，请稍后再试',
      icon: 'none',
    }))
  })

  it('shows a toast when the personality test entry does not open (compact mode)', async () => {
    state.user = { ...makeUser(false), archetype: null, primaryArchetype: null }
    state.navigateTo.mockRejectedValueOnce(new Error('navigation failed'))
    state.showToast.mockResolvedValueOnce(undefined)
    const { getByLabelText } = render(<ProfilePage />)

    fireEvent.click(getByLabelText('完成氛围测试'))

    await waitFor(() => expect(state.showToast).toHaveBeenCalledWith({
      title: '测评没有打开，请稍后再试',
      icon: 'none',
    }))
  })
})
