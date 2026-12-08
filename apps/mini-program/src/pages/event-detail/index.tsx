import { View, Text, ScrollView, Button, Image } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  type BlindBoxEventDetail,
  type JoinedEventSummary,
  getEventFeedbackState,
  getJoinedEvents,
} from '@shared/api'
import { getArchetypeTokens } from '@shared/archetypeColorTokens'
import { resolveArchetype } from '@shared/personality/archetypeNames'
import { DEFAULT_MASCOT_DISPLAY_NAME } from '@shared/mascotConfig'
import { cdnAsset } from '../../lib/utils/cdnAssets'
import { apiRequest } from '../../lib/api/api'
import { eventsAnalytics } from '../../lib/analytics/eventsAnalytics'
import { trackFeedbackEvent } from '../../lib/analytics/feedbackAnalytics'
import { haptics } from '../../lib/utils/haptics'
import { TOAST_DEFAULT_MS } from '../../lib/utils/uiConstants'
import { useAuthGuard } from '../../hooks/useAuthGuard'
import { useJoyJoinNavigation } from '../../hooks/navigation/useJoyJoinNavigation'
import JoyJoinLoadingScreen from '../../components/loading/JoyJoinLoadingScreen'
import ArchetypeHead from '../../components/mascot/ArchetypeHead'
import MissingArchetypePlaceholder from '../../components/mascot/MissingArchetypePlaceholder'
import JoyJoinIcon from '../../components/ui/JoyJoinIcon'
import { getOracleCardCornerAsset } from '../../components/discover/oracleCardAssets'
import EventFlowStrip from '../../components/event-detail/EventFlowStrip'
import EventActivityGuide from '../../components/event-detail/EventActivityGuide'
import EventFaqAccordion from '../../components/event-detail/EventFaqAccordion'
import { loadEventDetail } from './eventDetailData'
import {
  formatEventFactDateTime,
  getEventDetailPhaseLabel,
  resolveEventDetailPhase,
} from '../../lib/utils/eventDisplay'
import { MINI_PROGRAM_ROUTES } from '../../lib/onboarding/onboardingRoutes'
import { isWithinPoolIcebreakerWindow } from '../../lib/utils/eventLiveWindow'
import './index.scss'

export default function EventDetailPage() {
  const router = useRouter()
  const eventId = router.params.id ?? ''
  const { isLoading: authLoading, user } = useAuthGuard()
  const { isExiting, navigateBack } = useJoyJoinNavigation()
  const pageClass = `event-detail ${isExiting ? 'event-detail--exiting' : ''}`

  const { data: event, isLoading, error } = useQuery<BlindBoxEventDetail>({
    queryKey: ['mini-program', 'event-detail', eventId],
    queryFn: () => loadEventDetail(apiRequest, eventId),
    enabled: !!eventId && !authLoading,
  })

  const isPoolEvent = event?.source === 'event_pool'

  // Phase resolution (2026-12-07). The page used to read `event.status` raw,
  // which for a pool is `event_pools.status`. Test pools are excluded from the
  // completion sweep (lib/poolCompletionSweep.ts), so their status stays
  // `active` forever — the hero then advertised 招募中 on a finished night and
  // every terminal branch below had a second, unreachable definition. The
  // resolver derives terminal-ness from the clock and reuses the icebreaker
  // window constants, so the status word and the CTA cannot disagree.
  const detailPhase = resolveEventDetailPhase({ status: event?.status, dateTime: event?.dateTime })
  const isActiveEvent = detailPhase === 'live'
  // Terminal vocabulary hoisted above the early returns (2026-12-07 P1) because
  // the joined-events query is now gated on it — the ended page needs the group
  // id (venue, table, score), and that query was previously switched OFF the
  // moment the night ended, which is exactly when those facts become the page's
  // reason to exist.
  const isCancelledEvent = detailPhase === 'cancelled'
  const isEndedEvent = detailPhase === 'ended'
  const isTerminalEvent = isCancelledEvent || isEndedEvent

  // P0e FAQ refund-entry gate (承诺-行为顺序锁, 2026-10-20): the `cancel_refund`
  // Q&A states the PRD §1.5 pre-reveal full-refund promise, so the item renders
  // only once the server behavior is actually live — same fail-closed read the
  // checkout's RefundGuaranteeLine consumes. Absent/undefined reads as false.
  const preRevealRefundEnabled = user?.features?.preRevealRefundEnabled === true

  // Pool 进入破冰 window (2026-10-16 fix): the status gate above is unreachable
  // for pools — the server writes active/matching/matched/completed (never
  // started/ongoing) and a group id only exists AFTER matching, so the CTA
  // could only ever show for a test pool parked on `active`. Pools use a
  // dateTime window instead (start − 1h … start + 3h); blind-box events keep the
  // status gate. Rationale + boundaries: lib/utils/eventLiveWindow.ts.
  const poolIcebreakerOpen = isPoolEvent
    ? isWithinPoolIcebreakerWindow({ status: event?.status, dateTime: event?.dateTime })
    : false
  const icebreakerLive = isPoolEvent ? poolIcebreakerOpen : isActiveEvent

  // Pool events must enter the icebreaker via the user's assigned group id
  // (eventPoolGroups.id), not the pool id. Resolve the group from joined events
  // so the "进入破冰" button can route to the working tier-selector flow.
  const { data: joinedEvents } = useQuery({
    queryKey: ['mini-program', 'joined-events'],
    queryFn: () => getJoinedEvents(apiRequest),
    // Terminal widening (2026-12-07 P1): the ended page reads the group id,
    // venue, table faces and chemistry score off this row, and the query used to
    // switch off at exactly the moment those facts became the page's purpose.
    enabled: isPoolEvent && (poolIcebreakerOpen || isTerminalEvent),
    staleTime: 60_000,
  })

  // Feedback lifecycle gate (2026-10-16 activation, PM plan §3): the server is
  // the single source of truth — feedback opens at dateTime+3h with eligibility
  // checked server-side, and all three event id families (pool / blind-box /
  // legacy) canonicalize inside the route. Fail-CLOSED: when the request fails
  // we hide the feedback entry rather than fake-open a gate the POST would
  // reject anyway.
  const { data: feedbackStateData } = useQuery({
    queryKey: ['mini-program', 'event-feedback-state', eventId],
    queryFn: () => getEventFeedbackState(apiRequest, eventId),
    enabled: !!eventId && !authLoading,
    staleTime: 60_000,
    retry: 1,
  })
  const feedbackState = feedbackStateData?.state

  // feedback_entry_shown (PM plan §7): once per page visit when the lifecycle
  // state resolves and the entry actually renders. ineligible/closed render
  // nothing, so they are deliberately not metered as an "entry shown".
  const feedbackEntryTrackedRef = useRef(false)
  useEffect(() => {
    if (!feedbackState || feedbackEntryTrackedRef.current) return
    if (feedbackState === 'ineligible' || feedbackState === 'closed') return
    feedbackEntryTrackedRef.current = true
    trackFeedbackEvent('feedback_entry_shown', { eventId, state: feedbackState, surface: 'event_detail' })
  }, [feedbackState, eventId])

  if (authLoading || isLoading) {
    return (
      <JoyJoinLoadingScreen
        title='加载中…'
        subtitle={`${DEFAULT_MASCOT_DISPLAY_NAME}正在读取`}
      />
    )
  }

  if (error || !event) {
    return (
      <View className={`${pageClass} event-detail--static`}>
        <View className='event-detail__error'>
          <Image
            className='event-detail__error-hero'
            src={cdnAsset('/assets/lovart/lovart-generic-error.webp')}
            mode='widthFix'
            lazyLoad
          />
          <Text className='event-detail__error-text'>加载失败</Text>
          <Button className='event-detail__retry-btn' onClick={() => navigateBack()}>
            返回
          </Button>
        </View>
      </View>
    )
  }

  // ─── 已结束 identity data (2026-12-07 P1) ──────────────────────────────────
  // Every post-event fact the ended page needs already rides on the joined-events
  // row: venue name + address, group id, chemistry score, table theme, and one
  // archetype id per seat. `event` is the pool summary and carries none of them,
  // which is why the old page could only answer 「深圳 · 南山区」 for a night that
  // had a named restaurant. Same query, same staleTime, no new request.
  const joinedEvent: JoinedEventSummary | undefined = joinedEvents?.find(
    (joined) => joined.id === eventId,
  )
  const matchedGroupId = isPoolEvent ? joinedEvent?.groupId ?? undefined : undefined

  // One slot per seat, in seat order. A seat whose occupant has no archetype on
  // file keeps its slot as `undefined` so the row can never disagree with the
  // headcount; `ArchetypeHead` receives a normalized machine id because a
  // Chinese display name (人脉蛛 …) falls back to a bare glyph otherwise.
  const tableFaces: (string | undefined)[] = Array.isArray(joinedEvent?.memberArchetypes)
    ? joinedEvent.memberArchetypes
        .slice(0, 6)
        .map((archetype) =>
          typeof archetype === 'string' && archetype.trim() ? resolveArchetype(archetype)?.id : undefined,
        )
    : []
  const tableScoreLabel =
    typeof joinedEvent?.matchScore === 'number' && joinedEvent.matchScore > 0
      ? `合拍度 ${joinedEvent.matchScore}`
      : undefined
  const themePill =
    typeof joinedEvent?.theme === 'string' && joinedEvent.theme.trim()
      ? joinedEvent.theme.trim()
      : undefined
  const themeRationale =
    typeof joinedEvent?.themeSubtitle === 'string' && joinedEvent.themeSubtitle.trim()
      ? joinedEvent.themeSubtitle.trim()
      : undefined
  const venueName =
    typeof joinedEvent?.venueName === 'string' && joinedEvent.venueName.trim()
      ? joinedEvent.venueName.trim()
      : undefined
  const venueAddress =
    typeof joinedEvent?.venueAddress === 'string' && joinedEvent.venueAddress.trim()
      ? joinedEvent.venueAddress.trim()
      : undefined
  const eventPlaceText = [venueName ?? event.location, venueAddress].filter(Boolean).join('\n')
  // A district label is not an address: only a street address earns the copy
  // affordance. Without one the row stays plain text (no role, no hover, no lie).
  const canCopyPlace = Boolean(venueAddress)
  const terminalHeadcount =
    isTerminalEvent && typeof joinedEvent?.groupSize === 'number' && joinedEvent.groupSize > 0
      ? joinedEvent.groupSize
      : undefined
  // The card's own type vignette, reused so the tap lands on a recognisably
  // identical surface. Zero new assets: the CDN manifest already ships one
  // illustration per event family.
  const heroVignette = isTerminalEvent ? getOracleCardCornerAsset(event.type) : undefined
  const tableLinkTarget = matchedGroupId
    ? `${MINI_PROGRAM_ROUTES.poolGroupDetail}?groupId=${encodeURIComponent(matchedGroupId)}`
    : undefined

  // Pool events route to the proven tier-selector flow with the group id;
  // blind-box events keep the direct session link (server Path2).
  const icebreakerTarget = !icebreakerLive
    ? undefined
    : isPoolEvent
      ? matchedGroupId
        ? `/pages/icebreaker-session/tier-selector/index?sessionId=${encodeURIComponent(matchedGroupId)}`
        : undefined
      : `/pages/icebreaker-session/index?eventId=${encodeURIComponent(event.id)}`

  // ─── Action-bar state matrix (2026-10-16 redesign, design doc §4) ─────────
  // At most ONE solid-primary CTA on screen at any time: 进入破冰 owns the live
  // window, 去评价 owns the post-event window. The two windows can overlap (a
  // blind-box event still 'ongoing' past the +3h gate) — the render below then
  // demotes 去评价 to the `--secondary` outline instead of a second solid fill.
  // PM D3: recruiting (active) / matching (排桌中) phases hide the feedback
  // entry entirely — a weeks-long locked button reads as broken UI. The locked
  // teaching state appears only once the table is formed (已成局) through the
  // live window. Cancelled/closed events never render the bar (the server also
  // answers ineligible for them; this guard is defense-in-depth).
  const isPreMatchPool = isPoolEvent && (detailPhase === 'recruiting' || detailPhase === 'matching')
  const showLockedFeedback = feedbackState === 'locked' && !isPreMatchPool && !isCancelledEvent
  const showOpenFeedback = feedbackState === 'open' && !isCancelledEvent
  // Terminal states end with a quiet way onward instead of a dead disabled pill
  // (2026-12-07 decision: 「已评价态允许没有实心按钮」/ no solid CTA once the
  // night is over). 去评价 keeps ownership while its window is open; every other
  // terminal branch — already reviewed, window closed, ineligible, cancelled —
  // offers 查看下一场. `submitted` stays acknowledged as an inline hint so the
  // user is not left wondering whether their feedback was received.
  const showNextEventCta = isTerminalEvent && !showOpenFeedback && !icebreakerTarget
  const showActionBar =
    Boolean(icebreakerTarget) ||
    showLockedFeedback ||
    showOpenFeedback ||
    showNextEventCta

  const handleIcebreakerTap = () => {
    if (!icebreakerTarget) return
    haptics('medium')
    Taro.navigateTo({ url: icebreakerTarget })
  }

  // Locked-but-tappable (PM reconciliation 2026-10-16): native `disabled` would
  // swallow the tap in WeChat, killing both the teaching toast and the
  // feedback_locked_tap signal. The grey style + aria-disabled carry the
  // "not yet" semantics; the tap teaches. No haptics on the locked state.
  const handleFeedbackTap = () => {
    if (feedbackState === 'locked') {
      trackFeedbackEvent('feedback_locked_tap', { eventId })
      Taro.showToast({ title: '结束后才能评价', icon: 'none', duration: TOAST_DEFAULT_MS })
      return
    }
    if (feedbackState !== 'open') return
    haptics('medium')
    Taro.navigateTo({
      url: `/pages/event-feedback/index?id=${encodeURIComponent(event.id)}&from=event_detail`,
    })
  }

  // Discover is a tab, so this must be switchTab — navigateTo silently fails on
  // tab targets and would strand the user on a page whose only affordance is dead.
  const handleNextEventTap = () => {
    haptics('light')
    eventsAnalytics.track('next_event_tap', { location: 'event-detail', eventId })
    Taro.switchTab({ url: MINI_PROGRAM_ROUTES.discover })
  }

  // The table is the ended page's only outward link: the night is over, but the
  // people are the part that survives it. A pool group page is member-gated, so
  // this link can only exist for a reader who sat at that table.
  const handleTableTap = () => {
    if (!tableLinkTarget) return
    haptics('light')
    Taro.navigateTo({ url: tableLinkTarget })
  }

  const handleCopyAddress = () => {
    if (!eventPlaceText) return
    haptics('light')
    Taro.setClipboardData({
      data: eventPlaceText,
      success: () => {
        Taro.showToast({ title: '地址已复制', icon: 'none', duration: TOAST_DEFAULT_MS })
      },
      fail: () => {
        Taro.showToast({ title: '复制失败', icon: 'none', duration: TOAST_DEFAULT_MS })
      },
    })
  }

  const handleFeedbackResultTap = () => {
    haptics('light')
    Taro.navigateTo({
      url: `/pages/event-feedback/index?id=${encodeURIComponent(event.id)}&from=event_detail`,
    })
  }

  return (
    <View className={pageClass}>
      {/* ScrollView exception: variable-length event-detail content (see
          viewport-zero-scroll skill). The action bar is a flex sibling of the
          ScrollView (pool-registration footer pattern), so scrolled content
          can never slide beneath it. */}
      <ScrollView className='event-detail__scroll' scrollY enhanced showScrollbar={false}>
        {/* Terminal rhythm scope (2026-12-07 polish): the ended page runs one
            40rpx gap between all four layers, and a 16rpx step around the footer
            hairlines. Both are scoped to this modifier so the pre-event stack
            keeps its own 24rpx card-to-card rhythm. */}
        <View
          className={`event-detail__scroll-inner${
            isTerminalEvent ? ' event-detail__scroll-inner--terminal' : ''
          }`}
        >
      {/* ─── L1 这场局 ─────────────────────────────────────────────────────
          Terminal identity (2026-12-07 P1): the ended hero adopts the card's own
          anatomy — warm surface, the event family's type vignette, a right-hand
          date stamp, and the theme the table was formed around. That is what
          closes the 割裂感: tapping the card now lands on the same object, one
          beat later. Non-terminal keeps the plain hero, because a recruiting
          pool has no night to date and no table to name. */}
      <View className='event-detail__hero event-detail__hero--animated'>
        {heroVignette ? (
          <Image
            className='event-detail__hero-vignette'
            src={heroVignette}
            mode='aspectFill'
            aria-hidden='true'
            lazyLoad
          />
        ) : null}
        <View className='event-detail__hero-content'>
          {isTerminalEvent && event.dateTime ? (
            <Text className='event-detail__hero-kicker'>{formatEventFactDateTime(event.dateTime)}</Text>
          ) : null}
          <Text className='event-detail__title'>{event.title ?? '悦聚活动'}</Text>
          {isTerminalEvent && themePill ? (
            /* Two rungs, not three. The `主题` label earned its place on the card
               by separating the theme from its neighbours inside a 288rpx object;
               the hero has exactly one theme, so naming it was a rung that said
               nothing. The reason now follows on the same baseline at 24rpx, and
               the gap is the separator — no dash, no ruled block, no extra 40rpx
               of hero. Same words as the card, one beat more resolved. */
            <View className='event-detail__theme'>
              <Text className='event-detail__theme-value'>{themePill}</Text>
              {themeRationale ? (
                <Text className='event-detail__theme-rationale'>{themeRationale}</Text>
              ) : null}
            </View>
          ) : null}
          {/* Wave 1 (2026-12-03 copy-layer decision): identity absorbs the
              type badge, headcount and status. Four fact rows below became a
              two-row facts card; this meta line is the only place they render.
              Phase fix (2026-12-07): the word now comes from the derived phase,
              not the raw pool status — a finished night must never read 招募中. */}
          <View className='event-detail__hero-meta'>
            {event.type ? <Text className='event-detail__type-badge'>{event.type}</Text> : null}
            {isTerminalEvent ? (
              terminalHeadcount ? (
                <Text className='event-detail__type-badge'>{terminalHeadcount} 人</Text>
              ) : null
            ) : event.attendeeCount ? (
              <Text className='event-detail__type-badge'>{event.attendeeCount} 人</Text>
            ) : null}
            {getEventDetailPhaseLabel(detailPhase) ? (
              <Text className='event-detail__type-badge'>{getEventDetailPhaseLabel(detailPhase)}</Text>
            ) : null}
          </View>
          {isTerminalEvent && eventPlaceText ? (
            /* The venue is a fact about that night, not a service detail. It
               closes the hero on the same left edge as the title instead of
               floating in the opposite corner, and the whole row is the copy
               target so the address never has to be read character by
               character. */
            <View
              className={`event-detail__hero-place${canCopyPlace ? '' : ' event-detail__hero-place--static'}`}
              hoverClass={canCopyPlace ? 'event-detail__hero-place--pressed' : 'none'}
              hoverStayTime={100}
              onClick={canCopyPlace ? handleCopyAddress : undefined}
              role={canCopyPlace ? 'button' : undefined}
              aria-label={canCopyPlace ? '复制地址' : undefined}
            >
              <JoyJoinIcon emoji='📍' size={24} className='event-detail__hero-place-icon' />
              <View className='event-detail__hero-place-copy'>
                {venueName || event.location ? (
                  <Text className='event-detail__hero-venue'>{venueName ?? event.location}</Text>
                ) : null}
                {venueAddress ? (
                  <Text className='event-detail__hero-address'>{venueAddress}</Text>
                ) : null}
              </View>
              {canCopyPlace ? <Text className='event-detail__hero-copy'>复制地址</Text> : null}
            </View>
          ) : null}
        </View>
      </View>

      {/* Facts card (时间 / 地点) is a pre-event object. On a finished night the
          date becomes the hero kicker and the place closes the hero footer, so
          repeating both here would be the third copy of the same two facts on
          one screen. */}
      {!isTerminalEvent ? (
        <View className='event-detail__card'>
          <View className='event-detail__info-row'>
            <Text className='event-detail__info-label'>时间</Text>
            <View className='event-detail__info-value-group'>
              <Text className='event-detail__info-value'>{formatEventFactDateTime(event.dateTime)}</Text>
              <Text className='event-detail__info-note'>提前 15 分钟到</Text>
            </View>
          </View>
          <View className='event-detail__info-row'>
            <Text className='event-detail__info-label'>地点</Text>
            <View className='event-detail__info-value-group'>
              <Text className='event-detail__info-value'>{event.location || '地点待定'}</Text>
            </View>
          </View>
        </View>
      ) : null}

      {/* ─── L2 这桌人 ─────────────────────────────────────────────────────
          Flat on the page surface, deliberately NOT a card: this is the one
          layer that is not a record but a group of people, and wrapping them in
          a raised panel made them read as another property of the event. The
          face row is the card's own anatomy at a larger size, in seat order,
          with the chemistry score beside the label rather than after the count
          so no fact is stated twice. */}
      {isEndedEvent && (tableFaces.length > 0 || Boolean(tableLinkTarget)) ? (
        <View className='event-detail__table'>
          <View className='event-detail__table-head'>
            <Text className='event-detail__table-label'>这桌人</Text>
            {tableScoreLabel ? (
              <Text className='event-detail__table-score'>{tableScoreLabel}</Text>
            ) : null}
          </View>
          <View className='event-detail__table-faces' aria-hidden='true'>
            {tableFaces.map((archetype, faceIndex) => {
              if (!archetype) {
                return (
                  <MissingArchetypePlaceholder
                    key={`event-detail-face-${faceIndex}`}
                    size={64}
                    className='event-detail__table-face-unknown'
                  />
                )
              }
              const token = getArchetypeTokens(archetype)
              return (
                <View
                  key={`event-detail-face-${faceIndex}`}
                  className='event-detail__table-face'
                  style={{ borderColor: token.primary }}
                >
                  <ArchetypeHead
                    archetype={archetype}
                    size={64}
                    variant='head'
                    fallback='initial'
                    fallbackText={archetype.charAt(0).toUpperCase()}
                  />
                </View>
              )
            })}
          </View>
          {tableLinkTarget ? (
            // View, not Text: WXSS press feedback needs hover-class, which the
            // WeChat text component does not support — so the page's only
            // outward link had a haptic but no visual press on device. The row
            // is the doorway, not a caption: full-width tonal fill, 88rpx tall.
            <View
              className='event-detail__table-door'
              hoverClass='event-detail__table-door--pressed'
              hoverStayTime={100}
              onClick={handleTableTap}
              role='button'
              aria-label='查看完整桌友'
            >
              <Text className='event-detail__table-door-label'>查看这桌人</Text>
              <Text className='event-detail__table-door-arrow' aria-hidden='true'>›</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Closed feedback is a state, not a payload: a full white card holding
          four characters read as a component that failed to load. It becomes a
          chrome-less line under the table, and the ended page resolves to three
          layers — hero / people + status / support. */}
      {isEndedEvent && feedbackState === 'closed' ? (
        <Text className='event-detail__feedback-closed'>评价已截止</Text>
      ) : null}

      {/* ─── L3 评价价值 ───────────────────────────────────────────────────
          The feedback flow is the only action on a finished night that gives
          the reader something back, so the block states the exchange instead of
          only naming the button. Open is the whole surface (tap anywhere); the
          bottom bar owns the single solid CTA. Submitted routes into the
          existing revealed state, where mutual matches live. */}
      {(feedbackState === 'open' || feedbackState === 'submitted') && isEndedEvent ? (
        <View
          className={`event-detail__card event-detail__feedback${
            feedbackState === 'open' ? ' event-detail__feedback--open' : ''
          }`}
          onClick={feedbackState === 'open' ? handleFeedbackTap : undefined}
          role={feedbackState === 'open' ? 'button' : undefined}
          hoverClass={feedbackState === 'open' ? 'event-detail__feedback--pressed' : 'none'}
          hoverStayTime={100}
        >
          <Text className='event-detail__feedback-title'>
            {feedbackState === 'open' ? '评价这桌' : '评价已提交'}
          </Text>
          {feedbackState === 'open' ? (
            <Text className='event-detail__feedback-body'>选出想再见的人，双方都选就能继续联系</Text>
          ) : null}
          {feedbackState === 'submitted' ? (
            <View
              className='event-detail__feedback-result'
              role='button'
              hoverClass='event-detail__feedback-result--pressed'
              hoverStayTime={100}
              onClick={handleFeedbackResultTap}
            >
              <Text>查看互选结果 ›</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* P0c/P0e trust layer, merged 2026-12-02 (M3): 怎么玩 is one card —
          journey, on-site guide, then FAQ. Three sections answered the same
          question ("then what?") in three cards. Pool events only: these are
          pool mechanics, and a trust surface must never show steps that don't
          exist for the event being read (fail-closed = hide).

          Terminal gate (2026-12-07): this whole card is pre-purchase teaching —
          the booking journey, what the on-site icebreaker feels like, and eight
          FAQ items (地点为什么排桌后才揭晓 / 订了能取消吗，退款怎么算 / 谁会和我
          同桌 / 订座后会发生什么). On a finished night they are not redundant,
          they are FALSE: the venue is known, the table sat, nobody can cancel.
          ~1,000rpx of the page answered a question the reader could no longer
          ask. Deleted rather than dimmed — a spent instruction has no job. */}
      {isPoolEvent && !isTerminalEvent ? (
        <View className='event-detail__card event-detail__flow-card'>
          <EventFlowStrip terminal={isTerminalEvent} />
          <EventActivityGuide />
          <View className='event-detail__flow-divider' aria-hidden='true' />
          <EventFaqAccordion preRevealRefundEnabled={preRevealRefundEnabled} />
        </View>
      ) : null}

      {/* Wave 1 (2026-12-03 copy-layer decision): block 4 is 介绍 + 客服页脚.
          The 「活动介绍」 title restated the body, and the support card repeated
          a whole pitch; the description now opens the card and the single scope
          line closes it. Both stay outside any disclosure (trust layer). The
          card renders even when a description is absent — support must stay
          reachable. */}
      <View className='event-detail__card'>
        {/* ─── L4 service footnote ──────────────────────────────────────────
            The named venue moved up into the hero's stamp (2026-12-07 final
            polish), where it dates the night instead of sitting beside a help
            button. The pool description went with it: it is brochure copy written
            to sell a seat, and on a night that already happened it competes with
            the table's own story. What remains is the one thing this card still
            owes a finished reader — a way to ask a human. So on terminal it is a
            single-row footnote, not a brochure plus a help button sharing a frame. */}
        {!isTerminalEvent && event.description ? (
          <>
            <Text className='event-detail__description'>{event.description}</Text>
            <View className='event-detail__flow-divider' aria-hidden='true' />
          </>
        ) : null}
        {isCancelledEvent ? (
          <Text className='event-detail__refund-note'>报名费原路退回</Text>
        ) : null}
        <View className='event-detail__support-row'>
          <Text className='event-detail__support-subtitle'>有问题找客服</Text>
          {/* Native WeChat customer-service session (open-type="contact") —
              no QR asset to maintain, user never leaves the mini program.
              sessionFrom carries the surface + event for agent context. */}
          <Button
            className='event-detail__support-btn'
            openType='contact'
            sessionFrom={`event-detail:${eventId}`}
            showMessageCard
            sendMessageTitle={event.title ?? '悦聚活动'}
            sendMessagePath={`/pages/event-detail/index?id=${eventId}`}
            onClick={() => eventsAnalytics.track('support_contact_tap', { location: 'event-detail', eventId })}
          >
            联系客服
          </Button>
        </View>
      </View>

        </View>
      </ScrollView>

      {showActionBar ? (
        <View className='event-detail__action-bar'>
          <View className='event-detail__action-stack'>
            {icebreakerTarget ? (
              <Button
                className='event-detail__cta event-detail__cta--live'
                aria-label='进入破冰'
                onClick={handleIcebreakerTap}
              >
                <Text>进入破冰</Text>
                <View className='event-detail__cta-live-dot' aria-hidden='true' />
              </Button>
            ) : null}
            {showOpenFeedback ? (
              <Button
                className={`event-detail__cta${
                  icebreakerTarget ? ' event-detail__cta--secondary' : ''
                }`}
                aria-label='去评价'
                onClick={handleFeedbackTap}
              >
                去评价
              </Button>
            ) : null}
            {/*
              查看下一场 is the terminal page's ONLY affordance, so it carries no
              `aria-label`: the visible label already supplies the accessible name,
              and duplicating it was 6 characters of pure redundancy. The reviewed
              acknowledgment deliberately does NOT live here — the review a reader
              left is a fact about the night, so it belongs inside the 你留下的
              layer (P1), not as a hint under a navigation button. One fact, one
              home. Removing both kept this page inside the copy freeze (net ≤ 0).
            */}
            {showNextEventCta ? (
              <Button
                className='event-detail__cta event-detail__cta--secondary'
                onClick={handleNextEventTap}
              >
                <Text>查看下一场</Text>
              </Button>
            ) : null}
            {showLockedFeedback ? (
              <>
                <Button
                  className='event-detail__cta event-detail__cta--locked'
                  aria-label='去评价，结束后开放'
                  aria-disabled='true'
                  onClick={handleFeedbackTap}
                >
                  去评价
                </Button>
                <Text className='event-detail__action-hint'>结束后可评价</Text>
              </>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  )
}
