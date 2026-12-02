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
  ARCHETYPE_ASSET_MAP: {},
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

  it('does not layer the code placeholder behind an available pixel character', () => {
    const { container } = render(<ProfilePage />)

    expect(container.querySelector('.pixel-avatar-composite__body')).toBeTruthy()
    expect(container.querySelector('.pixel-avatar')).toBeNull()
  })

  it('AC-4: the growth card leaves the page while XP stays wired', () => {
    const { container, getByTestId } = render(<ProfilePage />)

    expect(getByTestId('profile-v4')).toBeTruthy()
    // AC-4: no growth card, no level plate, no streak capsule on this page.
    expect(container.querySelector('.profile-page__growth-card')).toBeNull()
    expect(container.querySelector('.profile-page__level-plate')).toBeNull()
    expect(container.querySelector('.profile-page__streak-capsule')).toBeNull()
    // ...but the XP request is untouched (next sprint owns the rewiring).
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

  it('AC-1: the four blocks render in order — hero → band → entries → duo', () => {
    state.user = { ...makeUser(true), features: { ...makeUser(true).features, duoRegistrationEnabled: true } }
    state.queryStates.set('mini-program/shell/profile', {
      data: { stats: { eventsJoined: 4, connectionsCount: 2 }, coupons: { availableCount: 0 } },
    })
    state.queryStates.set('mini-program/my-pool-registrations', {
      data: [{ id: 'r1', poolId: 'pool-9', matchStatus: 'pending' }],
    })
    state.queryStates.set('mini-program/duo-status/pool-9', { data: { state: 'none' } })

    const { getByTestId } = render(<ProfilePage />)
    const hero = getByTestId('profile-v4')
    const band = getByTestId('profile-data-band')
    const entries = getByTestId('profile-entries')
    const duo = getByTestId('profile-duo-card')

    expect(follows(hero, band)).toBe(true)
    expect(follows(band, entries)).toBe(true)
    expect(follows(entries, duo)).toBe(true)
  })

  it('AC-2: the hero keeps exactly one action and it opens the full entry card', async () => {
    const { getByTestId, queryByTestId, container } = render(<ProfilePage />)

    // Read-only identity: no card tap, no report affordance, no avatar tap.
    expect(queryByTestId('profile-identity-copy-card')).toBeNull()
    expect(queryByTestId('profile-identity-affordance')).toBeNull()
    expect(queryByTestId('profile-partner-touch')).toBeNull()
    expect(container.querySelector('[role="button"] .profile-page__identity-copy')).toBeNull()

    fireEvent.click(getByTestId('profile-entry-card-cta'))

    await waitFor(() => expect(state.navigateTo).toHaveBeenCalledWith({
      url: MINI_PROGRAM_ROUTES.profileReview,
    }))
    expect(profileAnalytics.track).toHaveBeenCalledWith('profile_menu_tap', { menu: 'entry-card' })
  })

  it('AC-2: a failed entry-card navigation surfaces a recovery toast', async () => {
    state.navigateTo.mockRejectedValueOnce(new Error('subpackage unavailable'))
    const { getByTestId } = render(<ProfilePage />)

    fireEvent.click(getByTestId('profile-entry-card-cta'))

    await waitFor(() => expect(state.showToast).toHaveBeenCalledWith({
      title: '入场卡没有打开，请稍后再试',
      icon: 'none',
    }))
    expect(logError).toHaveBeenCalledWith('profile:open_entry_card_fail', {
      error: 'Error: subpackage unavailable',
    })
  })

  it('AC-7: the hero summary is buildEntryCardFace output, verbatim', () => {
    state.user = {
      ...makeUser(true),
      standardizedOccupationId: 'product_manager',
      gender: 'female',
      age: 27,
      currentCity: '深圳',
      lifeStage: '职场新人',
    }

    // Same shared resolvers the page uses — the assertion locks OWNERSHIP (the
    // page renders the builder's output) without re-typing the copy.
    const expected = buildEntryCardFace({
      occupationLabel: resolveOccupationDisplayLabel({ standardizedOccupationId: 'product_manager' }),
      archetypeName: ARCHETYPE_BY_ID.corgi.nameCn,
      identityFacts: ['女生', '27岁', '深圳'],
      lifeStage: '职场新人',
    })

    const { getByText } = render(<ProfilePage />)

    expect(expected.thesis.facts).toHaveLength(2)
    expect(getByText(expected.identityLine)).toBeTruthy()
    expect(getByText(expected.thesis.facts.join(' · '))).toBeTruthy()
    expect(getByText(expected.thesis.usageLine!)).toBeTruthy()
  })

  it('AC-7: the summary degrades to no claim lines for a user with no facts', () => {
    const { container, queryByText } = render(<ProfilePage />)

    // archetype-only user: one fact, no usage sentence, no dangling separator.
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

  it('AC-3: the data band carries at most three facts and no progress rows', () => {
    state.queryStates.set('mini-program/shell/profile', {
      data: { stats: { eventsJoined: 4, connectionsCount: 2 }, coupons: { availableCount: 0 } },
    })

    const { getByTestId, container } = render(<ProfilePage />)
    const band = getByTestId('profile-data-band')

    // 已参加 4 局 · 连接 2 · 资料完成度 30% (archetype-only completion)
    expect(band.textContent).toBe('已参加 4 局 · 连接 2 · 资料完成度 30%')
    expect(band.textContent!.split(' · ')).toHaveLength(3)
    // P2-1 progress strips are gone: the band is a read fact, not a widget.
    expect(container.querySelector('.profile-page__data-band-progress-row')).toBeNull()
    expect(container.querySelector('.profile-page__data-band-mini-progress')).toBeNull()
  })

  it('AC-3: the band is read-only — no per-fact tap targets', () => {
    state.queryStates.set('mini-program/shell/profile', {
      data: { stats: { eventsJoined: 4, connectionsCount: 2 }, coupons: { availableCount: 0 } },
    })

    const { getByTestId, queryByRole } = render(<ProfilePage />)
    fireEvent.click(getByTestId('profile-data-band'))

    expect(state.switchTab).not.toHaveBeenCalled()
    expect(state.navigateTo).not.toHaveBeenCalled()
    expect(queryByRole('button', { name: /去完善资料|查看资料/ })).toBeNull()
  })

  it('AC-3: the band hides while stats load — never a placeholder 0', () => {
    state.queryStates.set('mini-program/shell/profile', { data: undefined, isLoading: true })
    const { queryByTestId } = render(<ProfilePage />)

    expect(queryByTestId('profile-data-band')).toBeNull()
  })

  it('AC-3: the band hides entirely when every stats source fails', () => {
    state.queryStates.set('mini-program/shell/profile', { isError: true })
    state.queryStates.set('mini-program/joined-events', { isError: true })
    const { queryByTestId } = render(<ProfilePage />)

    expect(queryByTestId('profile-data-band')).toBeNull()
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
    const entries = getByTestId('profile-entries')

    expect(getByTestId('profile-top-navigation').contains(settings)).toBe(false)
    expect(entries.contains(settings)).toBe(true)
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

  it('AC-9: coupons are a list row only while the user holds one', () => {
    const { queryByTestId } = render(<ProfilePage />)
    expect(queryByTestId('profile-coupon-entry')).toBeNull()
    // The fixed pill row is gone for good (pass pill included).
    expect(queryByTestId('profile-entitlement-strip')).toBeNull()
    expect(queryByTestId('profile-entitlement-pill-pass')).toBeNull()
  })

  it('AC-9: the coupon row opens 权益 and keeps its existing analytics event', () => {
    state.queryStates.set('mini-program/shell/profile', {
      data: { stats: { eventsJoined: 0, connectionsCount: 0 }, coupons: { availableCount: 2 } },
    })

    const { getByTestId, getByText } = render(<ProfilePage />)
    expect(getByText('2 张可用')).toBeTruthy()

    fireEvent.click(getByTestId('profile-coupon-entry'))
    expect(state.navigateTo).toHaveBeenCalledWith({ url: MINI_PROGRAM_ROUTES.rewards })
    expect(profileAnalytics.track).toHaveBeenCalledWith(
      'profile_entitlement_pill_tap',
      { pill: 'coupon' },
    )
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

  it('2026-11-17: stage height is content-driven — the column sits in a flow body above the art backdrop', () => {
    const { getByTestId } = render(<ProfilePage />)
    const stage = getByTestId('profile-v4')
    const body = stage.querySelector('.profile-page__identity-stage-body')

    expect(body).toBeTruthy()
    expect(stage.querySelector('.profile-page__identity-stage-art .identity-stage')).toBeTruthy()
    // The scene's content slot stays empty so it cannot compete for layout.
    expect(stage.querySelector('.identity-stage__content')?.children.length).toBe(0)
  })

  it('2026-11-17 quiet-identity pass: two brand pills only, context rides the face line', () => {
    state.user = {
      ...makeUser(true),
      lifeStage: '探索生活的新阶段',
      gender: 'female',
    }
    const { container, getByText, rerender } = render(<ProfilePage />)

    // Only the archetype + tribe pills remain; stage/gender are not chips.
    expect(container.querySelectorAll('.profile-page__identity-tag').length).toBe(2)
    expect(container.querySelector('.profile-page__identity-tag--stage')).toBeNull()
    expect(container.querySelector('.profile-page__identity-tag--gender')).toBeNull()
    // The context run comes from the face builder, not a local join.
    expect(getByText(buildEntryCardFace({
      archetypeName: ARCHETYPE_BY_ID.corgi.nameCn,
      identityFacts: ['女生', '', ''],
      lifeStage: '探索生活的新阶段',
    }).identityLine)).toBeTruthy()

    // No meta run at all when neither field exists — never an empty gap.
    state.user = makeUser(true)
    rerender(<ProfilePage />)
    expect(container.querySelector('.profile-page__identity-meta')).toBeNull()
  })

  it('AC-5: the avatar keeps only its breath — no tap target', () => {
    const { getByTestId, queryByTestId, container } = render(<ProfilePage />)

    expect(getByTestId('profile-partner-breath')).toBeTruthy()
    expect(queryByTestId('profile-partner-touch')).toBeNull()
    expect(container.querySelector('.profile-page__partner-halo')).toBeNull()
  })

  it('keeps the archetype circle icon visible in pixel mode', () => {
    const { container, getAllByTestId } = render(<ProfilePage />)

    // Request-4 regression lock: the circle icon renders even with the pixel
    // avatar on. The corner class emblem was removed (2026-07-29) as redundant
    // with this circle icon.
    expect(container.querySelector('.profile-page__identity-avatar')).toBeTruthy()
    expect(container.querySelector('.profile-page__partner-emblem')).toBeNull()
    expect(getAllByTestId('archetype-head').length).toBeGreaterThanOrEqual(1)

    // Pixel-on: grounded above the stage floor — no --no-entry modifiers.
    expect(container.querySelector('.profile-page__partner-visual--no-entry')).toBeNull()
    expect(container.querySelector('.profile-page__identity-rail--no-entry')).toBeNull()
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

  it('grounds the avatar on the stage floor when the pixel avatar is off', () => {
    state.user = {
      ...makeUser(true),
      features: {
        ...makeUser(true).features,
        profilePixelAvatarEnabled: false,
      },
    }

    const { container, queryByTestId } = render(<ProfilePage />)

    // Circle icon still renders (request 4) in both pixel and non-pixel modes.
    expect(container.querySelector('.profile-page__identity-avatar')).toBeTruthy()
    expect(queryByTestId('profile-partner-breath')).toBeTruthy()

    // Non-pixel mode drops the avatar and the card rail to the stage floor
    // via the --no-entry modifiers.
    expect(container.querySelector('.profile-page__partner-visual--no-entry')).toBeTruthy()
    expect(container.querySelector('.profile-page__identity-rail--no-entry')).toBeTruthy()
  })

  it('gates the breathing animation off on degradation-tier devices', () => {
    state.systemInfo = { benchmarkLevel: 10 }
    const { container } = render(<ProfilePage />)

    expect(container.querySelector('.profile-page__partner-breath--no-breath')).toBeTruthy()
    expect(container.querySelector('.profile-page__partner-platform--no-pulse')).toBeTruthy()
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
