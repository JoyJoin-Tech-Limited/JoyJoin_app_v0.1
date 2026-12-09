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
import { Image, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import GuidanceTipCard from '../../components/guidance/GuidanceTipCard'
import { discoverAnalytics } from '../../lib/analytics/discoverAnalytics'
import ArchetypeHead from '../../components/mascot/ArchetypeHead'
import MissingArchetypePlaceholder from '../../components/mascot/MissingArchetypePlaceholder'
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
import { ARCHETYPE_ASSET_MAP } from '../../lib/utils/archetypeAssets'
import { fetchMyEquipment } from '../../lib/profile/equipmentApi'
import { EQUIPMENT_ME_QUERY_KEY } from '../../lib/profile/equipmentQueryKeys'
import { writeProfileTabDotCount } from '../../lib/profile/profileTabDot'
import { isDuoCardSnoozed, snoozeDuoCard } from '../../lib/profile/duoCardSnooze'
import { getDuoStatus } from '../../lib/api/duo'
import { haptics } from '../../lib/utils/haptics'
import { localAsset } from '../../lib/utils/cdnAssets'
import { logError } from '../../lib/utils/logger'
import { consumeTabEntrance } from '../../lib/utils/tabEntranceState'
import { shouldRefreshOnShow } from '../../lib/utils/showRefreshGate'
import { preloadRouteAssets, preloadPredictiveAssets } from '../../lib/utils/routePreloadAssets'
import './index.scss'
import {
  buildGrowthLine,
  buildTicketWallet,
  getProfilePersonalityActionLabel,
  getProfileV17DataPolicy,
  isProfileV17Enabled,
  ARCHETYPE_FAMILY_NAME,
  splitLevelLabel,
  stripChapterDatePrefix,
} from './profileConstants'
import { useProfileScroll } from './useProfileScroll'
import ProfileNavBell from './ProfileNavBell'
import { REGISTRATIONS_QUERY_KEY } from '../../lib/prefetchEngine'

/**
 * Three inks only work when three facts exist (2026-12-08). A lone fact is not
 * a role with followers — promoting it to `--lead` gave the hero a second bold
 * line that competed with the name, so a single fact stays at `--mid`.
 * The page can't tell which slot a fact came from (the builder owns dedupe and
 * order), so the rule is positional and total, not semantic.
 */
function identityPartTone(index: number, total: number): 'lead' | 'mid' | 'tail' {
  if (total === 1) return 'mid'
  if (index === 0) return 'lead'
  return index === 1 ? 'mid' : 'tail'
}

export default function ProfilePage() {
  const { authLoading, authUser, renderGate } = useMiniPageGate()
  const profileV17Enabled = isProfileV17Enabled(authUser)
  // The card is only revisitable once the profile is finished. A mid-onboarding
  // user still owes a step, and `useAuthGuard` would replace them away from the
  // card on arrival — the same condition the card itself uses to decide whether
  // `?mode=review` is honoured (nextStep absent or `discover`).
  const entryCardRowVisible =
    profileV17Enabled && (!authUser?.nextStep || authUser.nextStep === 'discover')
  const profileV17DataPolicy = getProfileV17DataPolicy(authUser)
  const pixelAvatarEnabled = profileV17Enabled
    && authUser?.features?.profilePixelAvatarEnabled === true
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
  useDidShow(() => {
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
  const isLoadingStats = isLoadingEvents || profileShellQuery.isLoading

  const displayName = authUser?.nickname || authUser?.displayName || '悦聚用户'
  const archetype = authUser?.archetype ?? authUser?.primaryArchetype ?? null
  const archetypeName = archetype ? (ARCHETYPE_BY_ID[archetype]?.nameCn || archetype) : null
  // P0-3: tribe family name — the brand's two-tone pairing with the archetype.
  const archetypeFamilyName = archetype ? (ARCHETYPE_FAMILY_NAME[archetype] ?? null) : null

  const lifeStage = typeof authUser?.lifeStage === 'string' ? authUser.lifeStage : ''
  const bio = typeof authUser?.bio === 'string' ? authUser.bio.trim() : null
  const currentCity = typeof authUser?.currentCity === 'string' ? authUser.currentCity : ''
  // 职业主行只能来自职业本身 (canonical → 用户原话 → 空). 行业永不顶替职业 —
  // the same resolver the entry card page uses, so both faces agree.
  const occupationLabel = resolveOccupationDisplayLabel({
    standardizedOccupationId: typeof authUser?.standardizedOccupationId === 'string'
      ? authUser.standardizedOccupationId
      : null,
    occupationId: typeof authUser?.occupationId === 'string' ? authUser.occupationId : undefined,
  })

  // Identity run (AC-7): `buildEntryCardFace` still owns the join, the dedupe
  // and the separator — the page never re-derives a run. 2026-12-07 pass
  // revamp: role first, life stage second, city last; gender/age are dropped
  // (you know them, and they invite a dating-app read). The thesis fact line
  // no longer renders on this surface, so no occupation/archetype/interests
  // are passed into it — that dedupe would otherwise strip the role from the
  // run it already sits in.
  const entryCardFace = useMemo(
    () => buildEntryCardFace({
      identityFacts: [occupationLabel, lifeStage, currentCity],
    }),
    [occupationLabel, lifeStage, currentCity],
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

  // 票夹 (2026-12-08 profile-pass): the 优惠券 list ROW became a card, and the
  // card finally spends `entitlement` — a field the profile shell has always
  // returned and no surface ever read (the strip was removed in the reduction
  // pass; `profile-entitlement-strip` must stay gone). One fact, one home: the
  // row is deleted, not duplicated.
  const ticketWallet = useMemo(() => buildTicketWallet({
    entitlement: profileShellQuery.data?.entitlement ?? null,
    coupons: profileShellQuery.data?.coupons?.coupons ?? null,
    availableCouponCount: profileShellQuery.data?.coupons?.availableCount ?? 0,
  }), [profileShellQuery.data])

  // The wallet's fact line is one hairline row that may ellipsis at 320px.
  // Segments (not a pre-joined string) so the money keeps its own ink while the
  // plan note stays quiet.
  const walletMetaSegments = useMemo(() => {
    const segments: Array<{ text: string; tone: 'muted' | 'coupon' | 'sep' }> = []
    const push = (text: string | null | undefined, tone: 'muted' | 'coupon') => {
      if (!text) return
      if (segments.length > 0) segments.push({ text: '·', tone: 'sep' })
      segments.push({ text, tone })
    }
    push(ticketWallet.balance?.note ?? ticketWallet.statusLine, 'muted')
    push(ticketWallet.coupon?.value, 'coupon')
    push(ticketWallet.coupon?.note, 'muted')
    return segments
  }, [ticketWallet])

  // One-CTA rule (2026-12-08): while the Duo card is on screen it owns the
  // page's only action, so the wallet drops to a read-only receipt. The states
  // are mutually exclusive by construction, not by subtracting buttons.
  const walletCtaVisible = !showDuoCard

  const handleWalletCta = useCallback(() => {
    haptics('light')
    // Reuses the existing event so the server allowlist needs no change; the
    // pill value is the discriminator.
    profileAnalytics.track('profile_entitlement_pill_tap', { pill: 'wallet_cta' })
    // Same call shape as rewards/index.tsx:244 — switchTab has no failure path
    // worth handling here (发现 is a tab page), so it is not chained on.
    void Taro.switchTab({ url: MINI_PROGRAM_ROUTES.discover })
  }, [])

  const handleStoryEntryTap = useCallback(() => {
    haptics('light')
    void Taro.navigateTo({ url: MINI_PROGRAM_ROUTES.personalStory })
  }, [])

  // Stub (2026-12-07 pass revamp): the hero's hairline row carries standing on
  // the left and the next milestone on the right. `buildGrowthLine` stays the
  // single owner of both sentences — `compact` only shortens the ink, because
  // this row has to hold on ONE line at 320px. Nothing renders until both
  // sources answer: half a stub reads as a bug, not as a state.
  const statsUnavailable = profileShellQuery.isError && isJoinedEventsError
  const passStub = useMemo(() => {
    if (isLoadingStats || statsUnavailable) return null
    if (!gamificationQuery.data) return null
    return buildGrowthLine({
      level: gamificationQuery.data.currentLevel,
      levelNameCn: gamificationQuery.data.levelConfig?.nameCn,
      joinedEventsCount,
      compact: true,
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

  // Seal ring: ONE archetype-tinted hairline around the print matte. rgba only —
  // WeChat WXSS drops hsla(). No archetype yet → the SCSS soft primary tint.
  // 2026-12-08: the ring was 0.5 alpha, i.e. invisible on paper; 0.85 plus an
  // archetype-tinted drop shadow turns the medallion into a sticker sitting on
  // the print instead of a hole in it.
  const sealRingStyle = useMemo(() => {
    if (!archetype) return undefined
    const hsl = getArchetypeHSL(archetype)
    return {
      borderColor: formatHSLAsRGBA(hsl, 0.85),
      boxShadow: `0 12rpx 28rpx ${formatHSLAsRGBA(hsl, 0.14)}`,
    }
  }, [archetype])

  // The archetype is TYPE, not a pill: one contrast-safe accent ink.
  const archetypeWordStyle = useMemo(() => {
    if (!archetype) return undefined
    return { color: getContrastSafeArchetypeColor(archetype) }
  }, [archetype])

  // Seal artwork chain: watercolour medallion webp → png → the flat head mark.
  // Resets when the archetype changes (a retake is a different character).
  const [sealSource, setSealSource] = useState<'webp' | 'png' | 'head'>('webp')
  const sealAsset = archetype ? ARCHETYPE_ASSET_MAP[archetype] : undefined
  useEffect(() => {
    setSealSource('webp')
  }, [archetype])
  const sealImageSrc = sealSource === 'webp' ? sealAsset?.webp : sealAsset?.png

  const handleOpenPersonalityType = async (source: 'fallback_row' | 'entry_row') => {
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

  // 2026-12-08: 入场卡 review mode. `?mode=review` is only a request — the page
  // itself decides from the server's nextStep, so a user who still owes an
  // onboarding step can never lose the 确认 CTA from here.
  const handleOpenEntryCard = async () => {
    try {
      haptics('light')
    } catch {
      // Optional device feedback must never block navigation.
    }
    profileAnalytics.track('profile_menu_tap', { menu: 'entry_card' })
    try {
      await Taro.navigateTo({ url: `${MINI_PROGRAM_ROUTES.profileReview}?mode=review` })
    } catch (error) {
      logError('profile:open_entry_card_fail', { error: String(error) })
      try {
        await Taro.showToast({
          title: '入场卡没有打开，请稍后再试',
          icon: 'none',
        })
      } catch {
        // Keep Profile usable if the platform toast is unavailable.
      }
    }
  }

  // 2026-12-08: 编辑资料 was reachable only through 设置与服务 (two taps inside a
  // utility page), so the profile tab could not correct a fact about itself.
  // Same shape as handleOpenSettings: haptics are optional device feedback and
  // must never block navigation, and a failed push keeps the page usable.
  const handleOpenEditProfile = async () => {
    try {
      haptics('light')
    } catch {
      // Optional device feedback must never block the edit workflow.
    }
    profileAnalytics.track('profile_menu_tap', { menu: 'edit-profile', source: 'profile_entries' })
    try {
      await Taro.navigateTo({ url: MINI_PROGRAM_ROUTES.editProfile })
    } catch (error) {
      logError('profile:open_edit_fail', { error: String(error) })
      try {
        await Taro.showToast({
          title: '资料页没有打开，请稍后再试',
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
            className={`profile-page__identity-stage${hasEntered ? ' profile-page__identity-stage--entered' : ''}`}
            data-testid='profile-v4'
          >
            {/* 2026-12-07 pass revamp (sprint profile-pass): the hero is ONE
                printed object — art window, stamped seal, name, one accent
                line, one hairline stub. The full-body sprite is gone: after the
                wardrobe removal (2026-12-02) it was a second drawing of the
                same archetype and the only element carrying no information. */}
            <View className='profile-page__identity-stage-window' aria-hidden='true'>
              <View className='profile-page__identity-stage-scene'>
                {/* aspectFill + a scene host TALLER than the window: the crop
                    keeps sky/towers/awnings and drops the empty pavement that
                    made the old stage bottom-heavy. */}
                <IdentityStageScene absoluteAvatar={false} layerImageMode='aspectFill'>
                  {null}
                </IdentityStageScene>
              </View>
              {/* Seam: the window's lower edge dissolves into the paper instead
                  of cutting the painting off like a pasted photo. */}
              <View className='profile-page__identity-stage-seam' />
            </View>

            {/* The seal: the user's face, stamped across the window's edge.
                One ring (the print matte), never the artwork's own ink circle —
                the art box is larger than the disc so that line is cropped. */}
            <View
              className='profile-page__identity-seal'
              style={sealRingStyle}
              role='img'
              aria-label={archetypeName ? `${archetypeName}徽记` : '氛围原型待解锁'}
            >
              <View className='profile-page__identity-seal-disc'>
                {archetype && sealAsset && sealSource !== 'head' ? (
                  <Image
                    className='profile-page__identity-seal-art'
                    src={sealImageSrc ?? sealAsset?.webp ?? ''}
                    mode='aspectFit'
                    lazyLoad={false}
                    onError={() => setSealSource(sealSource === 'webp' ? 'png' : 'head')}
                  />
                ) : archetype ? (
                  <ArchetypeHead archetype={archetype} size={144} fallbackText={displayName} />
                ) : (
                  <MissingArchetypePlaceholder size={128} />
                )}
              </View>
            </View>

            <View className='profile-page__identity-body'>
              <Text className='profile-page__identity-name'>{displayName}</Text>
              {/* Archetype + tribe as TYPE with one accent ink, not two pills —
                  the archetype used to appear three times on this card. */}
              <View className='profile-page__identity-type'>
                <Text
                  className={`profile-page__identity-type-archetype${archetypeName ? '' : ' profile-page__identity-type-archetype--unknown'}`}
                  style={archetypeName ? archetypeWordStyle : undefined}
                >
                  {archetypeName ?? '氛围原型待解锁'}
                </Text>
                {archetypeName && archetypeFamilyName && (
                  <>
                    <Text className='profile-page__identity-type-sep'>·</Text>
                    <Text className='profile-page__identity-type-family'>{archetypeFamilyName}</Text>
                  </>
                )}
              </View>
              {/* Meta row, three inks (2026-12-08): role leads, life stage
                  recedes, city is the quietest. The separator is a hairline
                  instead of a middot so the line stops reading as one long
                  sentence. Parts come from `buildEntryCardFace` — the page
                  never re-derives or re-splits the run. */}
              {entryCardFace.identityParts.length > 0 && (
                <View className='profile-page__identity-meta'>
                  {entryCardFace.identityParts.map((part, index) => (
                    <Fragment key={`${index}-${part}`}>
                      {index > 0 && (
                        <View className='profile-page__identity-meta-sep' aria-hidden='true' />
                      )}
                      <Text
                        className={`profile-page__identity-meta-part profile-page__identity-meta-part--${identityPartTone(index, entryCardFace.identityParts.length)}`}
                      >
                        {part}
                      </Text>
                    </Fragment>
                  ))}
                </View>
              )}
              {bio && <Text className='profile-page__identity-bio'>{bio}</Text>}
            </View>

            {/* Stub → ticket tear line (2026-12-08): a die-cut perforation plus
                two punched notches make the hero read as a ticket instead of a
                card. Standing left, next milestone right; the two ends are
                separated by the gap and by weight, not by a second rule — the
                perforation above already divides this band from the body. */}
            {passStub && (
              <View className='profile-page__identity-stub' data-testid='profile-stub'>
                <View className='profile-page__identity-stub-perforation' aria-hidden='true' />
                <View
                  className='profile-page__identity-stub-notch profile-page__identity-stub-notch--left'
                  aria-hidden='true'
                />
                <View
                  className='profile-page__identity-stub-notch profile-page__identity-stub-notch--right'
                  aria-hidden='true'
                />
                {/* View, not Text: the run is split so「Lv.」can be set as a unit
                    marker, and a View parent keeps the parts as real flex items
                    (nested Text-in-Text lay-out is not reliable in WXML). */}
                <View className='profile-page__identity-stub-left'>
                  {splitLevelLabel(passStub.left).map((part, index) => (
                    <Text
                      key={`${index}-${part.text}`}
                      className={part.marker ? 'profile-page__identity-stub-level-marker' : ''}
                    >
                      {part.text}
                    </Text>
                  ))}
                </View>
                <Text className='profile-page__identity-stub-right'>{passStub.right}</Text>
              </View>
            )}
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

        {/* 票夹 (2026-12-08 profile-pass): the only card this pass adds, and it
            replaced the 优惠券 row rather than sitting beside it. Credits lead,
            the soonest coupon follows, one CTA. Fail-closed: no credits, no
            coupon, no status → the card does not render at all. */}
        {ticketWallet.hasContent && (
          <View className='profile-page__wallet' data-testid='profile-wallet'>
            <View className='profile-page__wallet-main'>
              <Text className='profile-page__wallet-kicker'>票夹</Text>
              {ticketWallet.balance && (
                <View className='profile-page__wallet-balance'>
                  <Text className='profile-page__wallet-balance-value'>
                    {ticketWallet.balance.value}
                  </Text>
                  <Text className='profile-page__wallet-balance-unit'>
                    {ticketWallet.balance.unit}
                  </Text>
                </View>
              )}
              {walletMetaSegments.length > 0 && (
                <View className='profile-page__wallet-meta'>
                  {walletMetaSegments.map((segment, index) => (
                    <Text
                      key={`${segment.tone}-${index}`}
                      className={`profile-page__wallet-meta-part profile-page__wallet-meta-part--${segment.tone}`}
                    >
                      {segment.text}
                    </Text>
                  ))}
                </View>
              )}
            </View>
            {walletCtaVisible && (
              <View
                className='profile-page__wallet-cta'
                hoverClass='profile-page__wallet-cta--pressed'
                onClick={handleWalletCta}
                role='button'
                aria-label='去发现页挑一场'
                data-testid='profile-wallet-cta'
              >
                <Text className='profile-page__wallet-cta-text'>选一场</Text>
              </View>
            )}
          </View>
        )}

        {/* Block 3 — 入口列表 (AC-1/AC-8). Coupons moved into the 票夹 card above
            (2026-12-08). 我的入场卡 / 氛围报告 / 编辑资料 join the list on
            2026-12-08 so the tab can show and correct itself instead of only
            pointing outward: the card was unreachable (it is an onboarding step,
            so a naive link bounced to 发现), the report had no path at all for a
            completed user, and edit sat two taps inside a utility page. All three
            rows are gated on the redesign flag — the legacy fallback hero already
            carries the personality action — and the card row additionally waits
            for a finished profile (no nextStep, or `discover`), because the card
            would bounce a mid-onboarding user back to their owed step. */}
        <View className='profile-page__entries' data-testid='profile-entries'>
          {entryCardRowVisible && (
            <View
              className='profile-page__entry-row'
              hoverClass='profile-page__entry-row--pressed'
              onClick={() => {
                void handleOpenEntryCard()
              }}
              role='button'
              aria-label='打开我的入场卡'
              data-testid='profile-entry-card'
            >
              <View className='profile-page__entry-row-main'>
                <Text className='profile-page__entry-row-label'>我的入场卡</Text>
              </View>
              <View className='profile-page__entry-row-chevron' aria-hidden='true' />
            </View>
          )}
          {profileV17Enabled && (
            <View
              className='profile-page__entry-row'
              hoverClass='profile-page__entry-row--pressed'
              onClick={() => {
                void handleOpenPersonalityType('entry_row')
              }}
              role='button'
              aria-label={personalityActionLabel}
              data-testid='profile-report-entry'
            >
              <View className='profile-page__entry-row-main'>
                <Text className='profile-page__entry-row-label'>{personalityActionLabel}</Text>
              </View>
              <View className='profile-page__entry-row-chevron' aria-hidden='true' />
            </View>
          )}
          {profileV17Enabled && (
            <View
              className='profile-page__entry-row'
              hoverClass='profile-page__entry-row--pressed'
              onClick={() => {
                void handleOpenEditProfile()
              }}
              role='button'
              aria-label='编辑资料'
              data-testid='profile-edit-entry'
            >
              <View className='profile-page__entry-row-main'>
                <Text className='profile-page__entry-row-label'>编辑资料</Text>
              </View>
              <View className='profile-page__entry-row-chevron' aria-hidden='true' />
            </View>
          )}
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
