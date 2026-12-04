import { CustomWrapper, Image, ScrollView, Text, View } from '@tarojs/components'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useDidShow } from '@tarojs/taro'
import { getStatusLabel } from '@shared/features/matching-status'
import { getErrorMessage } from '@shared/copy/errorBaselines'
import LoadingScreen from '../../components/loading/LoadingScreen'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ArchetypeHead from '../../components/mascot/ArchetypeHead'
import StatusCard from '../../components/ui/StatusCard'
import JoyJoinIcon from '../../components/ui/JoyJoinIcon'
import EventSummaryCard from '../../components/events/EventSummaryCard'
import { getXiaoyueExpressionAsset } from '../../lib/mascot/xiaoyueExpressions'
import { trackSurfaceAction, trackSurfaceView } from '../../lib/analytics/surfaceAnalytics'
import {
  MatchingHero,
  MatchingStatusDetailSections,
  MatchingStatusLiveOverlay,
  MatchingStatusPendingSection,
} from './MatchingStatusSections'
import { MatchCompassShell } from './MatchCompassSections'
import { haptics } from '../../lib/utils/haptics'
import { formatEventFactDateTime } from '../../lib/utils/eventDisplay'
import { useAuth } from '../../hooks/useAuth'
import {
  MATCHING_NO_MATCH_HERO_SRC,
  MATCHING_WAITING_HERO_SRC,
} from './constants'
import MatchHistorySection from './MatchHistorySection'
import { useMatchingStatusController } from './useMatchingStatusController'
import { useDeviceTier } from '../../hooks/useDeviceTier'
import './index.scss'

export default function MatchingStatusPage() {
  const router = useRouter()
  const { user: authUser } = useAuth()
  // G10 2026-12-02: the compass is a preference tool, not a second status
  // story. It stays behind one banner until the user asks to tune.
  const [compassOpen, setCompassOpen] = useState(false)
  const viewerArchetype = authUser?.primaryArchetype ?? authUser?.archetype ?? 'corgi'
  const registrationId = router.params.registrationId ?? ''
  const controller = useMatchingStatusController({
    registrationId,
    routerParams: router.params,
  })

  const {
    chemistryTokens,
    unifiedReveal,
    countdown,
    currentFill,
    effectiveEventDateTime,
    effectiveGroupDetails,
    currentUserId,
    finishLiveJourney,
    groupAnalysis,
    hasRevealed,
    historicalMatches,
    isCollapsedRegistration,
    vacatedSeatCount,
    groupDisplayCount,
    handleBrowsePools: _handleBrowsePools,
    handleCancel: _handleCancel,
    handleContinueFromMembers,
    handleOpenMatchedJourney: _handleOpenMatchedJourney,
    handleRefreshWaitingState: _handleRefreshWaitingState,
    handleRejoinPool: _handleRejoinPool,
    invalidateRegistrationQuery: _invalidateRegistrationQuery,
    handleRetryLiveReveal: _handleRetryLiveReveal,
    handleDismissLiveReveal: _handleDismissLiveReveal,
    handleStartSquadUnboxing,
    isCancelling,
    isLoadingLiveGroupDetails,
    leadIceBreaker,
    liveRevealError,
    liveStage,
    matchStatus,
    matchedData,
    maxGroupSize,
    minGroupSize,
    newMemberArchetype,
    newMemberJoined,
    persistedThemeSummary,
    refreshCountdown,
    resolvedGroupId,
    rootClassName,
    seatsNeeded,
    screenState,
    shouldReduceMotion,
    similarPools,
    stageTemperature,
    switchToEventsTab: _switchToEventsTab,
    navigateBackOrEventsTab: _navigateBackOrEventsTab,
    venueUnlocked,
    viewerPairSummaryByMemberId,
    viewerSpotlight,
    waitingCopy,
    waitingSeats,
    matchCompassEnabled,
    matchCompass,
    isMatchCompassFetching,
    handleUpdateMatchCompass,
    isFullPoolBannerVisible,
    handleDismissFullPoolBanner,
    matchingLiveRevealEnabled,
    matchingPuzzlePreludeEnabled,
  } = controller

  const handleBrowsePools = () => { haptics('light'); _handleBrowsePools() }
  const handleCancel = () => { haptics('light'); trackSurfaceAction('matching_status', 'cancel'); _handleCancel() }
  const handleOpenMatchedJourney = useCallback(() => {
    haptics('medium')
    trackSurfaceAction('matching_status', 'open_group')
    _handleOpenMatchedJourney()
  }, [_handleOpenMatchedJourney])
  const handleRefreshWaitingState = () => {
    haptics('light')
    trackSurfaceAction('matching_status', 'retry')
    _handleRefreshWaitingState()
  }

  const hasDidShowRef = useRef(false)
  const surfaceSessionRef = useRef(0)
  const surfaceViewRef = useRef(-1)
  useDidShow(() => {
    surfaceSessionRef.current += 1
    // Skip the first show (mount) to avoid duplicating the initial query fetch.
    if (!hasDidShowRef.current) {
      hasDidShowRef.current = true
      return
    }
    _handleRefreshWaitingState()
  })
  const handleRejoinPool = (poolId: string) => { haptics('light'); _handleRejoinPool(poolId) }
  const invalidateRegistrationQuery = () => { haptics('light'); _invalidateRegistrationQuery() }
  const handleRetryLiveReveal = () => { haptics('light'); _handleRetryLiveReveal() }
  const handleDismissLiveReveal = () => { haptics('light'); _handleDismissLiveReveal() }
  const switchToEventsTab = () => { haptics('light'); _switchToEventsTab() }
  const navigateBackOrEventsTab = () => { haptics('light'); _navigateBackOrEventsTab() }

  useEffect(() => {
    const kind = screenState.kind
    if (kind === 'loading' || kind === 'error') return
    const session = surfaceSessionRef.current
    if (surfaceViewRef.current === session) return
    surfaceViewRef.current = session
    trackSurfaceView(
      'matching_status',
      kind === 'cancelled'
        ? 'cancelled'
        : hasRevealed
          ? 'revealed'
          : matchStatus === 'matched'
            ? 'matched'
            : 'waiting',
    )
  }, [screenState.kind, hasRevealed, matchStatus])

  const { isPrimary } = useDeviceTier()
  const enableAnimations = isPrimary && !shouldReduceMotion

  // Celebration haptic when user gets matched — fire only on transition to matched,
  // not on every re-mount (e.g., swipe-back), to avoid repetitive haptic noise.
  const prevMatchStatusRef = useRef(matchStatus)
  useEffect(() => {
    const prev = prevMatchStatusRef.current
    const now = matchStatus
    prevMatchStatusRef.current = now
    if (now === 'matched' && prev !== 'matched' && !shouldReduceMotion) {
      haptics('success')
    }
  }, [matchStatus, shouldReduceMotion])

  switch (screenState.kind) {
    case 'loading':
      return (
        <View className='matching-status__loading-shake'>
          <LoadingScreen message='正在拼合你的同好桌…' />
        </View>
      )
    case 'error':
      return (
        <View className={`${rootClassName} matching-status--static`}>
          <View className={`matching-status__error ${enableAnimations ? 'matching-status__special-state--enter' : ''}`}>
            <StatusCard
              tone='error'
              title={getErrorMessage('load-failed')}
              action={{
                label: '返回',
                onClick: navigateBackOrEventsTab,
                variant: 'secondary',
              }}
            />
            <View className='matching-status__error-actions'>
              <Button
                variant='primary'
                className='matching-status__error-retry-btn'
                onClick={invalidateRegistrationQuery}
              >
                重试
              </Button>
            </View>
          </View>
        </View>
      )
    case 'not-found':
      return (
        <View className={`${rootClassName} matching-status--static`}>
          <View className={`matching-status__error ${enableAnimations ? 'matching-status__special-state--enter' : ''}`}>
            <StatusCard
              tone='info'
              title='没有找到报名记录'
              action={{
                label: '返回',
                onClick: navigateBackOrEventsTab,
                variant: 'secondary',
              }}
            />
          </View>
        </View>
      )
    case 'cancelled':
      return (
        <View className={`${rootClassName} matching-status--static`}>
        <Card className={`matching-status__special-card ${enableAnimations ? 'matching-status__special-state--enter' : ''}`}>
          <ArchetypeHead archetype={viewerArchetype} size={88} className='matching-status__special-icon' variant='head' />
            <Text className='matching-status__special-title'>这场活动已取消</Text>
            {/* Copy freeze: a cancellation still owes the user an explanation.
                The CTA below carries the next step, so the line stays short. */}
            <Text className='matching-status__special-text'>很抱歉，这场活动未能按计划进行。</Text>
            <View className='matching-status__actions'>
              <Button className='matching-status__cta-btn' onClick={handleBrowsePools}>
                去看看别的活动
              </Button>
              <Button
                variant='secondary'
                className='matching-status__secondary-btn'
                onClick={switchToEventsTab}
              >
                返回我的活动
              </Button>
            </View>
          </Card>
        </View>
      )
    case 'no-match': {
      const currentRegistration = screenState.registration

      return (
        <ScrollView className={rootClassName} scrollY enhanced showScrollbar={false}>
          <View className='matching-status__scroll-inner'>
          <MatchingHero
            heroSrc={MATCHING_NO_MATCH_HERO_SRC}
            className='matching-status__hero--no-match'
          />

          <Card className={`matching-status__special-card matching-status__special-card--stacked ${enableAnimations ? 'matching-status__special-state--enter' : ''}`}>
            <Image
              className='matching-status__special-mascot'
              mode='aspectFit'
              src={getXiaoyueExpressionAsset('optOutReassure')}
            />
            <Text className='matching-status__special-title'>这次还没等到合适的一桌</Text>
            <Text className='matching-status__special-text'>
              {countdown.label}，与其勉强凑桌，不如等下一场
            </Text>
            <View className='matching-status__actions'>
              <Button className='matching-status__cta-btn' onClick={handleBrowsePools}>
                看看别的活动
              </Button>
              <Button
                variant='secondary'
                className='matching-status__secondary-btn'
                onClick={invalidateRegistrationQuery}
              >
                刷新状态
              </Button>
            </View>
          </Card>

          {similarPools.length > 0 ? (
            <View className='matching-status__similar-section'>
              <Text className='matching-status__similar-title'>附近还有这些局</Text>
              {similarPools.map((pool) => (
                <Card key={pool.id} className='matching-status__similar-card'>
                  <Text className='matching-status__similar-name'>{pool.title ?? '推荐活动'}</Text>
                  <Text className='matching-status__similar-meta'>
                    {pool.eventType ?? currentRegistration.poolEventType}
                    {pool.city ? ` · ${pool.city}` : ''}
                    {pool.district ? ` ${pool.district}` : ''}
                  </Text>
                  <Text className='matching-status__similar-meta'>
                    {formatEventFactDateTime(pool.dateTime)}
                    {typeof pool.registrationCount === 'number'
                      ? ` · 已有 ${pool.registrationCount} 人入座`
                      : ''}
                  </Text>
                  <Button
                    variant='secondary'
                    className='matching-status__similar-btn'
                    onClick={() => handleRejoinPool(pool.id)}
                  >
                    重新报名这场
                  </Button>
                </Card>
              ))}
            </View>
          ) : null}

          <View className='matching-status__spacer' />
          </View>
        </ScrollView>
      )
    }
    case 'ready':
      break
  }

  const currentRegistration = screenState.registration

  const groupAnalysisDebugMeta = groupAnalysis
    ? {
        fromCache: groupAnalysis.fromCache,
        generatedAt: groupAnalysis.generatedAt,
      }
    : null

  return (
    <ScrollView className={rootClassName} scrollY enhanced showScrollbar={false}>
      <View className='matching-status__scroll-inner'>
      {matchStatus === 'pending' ? (
        <MatchingHero
          heroSrc={MATCHING_WAITING_HERO_SRC}
          className='matching-status__hero--waiting'
        />
      ) : null}

      <View
        className={`matching-status__header${matchStatus === 'pending' ? ' matching-status__header--with-hero' : ''}`}
      >
        {matchStatus === 'pending' || matchStatus === 'matched' || matchStatus === 'completed' ? (
          <ArchetypeHead archetype={viewerArchetype} size={44} className='matching-status__header-icon' variant='head' />
        ) : null}
        <Text className='matching-status__status-title'>
          {isCollapsedRegistration ? '这次没能成行' : getStatusLabel(matchStatus)}
        </Text>
        {/* Pending already explains the wait inside the waiting card. Keeping
            this line here repeats the countdown and pushes the table below the
            fold; other statuses still need their next-step line. */}
        {matchStatus !== 'pending' ? (
          <Text className='matching-status__status-hint'>
            {isCollapsedRegistration
              ? '报名费已原路退回。看看下一场。'
              : matchStatus === 'unmatched'
                ? '这场没成行，报名费已原路退回。看看下一场。'
                : venueUnlocked
                  ? '桌友和活动信息已解锁，今晚的安排在下面'
                  : '桌友已经定了，活动详情在下一页'}
          </Text>
        ) : null}
      </View>

      {isCollapsedRegistration ? (
        <Card className='matching-status__notice-card matching-status__notice-card--collapse'>
          <Text className='matching-status__notice-title'>这次没能成行</Text>
          <Text className='matching-status__notice-text'>
            报名费已退回。已为你优先保留下一场的排桌资格
          </Text>
          <View className='matching-status__notice-actions'>
            <Button
              variant='secondary'
              className='matching-status__notice-btn'
              onClick={handleBrowsePools}
            >
              去看看别的活动
            </Button>
          </View>
        </Card>
      ) : null}

        {isFullPoolBannerVisible ? (
          <Card className='matching-status__full-pool-banner'>
            <View className='matching-status__full-pool-copy'>
              <View className='matching-status__full-pool-title-row'>
                <JoyJoinIcon emoji='✨' size={24} className='matching-status__full-pool-icon' />
                <Text className='matching-status__full-pool-title'>这一桌已经满员</Text>
              </View>
              <Text className='matching-status__full-pool-text'>
                悦仔做完最后确认就通知你
              </Text>
            </View>
            <Button
              size='sm'
              className='matching-status__full-pool-dismiss'
              onClick={handleDismissFullPoolBanner}
            >
              知道了
            </Button>
          </Card>
        ) : null}

      {matchStatus === 'pending' ? (
        <MatchingStatusPendingSection
          newMemberJoined={newMemberJoined}
          newMemberArchetype={newMemberArchetype}
          waitingCopy={waitingCopy}
          currentFill={currentFill}
          maxGroupSize={maxGroupSize}
          minGroupSize={minGroupSize}
          seatsNeeded={seatsNeeded}
          waitingSeats={waitingSeats}
          refreshCountdown={refreshCountdown}
          shouldReduceMotion={shouldReduceMotion}
        />
      ) : null}

      {/* Preference tuning is secondary to the live table state: it sits
          below the waiting card so the first viewport answers "how full is
          the table", not "how do I tune my preferences". */}
      {matchStatus === 'pending' && matchCompassEnabled ? (
        compassOpen ? (
          <View className='matching-status__compass-open'>
            <MatchCompassShell
              data={matchCompass}
              onUpdate={handleUpdateMatchCompass}
              shouldReduceMotion={shouldReduceMotion}
              isUpdating={isMatchCompassFetching}
              viewerArchetype={viewerArchetype}
            />
            <View
              className='matching-status__compass-collapse'
              role='button'
              aria-label='收起排桌偏好'
              onClick={() => setCompassOpen(false)}
            >
              <Text className='matching-status__compass-collapse-text'>收起</Text>
            </View>
          </View>
        ) : (
          <View
            className='matching-status__compass-banner'
            role='button'
            aria-label='调整排桌偏好'
            hoverClass='matching-status__compass-banner--pressed'
            onClick={() => setCompassOpen(true)}
          >
            <View className='matching-status__compass-banner-copy'>
              <Text className='matching-status__compass-banner-title'>排桌偏好</Text>
              <Text className='matching-status__compass-banner-text'>
                想更契合，还是想多些惊喜？
              </Text>
            </View>
            <Text className='matching-status__compass-banner-arrow'>›</Text>
          </View>
        )
      ) : null}

      <View className='matching-status__event-card'>
        <EventSummaryCard
          title={currentRegistration.poolTitle ?? '活动信息'}
          eventType={currentRegistration.poolEventType ?? undefined}
          dateTime={effectiveEventDateTime ?? currentRegistration.poolDateTime}
          city={currentRegistration.poolCity ?? undefined}
          district={currentRegistration.poolDistrict ?? undefined}
          venueName={effectiveGroupDetails?.group.venueName || currentRegistration.venueName || undefined}
          status={currentRegistration.matchStatus ?? undefined}
          footerHint={currentRegistration.matchScore != null ? `合拍度 ${currentRegistration.matchScore}分` : undefined}
          reduceMotion={shouldReduceMotion}
          animationDelay={shouldReduceMotion ? undefined : '120ms'}
        />
      </View>

      {liveRevealError ? (
        <Card className='matching-status__notice-card'>
          <Text className='matching-status__notice-text'>{liveRevealError}</Text>
          <View className='matching-status__notice-actions'>
            <Button
              variant='secondary'
              className='matching-status__notice-btn'
              onClick={handleRetryLiveReveal}
            >
              刷新
            </Button>
            <Button
              variant='secondary'
              className='matching-status__notice-dismiss-btn'
              onClick={handleDismissLiveReveal}
            >
              关闭
            </Button>
          </View>
        </Card>
      ) : null}

      {matchStatus === 'matched' && vacatedSeatCount > 0 ? (
        <Card className='matching-status__notice-card'>
          <Text className='matching-status__notice-text'>
            {`有位伙伴临时来不了，今晚这桌 ${groupDisplayCount} 人。`}
          </Text>
        </Card>
      ) : null}

      <MatchingStatusDetailSections
        showMatchedDetails={matchStatus === 'matched'}
        showChemistryCard={Boolean(
          matchStatus === 'matched' && (viewerSpotlight || groupAnalysis?.overallChemistry || leadIceBreaker || unifiedReveal),
        )}
        effectiveGroupDetails={effectiveGroupDetails}
        vacatedSeatCount={vacatedSeatCount}
        viewerPairSummaryByMemberId={viewerPairSummaryByMemberId}
        viewerSpotlight={viewerSpotlight}
        chemistryTokens={chemistryTokens}
        unifiedReveal={unifiedReveal}
        leadIceBreaker={leadIceBreaker}
        persistedThemeSummary={persistedThemeSummary}
        viewerArchetype={viewerArchetype}
        currentUserId={currentUserId}
        shouldReduceMotion={shouldReduceMotion}
        hasRevealed={hasRevealed}
        groupAnalysisDebugMeta={groupAnalysisDebugMeta}
        groupAnalysis={groupAnalysis}
        relatedEventId={currentRegistration.poolId ?? currentRegistration.id ?? undefined}
      />

      <View className='matching-status__actions'>
        {matchStatus === 'matched' ? (
          <Button className='matching-status__cta-btn' onClick={handleOpenMatchedJourney}>
            查看活动详情
          </Button>
        ) : null}

        {matchStatus === 'pending' ? (
          <Button
            variant='secondary'
            className='matching-status__secondary-btn'
            onClick={handleRefreshWaitingState}
          >
            刷新排桌进度
          </Button>
        ) : null}

        {matchStatus === 'pending' ? (
          <View className='matching-status__cancel-row'>
            <Image
              className='matching-status__cancel-mascot'
              mode='aspectFit'
              src={getXiaoyueExpressionAsset('optOutReassure')}
            />
            <Button
              variant='secondary'
              className='matching-status__cancel-btn'
              onClick={handleCancel}
              disabled={isCancelling}
              loading={isCancelling}
            >
              {isCancelling ? '取消中…' : '取消报名'}
            </Button>
          </View>
        ) : null}

        {matchStatus === 'matched' ? (
          <View className='matching-status__cancel-row matching-status__cancel-row--matched'>
            <Button
              variant='secondary'
              className='matching-status__cancel-btn'
              onClick={handleCancel}
              disabled={isCancelling}
              loading={isCancelling}
            >
              {isCancelling ? '取消中…' : '取消报名'}
            </Button>
          </View>
        ) : null}

        {matchStatus === 'completed' ? (
          <Button variant='primary' className='matching-status__back-btn' onClick={switchToEventsTab}>
            查看更多活动
          </Button>
        ) : null}
      </View>

      {historicalMatches.length > 0 ? (
        <MatchHistorySection
          matches={historicalMatches}
          shouldReduceMotion={shouldReduceMotion}
          viewerArchetype={viewerArchetype}
        />
      ) : null}

      <View className='matching-status__spacer' />

      {matchingLiveRevealEnabled && (
        <CustomWrapper>
          <MatchingStatusLiveOverlay
            liveStage={liveStage}
            stageTemperature={stageTemperature}
            isLoadingLiveGroupDetails={isLoadingLiveGroupDetails}
            effectiveGroupDetails={effectiveGroupDetails}
            viewerPairSummaryByMemberId={viewerPairSummaryByMemberId}
            viewerSpotlight={viewerSpotlight}
            unifiedReveal={unifiedReveal}
            matchedGroupNumber={matchedData?.groupNumber}
            shouldReduceMotion={shouldReduceMotion}
            hasRevealed={hasRevealed}
            puzzlePreludeEnabled={matchingPuzzlePreludeEnabled}
            persistedThemeSummary={persistedThemeSummary}
            resolvedGroupId={resolvedGroupId}
            currentUserId={currentUserId}
            liveRevealError={liveRevealError}
            relatedEventId={currentRegistration.poolId ?? currentRegistration.id ?? undefined}
            onStartSquadUnboxing={handleStartSquadUnboxing}
            onContinueFromMembers={handleContinueFromMembers}
            onFinishLiveJourney={finishLiveJourney}
            onRetryLiveReveal={handleRetryLiveReveal}
            onDismissLiveReveal={handleDismissLiveReveal}
          />
        </CustomWrapper>
      )}
      </View>
    </ScrollView>
  )
}
