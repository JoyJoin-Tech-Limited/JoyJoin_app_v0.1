import { Canvas, Image, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  getMyPoolRegistrations,
  getPoolGroupAnalysis,
  getPoolGroupDetails,
  type PoolGroupDetailsResponse,
  type PoolGroupMemberSummary,
  type PoolRegistrationSummary,
} from '@shared/api'
import type { PairExplanation } from '@shared/types/groupAnalysis'
import { resolveArchetype } from '@shared/personality/archetypeNames'
import { getArchetypeHSL, formatHSLAsRGBA } from '@shared/archetypeColors'
import { cdnAsset } from '../../lib/utils/cdnAssets'
import { apiRequest } from '../../lib/api/api'
import { trackVenueDealCardImpression, trackVenueDealCardTap } from '../../lib/analytics/venueDealAnalytics'
import { useAuthGuard } from '../../hooks/useAuthGuard'
import LoadingScreen from '../../components/loading/LoadingScreen'
import Card from '../../components/ui/Card'
import ArchetypeHead from '../../components/mascot/ArchetypeHead'
import MissingArchetypePlaceholder from '../../components/mascot/MissingArchetypePlaceholder'
import TablemateCard from '../../components/TablemateCard'
import TablemateRosterCard from '../../components/TablemateRosterCard'
import VacatedSeatCard from '../../components/TablemateCard/VacatedSeatCard'
import TablemateDetailSheet from '../../components/TablemateDetailSheet'
import VenueDealCard from '../../components/VenueDealCard'
import { resolveVenueDealCardState } from '../../lib/matching/venueDealCardState'
import Button from '../../components/ui/Button'
import JoyJoinIcon from '../../components/ui/JoyJoinIcon'
import { haptics } from '../../lib/utils/haptics'
import { useMiniRevealMotion } from '../../hooks/useMiniRevealMotion'
import { buildPairKeyMemberMap, getPairChemistryTier, getPairChemistryWord } from '../../lib/utils/pairChemistry'
import { trackSurfaceAction, trackSurfaceView } from '../../lib/analytics/surfaceAnalytics'
import { getXiaoyueExpressionAsset } from '../../lib/mascot/xiaoyueExpressions'
import { GroupAnalysisSourceHint } from '../../components/GroupAnalysisSourceHint'
import AIGCLabel from '../../components/ai-content/AIGCLabel'
import AIContentReportButton from '../../components/ai-content/AIContentReportButton'
import { useAIGCLabelsEnabled } from '../../hooks/useAIGCLabelsEnabled'
import { openGatheringRoom } from '../../lib/navigation/matchingNavigation'
import { REGISTRATIONS_QUERY_KEY } from '../../lib/prefetchEngine'
import {
  readGroupSeatBaseline,
  resolveGroupSeatVacancy,
  writeGroupSeatBaseline,
} from '../../lib/matching/groupSeatVacancy'
import { STALE_TIME_GROUP_ANALYSIS_MS, TOAST_SHORT_MS, TOAST_MEDIUM_MS, MS_PER_MINUTE, MS_PER_HOUR } from '../../lib/utils/uiConstants'
import { formatEventFactDateTime, resolveEventDetailPhase } from '../../lib/utils/eventDisplay'
import { MINI_PROGRAM_ROUTES } from '../../lib/onboarding/onboardingRoutes'
import {
  generateGroupRevealPoster,
  GROUP_REVEAL_CANVAS_ID,
} from '../../lib/utils/momentsPosterFactory'
import './index.scss'

function getMemberName(member: PoolGroupMemberSummary) {
  return member.displayName || '匿名'
}

function getCountdown(dateTime?: string | null) {
  if (!dateTime) {
    return '时间待定'
  }

  const diff = new Date(dateTime).getTime() - Date.now()
  if (Number.isNaN(diff)) {
    return '时间待定'
  }

  if (diff <= 0) {
    return '活动进行中'
  }

  const totalMinutes = Math.floor(diff / MS_PER_MINUTE)
  if (totalMinutes >= 60) {
    const totalHours = Math.ceil(diff / MS_PER_HOUR)
    return `距离开始约 ${totalHours} 小时`
  }

  return `距离开始约 ${Math.max(totalMinutes, 1)} 分钟`
}

export default function PoolGroupDetailPage() {
  const router = useRouter()
  const groupId = router.params.groupId ?? ''
  const { user: currentUser, isLoading: authLoading } = useAuthGuard()
  const [, setPosterPath] = useState('')
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false)

  const {
    data: poolGroup,
    isLoading,
    error,
  } = useQuery<PoolGroupDetailsResponse>({
    queryKey: ['mini-program', 'pool-group', groupId],
    queryFn: () => getPoolGroupDetails(apiRequest, groupId),
    enabled: !!groupId && !authLoading,
  })

  const queryClient = useQueryClient()

  const { data: groupAnalysis, isLoading: isAnalysisLoading } = useQuery({
    queryKey: ['mini-program', 'pool-group-analysis', groupId],
    queryFn: () => getPoolGroupAnalysis(apiRequest, groupId),
    enabled: !!groupId && !authLoading,
    staleTime: STALE_TIME_GROUP_ANALYSIS_MS,
    retry: 1,
  })

  const aigcLabelsEnabled = useAIGCLabelsEnabled()
  const gatheringRoomEnabled = currentUser?.features?.gatheringRoomEnabled ?? false
  const prevVenueStatusRef = useRef<string | null>(null)
  const { shouldReduceMotion } = useMiniRevealMotion(router.params)

  // Deck-strip tap → open the member detail sheet (full connection copy +
  // interests + industry). The sheet takes over the detail role, so the
  // member rows below stay collapsed behind a toggle by default (#1 polish).
  const [sheetMemberId, setSheetMemberId] = useState<string | null>(null)
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null)
  const [rosterScrollTarget, setRosterScrollTarget] = useState<string | null>(null)
  const [isMemberListExpanded, setIsMemberListExpanded] = useState(false)
  // Deck scroll state: the "左滑看更多" hint chip shows until the first
  // scroll; progress dots take over from there. `deckOverflows` starts as a
  // length heuristic and is replaced by a real scrollWidth measurement once
  // the page settles (3 members on a wide screen do NOT overflow).
  const [deckHasScrolled, setDeckHasScrolled] = useState(false)
  const [activeDeckIndex, setActiveDeckIndex] = useState(0)
  const [deckOverflows, setDeckOverflows] = useState<boolean | null>(null)
  const deckPitchPxRef = useRef(0)
  const handleDeckScroll = useCallback((event: any) => {
    setDeckHasScrolled((prev) => prev || true)
    const scrollLeft = event?.detail?.scrollLeft
    if (typeof scrollLeft !== 'number') return
    if (deckPitchPxRef.current === 0) {
      const windowWidth = Taro.getWindowInfo?.().windowWidth ?? 375
      deckPitchPxRef.current = (245 + 24) * (windowWidth / 750) // card + gap
    }
    const next = Math.max(0, Math.round(scrollLeft / deckPitchPxRef.current))
    setActiveDeckIndex((prev) => (prev === next ? prev : next))
  }, [])

  // Terminal 桌友册: one card open at a time, and the opened card scrolls to
  // the top of the viewport so its panel is never born below the fold.
  const handleToggleRosterMember = useCallback(
    (userId: string) => {
      const next = expandedMemberId === userId ? null : userId
      setExpandedMemberId(next)
      setRosterScrollTarget(next ? `tablemate-roster-${userId}` : null)
    },
    [expandedMemberId],
  )

  useEffect(() => {
    if (!rosterScrollTarget) return undefined
    const timer = setTimeout(() => setRosterScrollTarget(null), 500)
    return () => clearTimeout(timer)
  }, [rosterScrollTarget])

  // Viewer-pair map for the deck strip + row temperature chips — same
  // construction as useMatchingStatusController (pairKey = sorted userIds).
  const members = useMemo(() => poolGroup?.members ?? [], [poolGroup])
  const currentUserId = currentUser?.id
  const viewerPairSummaryByMemberId = useMemo(() => {
    const map = new Map<string, PairExplanation>()
    if (!currentUserId || !groupAnalysis || members.length === 0) return map
    const pairKeyMemberMap = buildPairKeyMemberMap(members)
    const viewerPairs = (groupAnalysis.myPairs ?? groupAnalysis.pairExplanations ?? []).filter((pair) => {
      const pairMembers = pairKeyMemberMap.get(pair.pairKey)
      return Boolean(pairMembers && pairMembers.some((member) => member.userId === currentUserId))
    })
    viewerPairs.forEach((pair) => {
      const pairMembers = pairKeyMemberMap.get(pair.pairKey)
      const otherMember = pairMembers?.find((member) => member.userId !== currentUserId)
      if (otherMember) map.set(otherMember.userId, pair)
    })
    return map
  }, [currentUserId, groupAnalysis, members])

  const sheetMember = useMemo(
    () => members.find((member) => member.userId === sheetMemberId) ?? null,
    [members, sheetMemberId],
  )

  // ── Post-reveal Phase 0 安心补位: vacated-seat + collapse signals ──────
  // Registrations ride the SHARED REGISTRATIONS_QUERY_KEY cache (30s
  // staleTime, owned by prefetchEngine) — no new polling; this page simply
  // reads the same server state matching-status already fetches.
  const { data: allRegistrations } = useQuery<PoolRegistrationSummary[]>({
    queryKey: [...REGISTRATIONS_QUERY_KEY],
    queryFn: () => getMyPoolRegistrations(apiRequest),
    enabled: !!groupId && !authLoading,
    staleTime: 30_000,
  })

  // Collapse: the viewer's registration for THIS group was flipped to
  // unmatched after the group dropped below 4 (post-reveal cancel).
  const isCollapsedGroup = useMemo(
    () =>
      Boolean(
        allRegistrations?.some(
          (registration) =>
            registration.assignedGroupId === groupId && registration.matchStatus === 'unmatched',
        ),
      ),
    [allRegistrations, groupId],
  )

  // Vacated seats: remembered per-group seat baseline (storage) vs. the
  // server-advertised memberCount. Active groups only — collapsed/completed/
  // cancelled groups render no placeholders.
  // The completion sweep never writes eventPoolGroups.status, so terminal
  // detection must combine the group row with the clock. pool.status is the
  // authoritative cancellation flag (added to the group payload 2026-12).
  const resolvedDetailPhase = useMemo(() => {
    if (!poolGroup) return null
    return resolveEventDetailPhase({
      status: poolGroup.pool.status ?? poolGroup.group.status,
      dateTime: poolGroup.group.finalDateTime ?? poolGroup.pool.dateTime,
    })
  }, [poolGroup])
  const isEndedGroup = resolvedDetailPhase === 'ended'
  const isCancelledGroup = resolvedDetailPhase === 'cancelled'
  const isTerminalGroup = isEndedGroup || isCancelledGroup

  useEffect(() => {
    if (!isEndedGroup) return
    void Taro.setNavigationBarTitle({ title: '这桌人' })
  }, [isEndedGroup])

  const surfaceSessionRef = useRef(0)
  const surfaceTrackedRef = useRef(-1)
  useDidShow(() => {
    surfaceSessionRef.current += 1
  })
  useEffect(() => {
    if (!poolGroup) return
    const session = surfaceSessionRef.current
    if (surfaceTrackedRef.current === session) return
    surfaceTrackedRef.current = session
    trackSurfaceView(
      'pool_group_detail',
      isCancelledGroup
        ? 'cancelled'
        : isEndedGroup
          ? 'completed'
          : members.length > 1
            ? 'assigned'
            : 'pending',
    )
  }, [poolGroup, isCancelledGroup, isEndedGroup, members.length])
  const isGroupActive = Boolean(poolGroup) && !isCollapsedGroup && !isTerminalGroup
  const advertisedCount =
    poolGroup?.group.memberCount && poolGroup.group.memberCount > 0
      ? poolGroup.group.memberCount
      : members.length
  const [seatBaseline, setSeatBaseline] = useState<number | null>(null)

  useEffect(() => {
    if (!isGroupActive || !groupId || advertisedCount <= 0) return
    const remembered = readGroupSeatBaseline(groupId)
    const next = Math.max(remembered ?? 0, advertisedCount)
    setSeatBaseline(next)
    if (next !== remembered) {
      writeGroupSeatBaseline(groupId, next)
    }
  }, [isGroupActive, groupId, advertisedCount])

  const groupSeatVacancy = useMemo(
    () =>
      resolveGroupSeatVacancy({
        baseline: seatBaseline,
        advertisedCount,
        membersLength: members.length,
        isMatched: isGroupActive,
      }),
    [seatBaseline, advertisedCount, members.length, isGroupActive],
  )
  const vacatedSeatCount = groupSeatVacancy.vacatedSeatCount

  // Measure the deck's real overflow once members render — the hint chip and
  // progress dots should only exist when there is somewhere to scroll to.
  useEffect(() => {
    if (members.length <= 1) {
      setDeckOverflows(false)
      return
    }
    const query = Taro.createSelectorQuery()
    query.select('.pool-group-detail__deck-scroll').boundingClientRect()
    query.select('.pool-group-detail__deck-scroll').scrollOffset()
    query.exec((result) => {
      const rect = result?.[0]
      const scroll = result?.[1]
      if (rect && scroll && typeof scroll.scrollWidth === 'number') {
        setDeckOverflows(scroll.scrollWidth > rect.width + 8)
      }
    })
  }, [members.length])

  const deckMayOverflow = deckOverflows ?? members.length + vacatedSeatCount > 2
  const clampedActiveDeckIndex = Math.min(activeDeckIndex, Math.max(0, members.length - 1))

  useEffect(() => {
    if (!poolGroup) return
    const currentStatus = poolGroup.group.venueAssignmentStatus
    if (prevVenueStatusRef.current === 'unassigned' && currentStatus === 'assigned' && poolGroup.group.venueName) {
      haptics('success')
      Taro.showToast({ title: '场地已确定', icon: 'success', duration: 2000 })
    }
    prevVenueStatusRef.current = currentStatus ?? null
  }, [poolGroup])

  const handleShareGroupPoster = useCallback(async () => {
    if (!poolGroup || isGeneratingPoster) return
    setIsGeneratingPoster(true)
    try {
      const { group, pool } = poolGroup
      const path = await generateGroupRevealPoster({
        poolTitle: pool.title || '悦聚盲盒活动',
        groupNumber: group.groupNumber ?? undefined,
        eventType: pool.eventType || '悦聚活动',
        venueName: group.venueName || undefined,
        dateTimeText: formatEventFactDateTime(group.finalDateTime ?? pool.dateTime),
        members: members.map((m) => ({
          displayName: getMemberName(m),
          archetype: m.archetype || undefined,
        })),
        matchScore: group.matchScore ?? undefined,
      })
      setPosterPath(path)
      await Taro.showShareImageMenu({ path })
    } catch (err) {
      console.error('[PoolGroupDetail] poster generation failed:', err)
      Taro.showToast({ title: '海报没生成成功，再试试', icon: 'none', duration: TOAST_SHORT_MS })
    } finally {
      setIsGeneratingPoster(false)
    }
  }, [poolGroup, isGeneratingPoster])

  // ── 场地专属优惠（S3/S6）：状态与曝光 hook 必须在所有 early return 之前 ──
  const venueDeal = poolGroup?.group.venueDeal ?? null
  const venueDealState = resolveVenueDealCardState({
    deal: venueDeal,
    hasGuaranteedDeal: poolGroup?.pool.hasGuaranteedDeal,
    hasGuaranteedDealBinding: poolGroup?.pool.hasGuaranteedDealBinding,
    venueAssignmentStatus: poolGroup?.group.venueAssignmentStatus,
    queryError: Boolean(error),
    flagEnabled: currentUser?.features?.venueDealsEnabled === true,
    isCollapsedGroup,
  })
  const showVenueDealCard = !isTerminalGroup && venueDealState !== 'hidden'
  const dealImpressionsRef = useRef(new Set<string>())
  useEffect(() => {
    if (isTerminalGroup || venueDealState !== 'ticket' || !venueDeal || !poolGroup?.pool.id) return
    const key = `${groupId}:${venueDeal.id}`
    if (dealImpressionsRef.current.has(key)) return
    dealImpressionsRef.current.add(key)
    trackVenueDealCardImpression({ poolId: poolGroup.pool.id, groupId, deal: venueDeal })
  }, [isTerminalGroup, venueDealState, venueDeal, poolGroup?.pool.id, groupId])

  if (authLoading || isLoading) {
    return <LoadingScreen message='揭晓小队中…' />
  }

  if (error && !poolGroup) {
    return (
      <View className='pool-group-detail__error' role='alert' aria-live='polite'>
        <Image
          className='pool-group-detail__error-hero'
          src={cdnAsset('/assets/lovart/lovart-generic-error.webp')}
          mode='widthFix'
          lazyLoad
        />
        <Text className='pool-group-detail__error-text'>加载小队详情没成功</Text>
        <View className='pool-group-detail__error-actions'>
          <Button variant='primary' onClick={() => {
            haptics('light')
            queryClient.invalidateQueries({ queryKey: ['mini-program', 'pool-group', groupId] })
          }}
          >
            重试
          </Button>
          <Button variant='secondary' onClick={() => {
            haptics('light')
            Taro.switchTab({ url: '/pages/events/index' })
          }}
          >
            返回活动
          </Button>
        </View>
      </View>
    )
  }

  // refetch 失败但仍有既有数据时继续渲染旧内容（优惠卡走读取失败态）；
  // 没有任何数据且不在加载中时才需要兜底。
  if (!poolGroup) return null

  const { group, pool } = poolGroup
  const isVenuePending = group.venueAssignmentStatus === 'unassigned'
  const venueName = group.venueName?.trim() ?? ''
  const venueAddress = group.venueAddress?.trim() ?? ''
  const locationText = isVenuePending ? '' : [venueName, venueAddress].filter(Boolean).join(' ')

  // venueDeal / venueDealState / 曝光已在 early return 之前计算，避免 hooks 顺序错误。
  const handleDealRetry = () => {
    haptics('light')
    queryClient.invalidateQueries({ queryKey: ['mini-program', 'pool-group', groupId] })
  }

  const handleCopyAddress = () => {
    if (!locationText) {
      return
    }

    haptics('light')
    Taro.setClipboardData({
      data: locationText,
      success: () => {
        trackSurfaceAction('pool_group_detail', 'copy_address')
        Taro.showToast({ title: '地址已复制，去地图粘贴搜索', icon: 'none', duration: TOAST_MEDIUM_MS })
      },
      fail: () => {
        Taro.showToast({ title: '复制失败，请稍后再试', icon: 'none', duration: TOAST_MEDIUM_MS })
      },
    })
  }

  if (isTerminalGroup) {
    return (
      <ScrollView
        className='pool-group-detail'
        scrollY
        enhanced
        showScrollbar={false}
        scrollIntoView={rosterScrollTarget || undefined}
      >
        <View className='pool-group-detail__scroll-inner pool-group-detail__scroll-inner--terminal'>
          {isEndedGroup ? (
            <View className='pool-group-detail__roster-page'>
              <View className='pool-group-detail__roster-head'>
                {group.groupNumber ? (
                  <Text className='pool-group-detail__roster-group'>#{group.groupNumber}组</Text>
                ) : (
                  <View className='pool-group-detail__roster-group-spacer' />
                )}
                {group.matchScore != null ? (
                  <Text className='pool-group-detail__roster-score'>合拍度 {group.matchScore}</Text>
                ) : null}
              </View>
              {members.length === 0 ? (
                <Text className='pool-group-detail__roster-empty'>这桌没有成员资料</Text>
              ) : (
                <View
                  className='pool-group-detail__roster-list'
                  role='list'
                  aria-label='这桌人'
                >
                  {members.map((member) => (
                    <TablemateRosterCard
                      key={member.userId}
                      member={member}
                      viewerPair={viewerPairSummaryByMemberId.get(member.userId) ?? null}
                      isCurrentUser={member.userId === currentUserId}
                      expanded={expandedMemberId === member.userId}
                      onToggle={() => handleToggleRosterMember(member.userId)}
                      reduceMotion={shouldReduceMotion}
                    />
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {isCancelledGroup ? (
            <View className='pool-group-detail__terminal-page'>
              <Card className='pool-group-detail__terminal-card'>
                <Text className='pool-group-detail__terminal-title'>这场没有成行</Text>
                <Text className='pool-group-detail__terminal-refund'>报名费原路退回</Text>
                <Text className='pool-group-detail__terminal-text'>有问题，回活动详情找客服</Text>
                <Button
                  className='pool-group-detail__terminal-cta'
                  onClick={() => {
                    haptics('light')
                    void Taro.switchTab({ url: MINI_PROGRAM_ROUTES.discover })
                  }}
                >
                  查看下一场
                </Button>
              </Card>
            </View>
          ) : null}
        </View>
      </ScrollView>
    )
  }

  return (
    <ScrollView
      className='pool-group-detail'
      scrollY
      enhanced
      showScrollbar={false}
    >
      <View className='pool-group-detail__scroll-inner'>
      <View className='pool-group-detail__header'>
        {group.groupNumber ? (
          <View className='pool-group-detail__group-badge'>
            <View className='jj-icon-text'>
              <JoyJoinIcon emoji='✨' tier='reveal' size={20} />
              <Text className='pool-group-detail__group-badge-text'>#{group.groupNumber}组</Text>
            </View>
          </View>
        ) : null}
        <Text className='pool-group-detail__title'>{pool.title || '你的小队详情已解锁'}</Text>
        <Text className='pool-group-detail__subtitle'>
          {group.matchExplanation || pool.description || '出发前再确认一次时间和地点'}
        </Text>
        {isAnalysisLoading ? (
          <Text className='pool-group-detail__analysis-hint'>正在加载悦仔解析…</Text>
        ) : null}
        {groupAnalysis?.groupDynamics ? (
          <Card className='pool-group-detail__analysis-card'>
            <View className='pool-group-detail__analysis-header'>
              <Text className='pool-group-detail__analysis-label'>悦仔 · 这桌氛围</Text>
            </View>
            <Text className='pool-group-detail__analysis-body'>{groupAnalysis.groupDynamics}</Text>
            {groupAnalysis.iceBreakers && groupAnalysis.iceBreakers.length > 0 ? (
              <Text className='pool-group-detail__analysis-ice'>
                开场灵感：{groupAnalysis.iceBreakers[0]}
              </Text>
            ) : null}
            {aigcLabelsEnabled && (
              <View className='pool-group-detail__analysis-footer'>
                <AIGCLabel meta={groupAnalysis.meta?.aigc} />
                <AIContentReportButton
                  variant='text'
                  className='pool-group-detail__analysis-report'
                  options={{
                    reason: '举报“这桌氛围”AI 生成内容',
                    relatedEventId: poolGroup?.group.id ?? poolGroup?.pool.id,
                  }}
                />
              </View>
            )}
            <GroupAnalysisSourceHint analysis={groupAnalysis} />
          </Card>
        ) : null}
        <Text className='pool-group-detail__countdown'>
          {getCountdown(group.finalDateTime ?? pool.dateTime)}
        </Text>
        {group.matchScore != null ? (
          <View className='pool-group-detail__match-score'>
            <Text className='pool-group-detail__match-score-text'>合拍度 {group.matchScore}</Text>
          </View>
        ) : null}
      </View>

      <Card className='pool-group-detail__card'>
        <Text className='pool-group-detail__card-title'>活动信息</Text>
        <View className='pool-group-detail__info-row'>
          <View className='jj-icon-text'>
            <JoyJoinIcon emoji='📅' size={24} />
            <Text className='pool-group-detail__info-label'>时间</Text>
          </View>
          <Text className='pool-group-detail__info-value'>
            {formatEventFactDateTime(group.finalDateTime ?? pool.dateTime)}
          </Text>
        </View>
        <View className='pool-group-detail__info-row'>
          <View className='jj-icon-text'>
            <JoyJoinIcon emoji='📍' size={24} />
            <Text className='pool-group-detail__info-label'>地点</Text>
          </View>
          <Text className='pool-group-detail__info-value'>
            {isVenuePending ? '场地安排中' : venueName || [pool.city, pool.district].filter(Boolean).join(' · ') || '场地安排中'}
          </Text>
        </View>
        <View className='pool-group-detail__info-row'>
          <View className='jj-icon-text'>
            <JoyJoinIcon emoji='🎯' size={24} />
            <Text className='pool-group-detail__info-label'>类型</Text>
          </View>
          <Text className='pool-group-detail__info-value'>{pool.eventType || '悦聚活动'}</Text>
        </View>
        <View className='pool-group-detail__info-row'>
          <View className='jj-icon-text'>
            <JoyJoinIcon emoji='👥' size={24} />
            <Text className='pool-group-detail__info-label'>人数</Text>
          </View>
          <Text className='pool-group-detail__info-value'>{group.memberCount || members.length}人桌</Text>
        </View>
      </Card>

      {pool.description ? (
        <Card className='pool-group-detail__card'>
          <Text className='pool-group-detail__card-title'>活动介绍</Text>
          <Text className='pool-group-detail__description'>{pool.description}</Text>
        </Card>
      ) : null}

      {locationText ? (
        <Card className='pool-group-detail__card' aria-label='场地信息'>
          <Text className='pool-group-detail__card-title'>地点信息</Text>
          <View className='pool-group-detail__info-row'>
            <Text className='pool-group-detail__info-label'><JoyJoinIcon emoji='🏠' size={24} /> 地址</Text>
            <Text className='pool-group-detail__info-value'>
              {[venueName, venueAddress].filter(Boolean).join('\n')}
            </Text>
          </View>
          {pool.city ? (
            <View className='pool-group-detail__info-row'>
              <Text className='pool-group-detail__info-label'><JoyJoinIcon emoji='🌆' size={24} /> 地区</Text>
              <Text className='pool-group-detail__info-value'>
                {pool.city}{pool.district ? ` · ${pool.district}` : ''}
              </Text>
            </View>
          ) : null}
          <View className='pool-group-detail__map-actions'>
            <Button onClick={handleCopyAddress}><JoyJoinIcon emoji='🗺️' size={24} /> 复制地址</Button>
          </View>
        </Card>
      ) : isVenuePending ? (
        <Card className='pool-group-detail__card pool-group-detail__card--tbd'>
          <View className='pool-group-detail__tbd-header'>
            <Image
              className='pool-group-detail__tbd-mascot'
              src={getXiaoyueExpressionAsset('neutralInformation')}
              mode='aspectFit'
              lazyLoad
            />
            <View className='pool-group-detail__tbd-title-group'>
              <Text className='pool-group-detail__card-title'>地点信息</Text>
              <Text className='pool-group-detail__tbd-subtitle'>悦仔还在帮你们锁定最合适的场地</Text>
            </View>
          </View>
          <View className='pool-group-detail__info-row'>
            <Text className='pool-group-detail__info-label'><JoyJoinIcon emoji='⏳' size={24} /> 状态</Text>
            <Text className='pool-group-detail__info-value pool-group-detail__info-value--tbd'>
              场地安排中
            </Text>
          </View>
          <View className='pool-group-detail__info-row'>
            <Text className='pool-group-detail__info-label'>&nbsp;</Text>
            <Text className='pool-group-detail__info-value pool-group-detail__info-value--tbd-hint'>
              活动开始前 24 小时确认场地
            </Text>
          </View>
        </Card>
      ) : null}

      {showVenueDealCard ? (
        <VenueDealCard
          deal={venueDeal}
          locked={venueDealState === 'locked'}
          error={venueDealState === 'error'}
          adjusted={venueDealState === 'adjusted'}
          onRetry={handleDealRetry}
          onPress={venueDealState === 'ticket' ? () => {
            if (venueDeal) trackVenueDealCardTap({ poolId: pool.id, groupId, deal: venueDeal })
            trackSurfaceAction('pool_group_detail', 'open_credential')
            void Taro.navigateTo({
              url: `/pages/pool-group-detail/credential/index?groupId=${encodeURIComponent(groupId)}`,
            })
          } : undefined}
        />
      ) : null}

      {isCollapsedGroup ? (
        <Card className='pool-group-detail__notice-card pool-group-detail__notice-card--collapse'>
          <Text className='pool-group-detail__notice-title'>这次没能成行</Text>
          <Text className='pool-group-detail__notice-text'>
            报名费已退回 已为你优先保留下一场的排桌资格
          </Text>
        </Card>
      ) : null}

      {!isCollapsedGroup && vacatedSeatCount > 0 ? (
        <Card className='pool-group-detail__notice-card'>
          <Text className='pool-group-detail__notice-text'>
            {`有位伙伴临时来不了 今晚这桌 ${groupSeatVacancy.displayCount} 人`}
          </Text>
        </Card>
      ) : null}

      <View className='pool-group-detail__deck-strip'>
        <Text className='pool-group-detail__deck-title'>先翻牌，再见面</Text>
        <ScrollView
          className='pool-group-detail__deck-scroll'
          scrollX
          enhanced
          showScrollbar={false}
          onScroll={handleDeckScroll}
          aria-label='桌友卡片，左右滑动浏览'
        >
          <View className='pool-group-detail__deck-track'>
            {members.map((member, index) => (
              <TablemateCard
                key={member.userId}
                member={member}
                viewerPair={viewerPairSummaryByMemberId.get(member.userId) ?? null}
                isCurrentUser={member.userId === currentUserId}
                dealt
                dealKey={`pgd-${groupId}-${member.userId}`}
                entranceDelayMs={shouldReduceMotion ? 0 : index * 120}
                reduceMotion={shouldReduceMotion}
                onTap={() => setSheetMemberId(member.userId)}
              />
            ))}
            {Array.from({ length: vacatedSeatCount }).map((_, seatIndex) => (
              <VacatedSeatCard
                key={`vacated-seat-${seatIndex}`}
                reduceMotion={shouldReduceMotion}
              />
            ))}
          </View>
        </ScrollView>
        {!deckHasScrolled && deckMayOverflow ? (
          <View className='pool-group-detail__deck-hint' aria-hidden='true'>
            <Text className='pool-group-detail__deck-hint-text'>左滑看更多</Text>
          </View>
        ) : null}
        {deckMayOverflow ? (
          <View className='pool-group-detail__deck-dots' aria-hidden='true'>
            {members.map((member, index) => (
              <View
                key={member.userId}
                className={[
                  'pool-group-detail__deck-dot',
                  index === clampedActiveDeckIndex ? 'pool-group-detail__deck-dot--active' : '',
                ].filter(Boolean).join(' ')}
              />
            ))}
          </View>
        ) : null}
      </View>

      <Card className='pool-group-detail__card'>
        <View
          className='pool-group-detail__members-toggle'
          role='button'
          aria-expanded={isMemberListExpanded}
          onClick={() => {
            haptics('light')
            setIsMemberListExpanded((prev) => !prev)
          }}
        >
          <Text className='pool-group-detail__members-title'>完整名单 ({group.memberCount || members.length})</Text>
          <Text className='pool-group-detail__members-toggle-text'>
            {isMemberListExpanded ? '收起' : '展开'}
          </Text>
        </View>
        {isMemberListExpanded ? (
        <View className='pool-group-detail__members-list'>
          {members.map((member) => {
            const name = getMemberName(member)
            const isCurrentUser = member.userId === currentUserId
            const visibleTags = (member.topInterests ?? []).slice(0, 3)
            const pairSummary = viewerPairSummaryByMemberId.get(member.userId)
            const temperatureTier = getPairChemistryTier(pairSummary?.chemistryScore)
            const archetypeId = member.archetype ? resolveArchetype(member.archetype)?.id ?? null : null
            const foilBorderColor = archetypeId
              ? formatHSLAsRGBA(getArchetypeHSL(archetypeId), 0.35)
              : undefined

            return (
              <View
                key={member.userId}
                id={`pgd-member-${member.userId}`}
                className={
                  'pool-group-detail__member-card' +
                  (isCurrentUser ? ' pool-group-detail__member-card--current' : '')
                }
                style={foilBorderColor ? { borderColor: foilBorderColor } : undefined}
              >
                <View className='pool-group-detail__member-avatar'>
                  {member.archetype ? (
                    <ArchetypeHead archetype={member.archetype} size={72} variant='head' />
                  ) : (
                    <MissingArchetypePlaceholder size={72} />
                  )}
                </View>

                <View className='pool-group-detail__member-content'>
                  <View className='pool-group-detail__member-name-row'>
                    <Text className='pool-group-detail__member-name' numberOfLines={1}>{name}</Text>
                    {member.ageLabel ? (
                      <Text className='pool-group-detail__member-meta' numberOfLines={1}>{member.ageLabel}</Text>
                    ) : null}
                    {isCurrentUser ? (
                      <View className='pool-group-detail__member-you-badge'>
                        <Text className='pool-group-detail__member-you-text'>我</Text>
                      </View>
                    ) : null}
                    {!isCurrentUser && pairSummary ? (
                      <View
                        className={
                          'pool-group-detail__member-temp-chip' +
                          (temperatureTier ? ` pool-group-detail__member-temp-chip--${temperatureTier}` : '')
                        }
                      >
                        <Text className='pool-group-detail__member-temp-chip-text'>
                          {getPairChemistryWord(pairSummary.chemistryScore)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {member.archetype ? (
                    <Text className='pool-group-detail__member-archetype' numberOfLines={1}>
                      {resolveArchetype(member.archetype)?.nameCn ?? member.archetype}
                    </Text>
                  ) : null}

                  {member.industryNicheLabel ? (
                    <Text className='pool-group-detail__member-meta' numberOfLines={1}>{member.industryNicheLabel}</Text>
                  ) : null}

                  {visibleTags.length > 0 ? (
                    <View className='pool-group-detail__member-tags'>
                      {visibleTags.map((interest) => (
                        <Text key={interest} className='pool-group-detail__member-tag'>
                          {interest}
                        </Text>
                      ))}
                      {(member.topInterests?.length ?? 0) - visibleTags.length > 0 ? (
                        <Text className='pool-group-detail__member-tag pool-group-detail__member-tag--more'>
                          +{(member.topInterests?.length ?? 0) - visibleTags.length}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </View>
            )
          })}
        </View>
        ) : null}
      </Card>

      <Card className='pool-group-detail__card'>
        <Text className='pool-group-detail__card-title'>规则与到场指南</Text>
        <View className='pool-group-detail__rules'>
          <View className='pool-group-detail__rule-item'>
            <JoyJoinIcon emoji='⏰' size={24} className='pool-group-detail__rule-icon' />
            <Text className='pool-group-detail__rule'>请提前 15 分钟到场</Text>
          </View>
          <View className='pool-group-detail__rule-item'>
            <JoyJoinIcon emoji='🚫' size={24} className='pool-group-detail__rule-icon' />
            <Text className='pool-group-detail__rule'>开局前 24 小时内不可退</Text>
          </View>
          <View className='pool-group-detail__rule-item'>
            <JoyJoinIcon emoji='⚠️' size={24} className='pool-group-detail__rule-icon' />
            <Text className='pool-group-detail__rule'>迟到/缺席将影响信用分</Text>
          </View>
          <View className='pool-group-detail__rule-item'>
            <JoyJoinIcon emoji='💬' tier='chemistry' size={24} className='pool-group-detail__rule-icon' />
            <Text className='pool-group-detail__rule'>活动开始后可从活动页进入聊天或破冰入口</Text>
          </View>
        </View>
      </Card>

      <View className='pool-group-detail__actions'>
        {gatheringRoomEnabled ? (
          <Button
            className='pool-group-detail__action pool-group-detail__action--room'
            variant='secondary'
            onClick={() => {
              haptics('light')
              openGatheringRoom(groupId)
            }}
          >
            <View className='pool-group-detail__action-mark'>聚</View>
            <Text className='pool-group-detail__action-label'>进入集结房间</Text>
          </Button>
        ) : null}
        <Button
          className='pool-group-detail__action pool-group-detail__action--share'
          variant='secondary'
          onClick={() => {
            haptics('light')
            handleShareGroupPoster()
          }}
          disabled={isGeneratingPoster}
        >
          <View className='pool-group-detail__action-mark'>享</View>
          <Text className='pool-group-detail__action-label'>
            {isGeneratingPoster ? '生成中…' : '分享小分队'}
          </Text>
        </Button>
        <Button
          className='pool-group-detail__action pool-group-detail__action--back'
          variant='secondary'
          onClick={() => {
            haptics('light')
            Taro.switchTab({ url: '/pages/events/index' })
          }}
        >
          <View className='pool-group-detail__action-mark'>返</View>
          <Text className='pool-group-detail__action-label'>返回活动</Text>
        </Button>
      </View>

      {/* Hidden canvas for group reveal poster generation */}
      <Canvas
        canvasId={GROUP_REVEAL_CANVAS_ID}
        className='pool-group-detail__hidden-canvas'
        style={{ position: 'fixed', left: '-9999px', top: '-9999px', width: '750px', height: '1000px' }}
      />

      <View className='pool-group-detail__spacer' />

      {/* Member detail bottom sheet — opened by tapping a 桌友卡. */}
      <TablemateDetailSheet
        visible={sheetMember != null}
        member={sheetMember}
        viewerPair={sheetMember ? viewerPairSummaryByMemberId.get(sheetMember.userId) ?? null : null}
        isCurrentUser={sheetMember?.userId === currentUserId}
        reduceMotion={shouldReduceMotion}
        onClose={() => setSheetMemberId(null)}
      />
      </View>
    </ScrollView>
  )
}
