import {
  getJoinedEvents,
  getMyPoolRegistrations,
  getProfileShell,
  getUserGamificationInfo,
  type NotificationCountsResponse,
} from '@shared/api'
import {
  ARCHETYPE_BY_ID,
} from '@shared/personality/archetypeNames'
import { formatHSLAsRGBA, getArchetypeHSL, getContrastSafeArchetypeColor } from '@shared/archetypeColors'
import { getGuidanceTipCopy } from '@shared/copy/guidanceCopy'
import { resolveOccupationDisplayLabel } from '@shared/occupations'
import type { PersonalStoryResponse } from '@joyjoin/shared/schema'
import { useQuery } from '@tanstack/react-query'
import { ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import GuidanceTipCard from '../../components/guidance/GuidanceTipCard'
import { discoverAnalytics } from '../../lib/analytics/discoverAnalytics'
import ArchetypeHead from '../../components/mascot/ArchetypeHead'
import IdentityStageScene from '../../components/profile/IdentityStageScene'
import JoyJoinIcon from '../../components/ui/JoyJoinIcon'
import TabPageNav from '../../components/ui/TabPageNav'
import { profileAnalytics } from '../../lib/analytics/profileAnalytics'
import { useCustomTabBarSync } from '../../hooks/navigation/useCustomTabBarSync'
import { useTabRetapScroll } from '../../hooks/navigation/useTabRetap'
import { NOTIFICATION_COUNTS_KEY } from '../../hooks/useNotificationCounts'
import { useMiniPageGate } from '../../hooks/navigation/useMiniPageGate'
import { useDeviceTier } from '../../hooks/useDeviceTier'
import { useGuidanceQueue } from '../../hooks/useGuidanceQueue'
import { apiRequest } from '../../lib/api/api'
import { getXiaoyueExpressionAsset } from '../../lib/mascot/xiaoyueExpressions'
import { queryClient } from '../../lib/api/queryClient'
import { MINI_PROGRAM_ROUTES } from '../../lib/onboarding/onboardingRoutes'
import { buildEntryCardFace } from '../../lib/onboarding/entryCardFace'
import { ENTRY_CARD_FACT_SEPARATOR } from '../../lib/onboarding/entryCardThesis'
import { fetchMyEquipment } from '../../lib/profile/equipmentApi'
import { EQUIPMENT_ME_QUERY_KEY } from '../../lib/profile/equipmentQueryKeys'
import { writeProfileTabDotCount } from '../../lib/profile/profileTabDot'
import { isDuoCardSnoozed, snoozeDuoCard } from '../../lib/profile/duoCardSnooze'
import { getDuoStatus } from '../../lib/api/duo'
import { haptics } from '../../lib/utils/haptics'
import { getGenderLabel } from '../../lib/utils/genderLabel'
import { localAsset } from '../../lib/utils/cdnAssets'
import { logError } from '../../lib/utils/logger'
import { consumeTabEntrance } from '../../lib/utils/tabEntranceState'
import { shouldRefreshOnShow } from '../../lib/utils/showRefreshGate'
import { preloadRouteAssets, preloadPredictiveAssets } from '../../lib/utils/routePreloadAssets'
import './index.scss'
import {
  buildGrowthLine,
  getProfileCompletion,
  getProfilePersonalityActionLabel,
  getProfileV17DataPolicy,
  isProfileV17Enabled,
  ARCHETYPE_FAMILY_NAME,
  stripChapterDatePrefix,
} from './profileConstants'
import { useProfileScroll } from './useProfileScroll'
import ProfilePartnerVisual from './ProfilePartnerVisual'
import ProfileNavBell from './ProfileNavBell'
import { REGISTRATIONS_QUERY_KEY } from '../../lib/prefetchEngine'

/**
 * Age fact for the entry-card identity run. Only a real numeric age is a fact —
 * a missing value drops out of the run instead of becoming a placeholder.
 */
function getAgeLabel(value: number | string | null | undefined): string {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return `${Math.round(value)}岁`
  }
  if (typeof value === 'string' && value.trim() !== '') {
    return `${value.trim()}岁`
  }
  return ''
}

export default function ProfilePage() {
  const { authLoading, authUser, renderGate } = useMiniPageGate()
  const profileV17Enabled = isProfileV17Enabled(authUser)
  const profileV17DataPolicy = getProfileV17DataPolicy(authUser)
  const pixelAvatarEnabled = profileV17Enabled
    && authUser?.features?.profilePixelAvatarEnabled === true
  const deviceTier = useDeviceTier()
  const { navCondensed, handleScroll } = useProfileScroll()

  // (P0-5: useCustomTabBarSync moved below the equipment derivations — it
  // now consumes pendingEntitlementCount, which doesn't exist yet here.)

  // Warm own first-viewport assets + adjacent tabs' assets during idle so
  // the next tab switch paints instantly.
  useEffect(() => {
    preloadRouteAssets('pages/profile/index')
    preloadPredictiveAssets('pages/profile/index')
  }, [])

  const hasDidShowRef = useRef(false)
  // P0-9 playState gating: looping CSS animations (avatar breath, platform
  // pulse) pause while the tab page is hidden so background pages burn zero
  // frames. The hero has no tap surface since the reduction pass — the single
  // action owns the entry-card navigation, the avatar keeps its breath only.
  const [pageVisible, setPageVisible] = useState(true)
  useDidHide(() => {
    setPageVisible(false)
  })
  useDidShow(() => {
    setPageVisible(true)
    setDuoDismissing(false)
    const isFirstShow = !hasDidShowRef.current
    if (isFirstShow) {
      hasDidShowRef.current = true
    }
    if (isFirstShow) {
      return
    }
    if (authLoading || !authUser) return
    // Auth feature flags are server-owned, while the auth query is cached indefinitely.
    // Refresh on Profile appearance so newly enabled equipment is visible on-device —
    // but at most once per staleness window so tab switches stay instant.
    if (!shouldRefreshOnShow('profile')) return
    void queryClient.invalidateQueries({ queryKey: ['mini-program', 'auth-user'] })
    void queryClient.invalidateQueries({ queryKey: ['mini-program', 'joined-events'] })
    void queryClient.invalidateQueries({ queryKey: ['mini-program', 'shell/profile'] })
    void queryClient.invalidateQueries({ queryKey: NOTIFICATION_COUNTS_KEY })
    if (profileV17DataPolicy.gamificationEnabled) {
      void queryClient.invalidateQueries({ queryKey: ['mini-program', 'gamification'] })
    }
    if (profileV17DataPolicy.equipmentEnabled) {
      void queryClient.invalidateQueries({ queryKey: EQUIPMENT_ME_QUERY_KEY })
    }
  })

  const profileShellQuery = useQuery({
    queryKey: ['mini-program', 'shell/profile'],
    queryFn: () => getProfileShell(apiRequest),
    enabled: !authLoading && !!authUser,
    staleTime: 30_000,
  })
  // P0-2: cache-mirror of notification counts — Discover's active observer
  // is the single fetch loop (this reader never polls, enabled: false).
  // Fail-open: no cache yet → no badge. Profile useDidShow invalidates the
  // key; the refetch flows through Discover's live observer.
  const notificationCountsQuery = useQuery<NotificationCountsResponse>({
    queryKey: NOTIFICATION_COUNTS_KEY,
    enabled: false,
  })
  const notificationUnread = notificationCountsQuery.data?.total ?? 0

  // P1-5 quest line (PM memo §2): registrations come from the SAME cache key
  // the tab-bar sync already fetches app-wide — one shared fetch, no new
  // endpoint. Hide until loaded (fail-closed → no flash-then-hide for users
  // whose quest is already complete).
  const registrationsQuery = useQuery({
    queryKey: REGISTRATIONS_QUERY_KEY,
    queryFn: () => getMyPoolRegistrations(apiRequest),
    enabled: !authLoading && !!authUser,
    staleTime: 30_000,
  })

  const shellEventsJoined = profileShellQuery.data?.stats?.eventsJoined
  const shellSettled = profileShellQuery.isSuccess || profileShellQuery.isError
  const { data: joinedEvents = [], isLoading: isLoadingEvents, isError: isJoinedEventsError } = useQuery({
    queryKey: ['mini-program', 'joined-events'],
    queryFn: () => getJoinedEvents(apiRequest),
    enabled:
      !authLoading &&
      !!authUser &&
      shellSettled &&
      (profileShellQuery.isError || shellEventsJoined == null),
  })

  // XP is deliberately still fetched: the growth card left this page in the
  // reduction pass, but the gamification contract (and its invalidation on
  // re-show) stays intact for the growth-system wiring sprint.
  const gamificationQuery = useQuery({
    queryKey: ['mini-program', 'gamification'],
    queryFn: () => getUserGamificationInfo(apiRequest),
    enabled: !authLoading && !!authUser && profileV17DataPolicy.gamificationEnabled,
    staleTime: 30_000,
  })
  const equipmentQuery = useQuery({
    queryKey: EQUIPMENT_ME_QUERY_KEY,
    queryFn: fetchMyEquipment,
    enabled: !authLoading && !!authUser && profileV17DataPolicy.equipmentEnabled,
    staleTime: 30_000,
  })

  // Lightweight chapter/count teaser for the 我的故事 row. Key is scoped with
  // `profile-teaser` so it never collides with the personal-story page query
  // (`[...PERSONAL_STORY_QUERY_KEY, viewerKey]`).
  const personalStoryTeaserQuery = useQuery({
    queryKey: ['mini-program', 'personal-story', 'profile-teaser'],
    queryFn: () => apiRequest<PersonalStoryResponse>({
      path: '/api/personal-story',
      method: 'GET',
    }),
    enabled: !authLoading && !!authUser && profileV17DataPolicy.personalStoryEnabled,
    staleTime: 60_000,
    retry: 1,
  })

  // Reliability (AC-2): the band only counts sources that actually answered.
  // A failed/absent source drops its item; a loading source hides the band
  // entirely so a placeholder 0 never flashes.
  const joinedEventsCount = typeof shellEventsJoined === 'number'
    ? shellEventsJoined
    : (isJoinedEventsError || isLoadingEvents ? null : joinedEvents.length)
  const connectionsCount = profileShellQuery.data?.stats.connectionsCount ?? null
  const isLoadingStats = isLoadingEvents || profileShellQuery.isLoading
  const profileCompletion = getProfileCompletion(authUser)

  const displayName = authUser?.nickname || authUser?.displayName || '悦聚用户'
  const archetype = authUser?.archetype ?? authUser?.primaryArchetype ?? null
  const archetypeName = archetype ? (ARCHETYPE_BY_ID[archetype]?.nameCn || archetype) : null
  // P0-3: tribe family name — the brand's two-tone pairing with the archetype.
  const archetypeFamilyName = archetype ? (ARCHETYPE_FAMILY_NAME[archetype] ?? null) : null

  const lifeStage = typeof authUser?.lifeStage === 'string' ? authUser.lifeStage : ''
  const bio = typeof authUser?.bio === 'string' ? authUser.bio.trim() : null
  const genderLabel = getGenderLabel(authUser?.gender)
  const ageLabel = getAgeLabel(authUser?.age)
  const currentCity = typeof authUser?.currentCity === 'string' ? authUser.currentCity : ''
  // 职业主行只能来自职业本身 (canonical → 用户原话 → 空). 行业永不顶替职业 —
  // the same resolver the entry card page uses, so both faces agree.
  const occupationLabel = resolveOccupationDisplayLabel({
    standardizedOccupationId: typeof authUser?.standardizedOccupationId === 'string'
      ? authUser.standardizedOccupationId
      : null,
    occupationId: typeof authUser?.occupationId === 'string' ? authUser.occupationId : undefined,
  })

  // Entry-card hero summary (AC-7): identity run + thesis come from
  // `buildEntryCardFace` verbatim — the page never re-derives a claim.
  const entryCardFace = useMemo(
    () => buildEntryCardFace({
      occupationLabel,
      archetypeName,
      identityFacts: [genderLabel, ageLabel, currentCity],
      lifeStage,
    }),
    [occupationLabel, archetypeName, genderLabel, ageLabel, currentCity, lifeStage],
  )

  // W3 (2026-10-15, equipment guidance V1): open-claim signal driven by the
  // equipment/me entitlements. `equipmentGuidanceEligible` is the Q5 umbrella
  // gate — pixel avatar on AND equipment rewards on; every guidance surface
  // below (breathing dot, claim chip, C4 first-entitlement tip) stays dark
  // unless it is true. No per-item flags (Q5: one narrative, one switch).
  const pendingEntitlementCount = equipmentQuery.data?.pendingEntitlements?.length ?? 0
  const equipmentRewardsEnabled = authUser?.features?.equipmentRewardsEnabled === true
  const equipmentGuidanceEligible = pixelAvatarEnabled && equipmentRewardsEnabled
  // P2-4 Duo 同桌卡 (PM memo §7 / UIUX memo §4): show only when the duo flag
  // is on AND the user holds a pending registration AND that pool is not
  // already duo-bound. Status fetch is lazy (earliest pending pool only);
  // dismissal = 72h per-pool storage snooze. Never mint codes here — the CTA
  // navigates to the invite page's duo lane (resolveInviteShareMode).
  const duoEnabled = authUser?.features?.duoRegistrationEnabled === true
  const duoPendingRegistration = useMemo(() => {
    if (!duoEnabled || !registrationsQuery.data) return null
    return registrationsQuery.data.find((r) => r.matchStatus === 'pending') ?? null
  }, [duoEnabled, registrationsQuery.data])
  const duoCardPoolId = duoPendingRegistration?.poolId ?? null
  const [duoDismissNonce, setDuoDismissNonce] = useState(0)
  const duoCardSnoozed = useMemo(
    () => (duoCardPoolId ? isDuoCardSnoozed(duoCardPoolId) : false),
    // duoDismissNonce re-reads storage right after a dismiss writes it.
    [duoCardPoolId, duoDismissNonce],
  )
  const duoStatusQuery = useQuery({
    queryKey: ['mini-program', 'duo-status', duoCardPoolId],
    queryFn: () => getDuoStatus(apiRequest, duoCardPoolId!),
    enabled: !!duoCardPoolId && !duoCardSnoozed && !authLoading && !!authUser,
    staleTime: 60_000,
    retry: 1,
  })
  const duoBound = duoStatusQuery.data?.state === 'bound'
  const [duoDismissing, setDuoDismissing] = useState(false)
  const showDuoCard = !!duoCardPoolId && !duoCardSnoozed && !duoBound

  const handleDuoInvite = useCallback(() => {
    haptics('medium')
    if (duoCardPoolId) {
      void Taro.navigateTo({ url: `${MINI_PROGRAM_ROUTES.invite}?poolId=${encodeURIComponent(duoCardPoolId)}` })
    }
  }, [duoCardPoolId])

  const handleDuoDismiss = useCallback(() => {
    haptics('light')
    setDuoDismissing(true)
    setTimeout(() => {
      if (duoCardPoolId) snoozeDuoCard(duoCardPoolId)
      setDuoDismissing(false)
      setDuoDismissNonce((nonce) => nonce + 1)
    }, 160) // exit fade duration
  }, [duoCardPoolId])

  const personalityActionLabel = getProfilePersonalityActionLabel(archetype)
  // 我的故事 row (P2-2): the row's note carries the latest chapter's real title
  // (chapters ascend by chapterNumber, repo-verified) or the pending count.
  const storyChapters = personalStoryTeaserQuery.data?.story?.chapters ?? []
  const storyChapterCount = storyChapters.length
  const latestStoryChapterTitle = storyChapterCount > 0
    ? stripChapterDatePrefix(storyChapters[storyChapterCount - 1]?.title)
    : null
  const pendingStoryCount = personalStoryTeaserQuery.data?.pendingExperienceCount ?? 0
  const storyEntryNote = useMemo(() => {
    if (pendingStoryCount > 0) return `${pendingStoryCount} 段新经历待写成`
    if (storyChapterCount > 0 && latestStoryChapterTitle) {
      return `第 ${storyChapterCount} 章 · ${latestStoryChapterTitle}`
    }
    return null
  }, [pendingStoryCount, storyChapterCount, latestStoryChapterTitle])

  // P0-5: 我的 tab dot = live pending-equipment-draw count. Passed live to
  // the tab-bar sync AND persisted so sibling tabs render the dot before
  // this page ever mounts (storage fallback, no extra fetches elsewhere).
  // The count drops to 0 when the draws are claimed (equipment query
  // invalidates on claim) — the dot clears itself.
  // Re-tap on 我的: scroll to top when the page is scrolled, otherwise refresh
  // silently. Outputs are renamed because this page already owns a
  // `handleScroll` from useProfileScroll (nav condensation).
  const {
    scrollTop: retapScrollTop,
    handleScroll: handleRetapScroll,
    onRetap,
  } = useTabRetapScroll({
    onRefresh: () => {
      queryClient.invalidateQueries({ queryKey: ['mini-program', 'shell/profile'] })
      queryClient.invalidateQueries({ queryKey: ['mini-program', 'joined-events'] })
    },
  })

  useCustomTabBarSync({
    enabled: !authLoading,
    profileBadgeCount: pendingEntitlementCount,
    onRetap,
  })

  useEffect(() => {
    writeProfileTabDotCount(pendingEntitlementCount)
  }, [pendingEntitlementCount])

  // 优惠券 row (AC-9): coupons are a list row now — it renders only when the
  // user actually holds one, never as a fixed pill slot. The shell query is
  // the single source; a failed shell simply hides the row.
  const availableCouponCount = profileShellQuery.data?.coupons?.availableCount ?? 0

  const handleCouponEntryTap = useCallback(() => {
    haptics('light')
    profileAnalytics.track('profile_entitlement_pill_tap', { pill: 'coupon' })
    void Taro.navigateTo({ url: MINI_PROGRAM_ROUTES.rewards })
  }, [])

  const handleStoryEntryTap = useCallback(() => {
    haptics('light')
    void Taro.navigateTo({ url: MINI_PROGRAM_ROUTES.personalStory })
  }, [])

  // 一条数据带 (AC-3): at most three numbers, and only the ones that actually
  // answered — a failed source drops its item, loading hides the band, and a
  // zero is never rendered as a placeholder (Reliability pillar). When BOTH
  // stats sources failed there is no band at all: an empty slot reads worse
  // than no slot.
  const statsUnavailable = profileShellQuery.isError && isJoinedEventsError
  const dataBandLine = useMemo(() => {
    if (isLoadingStats || statsUnavailable) return ''
    const facts: string[] = []
    if (typeof joinedEventsCount === 'number' && joinedEventsCount > 0) {
      facts.push(`已参加 ${joinedEventsCount} 局`)
    }
    if (typeof connectionsCount === 'number' && connectionsCount > 0) {
      facts.push(`连接 ${connectionsCount}`)
    }
    if (profileCompletion > 0) {
      facts.push(`资料完成度 ${profileCompletion}%`)
    }
    return facts.join(' · ')
  }, [isLoadingStats, statsUnavailable, joinedEventsCount, connectionsCount, profileCompletion])

  // Growth line (2026-12-02): one quiet line under the band. Level on the left,
  // distance to the next milestone label on the right. It renders only when both
  // the event count and the gamification payload answered — a partial answer
  // would half-fill the line and read as a bug.
  const growthLine = useMemo(() => {
    if (isLoadingStats || statsUnavailable) return null
    if (!gamificationQuery.data) return null
    return buildGrowthLine({
      level: gamificationQuery.data.currentLevel,
      levelNameCn: gamificationQuery.data.levelConfig?.nameCn,
      joinedEventsCount,
    })
  }, [isLoadingStats, statsUnavailable, gamificationQuery.data, joinedEventsCount])

  // Entrance stagger: the `--entered` modifiers are driven by mounted state so
  // the CSS transitions actually play. Delays live in SCSS and are suppressed
  // under prefers-reduced-motion.
  const [hasEntered, setHasEntered] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setHasEntered(true), 16)
    return () => clearTimeout(timer)
  }, [])

  // Archetype foil frame (TeammateCard / PhaseHeroCard pattern): quiet tinted
  // border + soft ambient shadow, rgba only — WeChat WXSS drops hsla().
  const identityStageFoilStyle = useMemo(() => {
    if (!archetype) return undefined
    const hsl = getArchetypeHSL(archetype)
    return {
      borderColor: formatHSLAsRGBA(hsl, 0.55),
      boxShadow: `0 16rpx 38rpx ${formatHSLAsRGBA(hsl, 0.24)}, inset 0 0 0 1rpx ${formatHSLAsRGBA(hsl, 0.14)}`,
    }
  }, [archetype])

  // Same accent family on the archetype tag (contrast-safe text on a soft tint).
  const archetypeTagStyle = useMemo(() => {
    if (!archetype) return undefined
    const hsl = getArchetypeHSL(archetype)
    return {
      color: getContrastSafeArchetypeColor(archetype),
      background: formatHSLAsRGBA(hsl, 0.12),
      borderColor: formatHSLAsRGBA(hsl, 0.2),
    }
  }, [archetype])

  // Archetype-tinted ring on the circle icon (falls back to the SCSS
  // secondary-pink ring when no archetype is resolved yet). rgba only —
  // WeChat WXSS drops hsla().
  const archetypeRingStyle = useMemo(() => {
    if (!archetype) return undefined
    const hsl = getArchetypeHSL(archetype)
    return { borderColor: formatHSLAsRGBA(hsl, 0.9) }
  }, [archetype])

  const handleOpenPersonalityType = async (source: 'fallback_row') => {
    haptics('light')
    profileAnalytics.track('profile_personality_action_tap', { source })

    const url = archetype
      ? `${MINI_PROGRAM_ROUTES.personalityTestResults}?source=profile`
      : `${MINI_PROGRAM_ROUTES.personalityTest}?source=profile`
    try {
      await Taro.navigateTo({ url })
    } catch (error) {
      logError('profile:open_personality_fail', { source, error: String(error) })
      void Taro.showToast({
        title: archetype ? '报告没有打开，请稍后再试' : '测评没有打开，请稍后再试',
        icon: 'none',
      })
    }
  }

  // The hero's single action (AC-2):头像/名字/双徽章 are read-only, this is the
  // only tap in the entry-card region. It opens the complete entry card.
  const handleOpenEntryCard = async () => {
    haptics('light')
    profileAnalytics.track('profile_menu_tap', { menu: 'entry-card' })
    try {
      await Taro.navigateTo({ url: MINI_PROGRAM_ROUTES.profileReview })
    } catch (error) {
      logError('profile:open_entry_card_fail', { error: String(error) })
      void Taro.showToast({ title: '入场卡没有打开，请稍后再试', icon: 'none' })
    }
  }

  const handleOpenSettings = async () => {
    try {
      haptics('light')
    } catch {
      // Optional device feedback must never block the settings workflow.
    }
    try {
      await Taro.navigateTo({ url: MINI_PROGRAM_ROUTES.profileSettings })
    } catch (error) {
      logError('profile:open_settings_fail', { error: String(error) })
      try {
        await Taro.showToast({
          title: '设置没有打开，请稍后再试',
          icon: 'none',
        })
      } catch {
        // Keep Profile usable if the platform toast is unavailable.
      }
    }
  }

  const [tabEntranceClass] = useState(() => (consumeTabEntrance() ? 'tab-page-enter' : ''))

  // ── Guidance queue dock (C4 queue, profile surface) ──
  // P6 (2026-09-11): first-visit explainer — 专属形象 / 当前装备 / 悦历.
  // W3 (2026-10-15): first-entitlement nudge — fires ONCE on the first open
  // claim (priority 15, preempts P6 by ordering; P6 then runs next session),
  // profile-surface only; recurring claims ride the breathing dot instead.
  // The queue hook owns the flag gate (features.guidanceQueueEnabled),
  // arbitration, 6s dwell, and the server-persisted seen-write; the card is
  // docked above the tab bar as an overlay so it never pushes page content
  // down (zero-scroll policy). Entitlement data re-arrives async with the
  // equipment query, so the trigger context is re-evaluated when it lands.
  const {
    activeTip: profileGuidanceTip,
    exiting: profileGuidanceTipExiting,
    dismiss: dismissProfileGuidanceTip,
  } = useGuidanceQueue({
    surface: 'profile',
    user: authUser,
    pendingEntitlements: pendingEntitlementCount,
    equipmentGuidanceEligible: equipmentGuidanceEligible,
  })
  // Copy derives from the ACTIVE tip so both queue tips share one dock with
  // their own copy blocks (the fixed P6 key was the single-tip era).
  const profileGuidanceCopy = useMemo(
    () => getGuidanceTipCopy(profileGuidanceTip?.copyKey ?? 'profile_first_visit'),
    [profileGuidanceTip?.copyKey],
  )
  const profileTipShowing = profileGuidanceTip != null
  const profileTipMascot = useMemo(() => getXiaoyueExpressionAsset('homeWelcome'), [])
  const profileTipMascotFallback = useMemo(
    () => localAsset('/assets/xiaoyue-expressions/xiaoyue-home-welcome.webp'),
    [],
  )
  const [profileTipMascotError, setProfileTipMascotError] = useState(false)

  // W3 funnel (Q6): the claim signal re-applies across sessions, so 'shown'
  // fires once per session per pending-count value (ref-deduped); enter and
  // tap analytics are attached at the claim chip + card wiring below.
  const shownEntitlementCountsRef = useRef<Set<number>>(new Set())
  useEffect(() => {
    if (!equipmentGuidanceEligible || pendingEntitlementCount <= 0) return
    if (shownEntitlementCountsRef.current.has(pendingEntitlementCount)) return
    shownEntitlementCountsRef.current.add(pendingEntitlementCount)
    discoverAnalytics.track('equipment_entitlement_prompt_shown', undefined, {
      pendingEntitlements: pendingEntitlementCount,
    })
  }, [equipmentGuidanceEligible, pendingEntitlementCount])

  return renderGate(
    <View className={`profile-page ${tabEntranceClass}`}>
      <TabPageNav
        title='我的'
        condensed={navCondensed}
        testId='profile-top-navigation'
        right={<ProfileNavBell unread={notificationUnread} />}
      />
      <ScrollView
        className='profile-page__scroll'
        scrollY
        enhanced
        showScrollbar={false}
        scrollTop={retapScrollTop}
        onScroll={(event) => {
          handleScroll(event)
          handleRetapScroll(event)
        }}
      >
        {/* Block 1 — 入场卡英雄区 (sprint profile-page-reduction AC-1/AC-2).
            One read-only identity summary built by `buildEntryCardFace` plus
            exactly one action; 头像/名字/双徽章 no longer own taps. */}
        {profileV17Enabled ? (
          <View
            className={`profile-page__identity-stage${hasEntered ? ' profile-page__identity-stage--entered' : ''}${pixelAvatarEnabled ? '' : ' profile-page__identity-stage--no-equipment'}`}
            style={identityStageFoilStyle}
            data-testid='profile-v4'
          >
            {/* 2026-11-17: the street art is an absolute backdrop and the
                column is a normal-flow sibling. Inside the scene, `__content`
                lives in an absolutely-positioned, camera-drifting box — it
                cannot size the card, which is what clipped the stage at a
                fixed height. */}
            <View className='profile-page__identity-stage-art' aria-hidden='true'>
              {/* aspectFill: crop the wide street art instead of stretching it. */}
              <IdentityStageScene absoluteAvatar={false} layerImageMode='aspectFill'>
                {null}
              </IdentityStageScene>
            </View>
            <View className='profile-page__identity-stage-body'>
              {/* The rail owns the glass card's vertical layout (one more card
                  can never paint over the avatar below it). */}
              <View
                className={`profile-page__identity-rail${pixelAvatarEnabled ? '' : ' profile-page__identity-rail--no-entry'}`}
              >
              <View className='profile-page__identity-copy-card' data-testid='profile-entry-card'>
                <View className='profile-page__identity-copy'>
                  {/* Archetype circle icon is always rendered as the user's
                      class mark, independent of the pixel avatar. */}
                  <View className='profile-page__identity-avatar' style={archetypeRingStyle}>
                    <ArchetypeHead
                      archetype={archetype}
                      size={92}
                      fallbackText={displayName}
                    />
                  </View>
                  <View className='profile-page__identity-text'>
                    <Text className='profile-page__identity-name'>{displayName}</Text>
                    <View className='profile-page__identity-tags'>
                      {archetypeName && (
                        <Text
                          className='profile-page__identity-tag profile-page__identity-tag--primary'
                          style={archetypeTagStyle}
                        >
                          {archetypeName}
                        </Text>
                      )}
                      {archetypeFamilyName && (
                        <Text className='profile-page__identity-tag profile-page__identity-tag--family'>
                          {archetypeFamilyName}
                        </Text>
                      )}
                    </View>
                    {entryCardFace.identityLine && (
                      <Text className='profile-page__identity-meta'>{entryCardFace.identityLine}</Text>
                    )}
                  </View>
                </View>

                {bio && (
                  <Text className='profile-page__identity-bio'>{bio}</Text>
                )}

                {/* Fact line + usage sentence: `buildEntryCardFace` output,
                    verbatim — the hero never re-derives a claim (AC-7). */}
                {entryCardFace.thesis.facts.length > 0 && (
                  <Text className='profile-page__identity-facts'>
                    {entryCardFace.thesis.facts.join(ENTRY_CARD_FACT_SEPARATOR)}
                  </Text>
                )}
                {entryCardFace.thesis.usageLine && (
                  <Text className='profile-page__identity-usage'>
                    {entryCardFace.thesis.usageLine}
                  </Text>
                )}

                {/* The hero's only action (AC-2). */}
                <View
                  className='profile-page__identity-cta'
                  hoverClass='profile-page__identity-cta--pressed'
                  onClick={() => { void handleOpenEntryCard() }}
                  role='button'
                  aria-label='查看完整入场卡'
                  data-testid='profile-entry-card-cta'
                >
                  <Text className='profile-page__identity-cta-text'>查看完整入场卡</Text>
                  <View className='profile-page__identity-cta-chevron' aria-hidden='true' />
                </View>
              </View>
              </View>

              {/* Avatar anchored on the plaza with a warm platform shadow.
                  AC-5: breath only — the tap bounce was removed with the
                  hero's extra tap targets. */}
              <View
                className={`profile-page__partner-visual${pixelAvatarEnabled ? '' : ' profile-page__partner-visual--no-entry'}`}
              >
                {/* 2026-11-17: symmetric warm spotlight behind the centred
                    character — a stage vignette, not a corner parking spot. */}
                <View className='profile-page__partner-glow' aria-hidden='true' />
                <View
                  className={`profile-page__partner-platform${deviceTier.isDegradation || !pageVisible ? ' profile-page__partner-platform--no-pulse' : ''}`}
                  aria-hidden='true'
                />
                <View
                  className={`profile-page__partner-breath${deviceTier.isDegradation || !pageVisible ? ' profile-page__partner-breath--no-breath' : ''}`}
                  data-testid='profile-partner-breath'
                >
                  <ProfilePartnerVisual
                    key={archetype ?? 'profile-partner-fallback'}
                    archetype={archetype}
                    archetypeName={archetypeName}
                    displayName={displayName}
                    pixelEnabled={pixelAvatarEnabled}
                  />
                </View>
              </View>
            </View>
          </View>
        ) : (
          <View
            className='profile-page__fallback-hero'
            role='region'
            aria-label='个人资料简洁模式'
          >
            <View className='profile-page__fallback-avatar'>
              <ArchetypeHead
                archetype={archetype}
                size={136}
                fallbackText={displayName}
              />
            </View>
            <View className='profile-page__fallback-copy'>
              <Text className='profile-page__fallback-name'>{displayName}</Text>
              <Text className='profile-page__fallback-subtitle'>
                {archetypeName ?? '氛围原型等待解锁'}
              </Text>
              {bio && <Text className='profile-page__fallback-bio'>{bio}</Text>}
              <View
                className='profile-page__fallback-personality'
                hoverClass='profile-page__fallback-personality--pressed'
                onClick={() => { void handleOpenPersonalityType('fallback_row') }}
                role='button'
                aria-label={personalityActionLabel}
              >
                <Text className='profile-page__fallback-personality-text'>
                  {personalityActionLabel}
                </Text>
                <View className='profile-page__fallback-personality-chevron' aria-hidden='true' />
              </View>
            </View>
          </View>
        )}

        {/* Block 2 — 一条数据带 (AC-3): at most three numbers on one quiet line.
            Nothing renders until a source answers — no placeholder 0 (AC-2
            Reliability). */}
        {dataBandLine && (
          <View className='profile-page__facts' data-testid='profile-data-band'>
            <Text className='profile-page__facts-text'>{dataBandLine}</Text>
          </View>
        )}

        {/* Growth line (2026-12-02): level on the left, distance to the next
            label on the right. No progress track — the 1/3/6/12 ladder has no
            honest ratio. Hidden entirely when either source is missing. */}
        {growthLine && (
          <View className='profile-page__growth-line' data-testid='profile-growth-line'>
            <Text className='profile-page__growth-line-left'>{growthLine.left}</Text>
            <Text className='profile-page__growth-line-right'>{growthLine.right}</Text>
          </View>
        )}

        {/* Block 3 — 入口列表 (AC-1/AC-8): 我的故事 / 优惠券 / 设置. Coupons
            exist only as a row while the user holds one (AC-9). */}
        <View className='profile-page__entries' data-testid='profile-entries'>
          {profileV17DataPolicy.personalStoryEnabled && (
            <View
              className='profile-page__entry-row'
              hoverClass='profile-page__entry-row--pressed'
              onClick={handleStoryEntryTap}
              role='button'
              aria-label='进入我的连续故事'
              data-testid='profile-story-entry'
            >
              <View className='profile-page__entry-row-main'>
                <Text className='profile-page__entry-row-label'>我的故事</Text>
                {storyEntryNote && (
                  <Text className='profile-page__entry-row-note'>{storyEntryNote}</Text>
                )}
              </View>
              <View className='profile-page__entry-row-chevron' aria-hidden='true' />
            </View>
          )}
          {availableCouponCount > 0 && (
            <View
              className='profile-page__entry-row'
              hoverClass='profile-page__entry-row--pressed'
              onClick={handleCouponEntryTap}
              role='button'
              aria-label={`优惠券 ${availableCouponCount} 张可用`}
              data-testid='profile-coupon-entry'
            >
              <View className='profile-page__entry-row-main'>
                <Text className='profile-page__entry-row-label'>优惠券</Text>
                <Text className='profile-page__entry-row-note'>{`${availableCouponCount} 张可用`}</Text>
              </View>
              <View className='profile-page__entry-row-chevron' aria-hidden='true' />
            </View>
          )}
          <View
            className='profile-page__entry-row'
            hoverClass='profile-page__entry-row--pressed'
            onClick={handleOpenSettings}
            role='button'
            aria-label='打开个人设置'
            data-testid='profile-settings-entry'
          >
            <View className='profile-page__entry-row-main'>
              <Text className='profile-page__entry-row-label'>设置与服务</Text>
            </View>
            <View className='profile-page__entry-row-chevron' aria-hidden='true' />
          </View>
        </View>

        {/* P2-4 Duo 同桌卡 (PM memo §7 copy, UIUX memo §4 Act-3 top):
            stage-glass material family, contextual — renders only while a
            pending registration exists and the pool is not duo-bound. */}
        {showDuoCard && (
          <View
            className={`profile-page__duo-card${duoDismissing ? ' profile-page__duo-card--dismissing' : ''}`}
            data-testid='profile-duo-card'
          >
            <View className='profile-page__duo-card-icon' aria-hidden='true'>
              <JoyJoinIcon emoji='👥' tier='ui' size={40} />
            </View>
            <View className='profile-page__duo-card-text'>
              <Text className='profile-page__duo-card-headline'>你报名的那场局，还差一位同桌</Text>
              <Text className='profile-page__duo-card-sub'>邀个朋友一起报名，就能排进同一桌</Text>
            </View>
            <View
              className='profile-page__duo-card-cta'
              hoverClass='profile-page__duo-card-cta--pressed'
              onClick={handleDuoInvite}
              role='button'
              aria-label='邀请同桌'
              data-testid='profile-duo-card-cta'
            >
              <Text className='profile-page__duo-card-cta-text'>邀请同桌</Text>
            </View>
            <View
              className='profile-page__duo-card-dismiss'
              hoverClass='profile-page__duo-card-dismiss--pressed'
              onClick={(event) => {
                event.stopPropagation()
                handleDuoDismiss()
              }}
              role='button'
              aria-label='暂时收起'
              data-testid='profile-duo-card-dismiss'
            >
              <View className='profile-page__duo-card-dismiss-icon' aria-hidden='true' />
            </View>
          </View>
        )}

        <View className='profile-page__spacer' />
      </ScrollView>

      {/* P6 first-visit guidance tip (C4 queue): docked overlay above the
          tab bar — fixed-positioned so it never pushes page content down.
          Dismissal (× / row tap / 6s dwell) is owned by useGuidanceQueue;
          the seen-write persists server-side so the tip fires once per user. */}
      {profileTipShowing ? (
        <View className='profile-page__guidance-dock'>
          <GuidanceTipCard
            kicker={profileGuidanceCopy.kicker}
            title={profileGuidanceCopy.title ?? ''}
            rows={profileGuidanceCopy.rows}
            mascotSrc={profileTipMascotError ? profileTipMascotFallback : profileTipMascot}
            onMascotError={() => setProfileTipMascotError(true)}
            exiting={profileGuidanceTipExiting}
            ariaLabel={`${profileGuidanceCopy.kicker}：${profileGuidanceCopy.title ?? ''}。${profileGuidanceCopy.rows.map((row) => `${row.title}，${row.caption}`).join('。')}。${profileGuidanceCopy.dismissHint}`}
            onDismiss={(reason) => {
              // W3 funnel (Q6): entitlement-tip dismissals carry the card
              // reason (× button vs tap-through); the 6s auto-dwell never
              // reaches this wrapper — the card fires only button/tap_through.
              if (profileGuidanceTip?.id === 'profile_equipment_first_entitlement') {
                discoverAnalytics.track('equipment_guidance_dismiss', undefined, { reason })
              }
              dismissProfileGuidanceTip(reason)
            }}
            onRowTap={() => {
              dismissProfileGuidanceTip('tap_through')
            }}
          />
        </View>
      ) : null}
    </View>
  )
}
