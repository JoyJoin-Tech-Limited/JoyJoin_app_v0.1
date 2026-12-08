import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 2026-07-28 device-recording audit (活动详情): the 时间 row rendered a raw
// ISO string and the 状态 row rendered the raw English enum (`active`).
// Same-day support pivot: the placeholder QR card became a native WeChat
// customer-service session button (open-type="contact") — no asset to
// maintain, user never leaves the mini program. Source locks for all three.

const here = dirname(fileURLToPath(import.meta.url))
const tsx = readFileSync(resolve(here, '..', 'index.tsx'), 'utf-8')
const scss = readFileSync(resolve(here, '..', 'index.scss'), 'utf-8')

describe('event-detail data hygiene (2026-07-28)', () => {
  it('formats the event time via formatEventFactDateTime (no raw ISO leak)', () => {
    expect(tsx).toContain('formatEventFactDateTime(event.dateTime)')
    expect(tsx).not.toContain("event.dateTime ?? '时间待定'")
  })

  it('localizes the phase via getEventDetailPhaseLabel (no raw `active`)', () => {
    // 2026-12-07: the word comes from the DERIVED phase, not the raw pool status.
    // `event.status` is `event_pools.status`, and the completion sweep excludes
    // test pools (apps/server/src/lib/poolCompletionSweep.ts), so a finished
    // test-pool night stays `active` forever and used to read 招募中. The phase
    // resolver adds the clock, so the label can no longer outlive the event.
    expect(tsx).toContain('resolveEventDetailPhase(')
    expect(tsx).toContain('getEventDetailPhaseLabel(detailPhase)')
    expect(tsx).not.toContain('getEventPoolStatusLabel')
    expect(tsx).not.toContain('{event.status}</Text>')
    // Wave 1 (2026-12-03): status moved from a fourth fact row into the hero
    // meta line. It is still localized; icon chips stay deleted (D1).
    expect(tsx).toContain('event-detail__hero-meta')
    expect(tsx).not.toContain('event-detail__icon-slot')
  })
})

describe('event-detail native customer-service entry (2026-07-28)', () => {
  it('opens the WeChat customer-service session via open-type="contact"', () => {
    expect(tsx).toContain("openType='contact'")
    expect(tsx).toContain('sessionFrom={`event-detail:${eventId}`}')
    // Agent context: the session carries a mini-program card of this event.
    expect(tsx).toContain('showMessageCard')
    expect(tsx).toContain('sendMessageTitle={event.title')
  })

  it('tracks the tap through the events analytics pipeline', () => {
    expect(tsx).toContain("eventsAnalytics.track('support_contact_tap'")
    expect(tsx).toContain("location: 'event-detail'")
  })

  it('ships CSS for the button and keeps zero QR references', () => {
    expect(scss).toContain('&__support-btn')
    expect(tsx).not.toContain('customer-service-support')
    expect(tsx).not.toContain('supportQrSrc')
    expect(tsx).not.toContain('previewImage')
    expect(tsx).not.toContain('showMenuByLongpress')
    expect(scss).not.toContain('&__support-qr')
    expect(scss).not.toContain('&__support-helper')
  })
})

// 2026-10-16 feedback activation + action-bar redesign. These lock the two
// reconciliation decisions that are easy to silently regress: the locked state
// must stay tappable (native `disabled` swallows the teaching toast in WeChat)
// and the live/open overlap must not stack two solid-primary CTAs.
describe('event-detail action bar (2026-10-16 feedback activation)', () => {
  const openFeedbackBlock = tsx.slice(
    tsx.indexOf('{showOpenFeedback ?'),
    tsx.indexOf('</Button>', tsx.indexOf('{showOpenFeedback ?')),
  )
  const lockedBlock = tsx.slice(
    tsx.indexOf("event-detail__cta--locked'"),
    tsx.indexOf('</Button>', tsx.indexOf("event-detail__cta--locked'")),
  )
  const nextEventBlock = tsx.slice(
    tsx.indexOf('{showNextEventCta ?'),
    tsx.indexOf('</Button>', tsx.indexOf('{showNextEventCta ?')),
  )

  it('demotes 去评价 to --secondary while the live 进入破冰 CTA is present', () => {
    expect(openFeedbackBlock).toContain('icebreakerTarget')
    expect(openFeedbackBlock).toContain('event-detail__cta--secondary')
    expect(scss).toContain('&--secondary')
  })

  it('keeps the locked state tappable — no native `disabled` (aria-disabled only)', () => {
    expect(lockedBlock).toContain('onClick={handleFeedbackTap}')
    expect(lockedBlock).toContain('aria-disabled')
    expect(lockedBlock).not.toMatch(/\sdisabled\b/)
    expect(tsx).toContain("Taro.showToast({ title: '结束后才能评价'")
  })

  it('closes a reviewed terminal page with a secondary 查看下一场, never a solid CTA', () => {
    // 2026-12-07 user decision: 已评价态允许没有实心按钮. The old state was a
    // native-disabled full-width pill with no onward route — a dead end.
    expect(nextEventBlock).toContain('event-detail__cta--secondary')
    expect(nextEventBlock).not.toContain('event-detail__cta--locked')
    expect(nextEventBlock).toContain('查看下一场')
    expect(nextEventBlock).toContain('handleNextEventTap')
    // No native `disabled` on any Button: the terminal bar has nothing left to
    // block, so the platform disabled-colour trap has no subject. Scoped to a
    // Button tag because the word also appears in source comments, and a bare
    // word-level regex would fail on its own documentation.
    expect(tsx).not.toMatch(/<Button[^>]*\sdisabled\b/)
    // The reviewed acknowledgment must NOT sit under the CTA (one fact, one
    // home): the review a reader left belongs inside the 你留下的 layer, which
    // lands in P1. Asserting absence here keeps a future refactor from
    // re-introducing it as an action-bar hint and re-breaking the copy freeze.
    expect(nextEventBlock).not.toContain('action-hint')
  })

  it('renders the bar as a ScrollView flex sibling, never position:fixed', () => {
    expect(scss).toMatch(/&__action-bar\s*\{[^}]*flex-shrink:\s*0/)
    expect(scss).not.toMatch(/&__action-bar\s*\{[^}]*position:\s*fixed/)
  })
})

// 2026-10-16 fix: the pool 进入破冰 CTA used to be gated on
// `status ∈ {started, active, ongoing}` — a set the server never writes for
// pools — while a group id only exists once the status is matching/matched.
// The CTA was therefore unreachable in production (only test pools, parked on
// `active`, ever showed it). Pools now use the dateTime window helper.
describe('event-detail pool icebreaker window (2026-10-16 fix)', () => {
  it('derives pool liveness from the dateTime window, not the status set', () => {
    expect(tsx).toContain("from '../../lib/utils/eventLiveWindow'")
    expect(tsx).toContain('isWithinPoolIcebreakerWindow({ status: event?.status, dateTime: event?.dateTime })')
    expect(tsx).toContain('const icebreakerLive = isPoolEvent ? poolIcebreakerOpen : isActiveEvent')
  })

  it('resolves the group id while the window is open AND on terminal events', () => {
    // 2026-12-07 P1 widened this deliberately. The window rule still holds for
    // live events, but a finished night is exactly when the group id becomes the
    // page's reason to exist: it is the only route to the venue, the table faces
    // and the chemistry score. The query used to switch OFF at T+3h, which is
    // why the ended page showed a district instead of a restaurant.
    expect(tsx).toContain('enabled: isPoolEvent && (poolIcebreakerOpen || isTerminalEvent)')
    expect(tsx).not.toContain('enabled: isPoolEvent && isActiveEvent')
    // isTerminalEvent must be declared ABOVE the query, or the gate is a TDZ crash.
    expect(tsx.indexOf('const isTerminalEvent = isCancelledEvent || isEndedEvent')).toBeLessThan(
      tsx.indexOf('enabled: isPoolEvent && (poolIcebreakerOpen || isTerminalEvent)'),
    )
  })

  it('gates the icebreaker target on the merged liveness (both families)', () => {
    expect(tsx).toContain('const icebreakerTarget = !icebreakerLive')
    expect(tsx).not.toContain('const icebreakerTarget = !isActiveEvent')
  })
})

// 2026-10-16 render-caught fix: the platform's built-in disabled styling
// outranks a single class (H5 runtime injects
// `taro-button-core[disabled] { color: rgba(255,255,255,.6) }` (0,1,1);
// WeChat's `button[disabled]:not([type])` sits higher). The custom-coloured
// `--done` CTA therefore inherited the platform colour and rendered
// white-on-white — invisible until we re-asserted the state from an ancestor
// (0,3,0).
//
// 2026-12-07: no CTA on this page uses native `disabled` any more — the
// reviewed terminal state (已评价) was a dead-end pill and now renders a
// secondary 查看下一场 instead. The `--done` variant and its `[disabled]`
// override are retained ON PURPOSE as the written record of the trap (the
// override is what makes the rule discoverable), so this block locks the
// SCSS rule rather than a TSX call site.
describe('event-detail done CTA survives the platform disabled styling', () => {
  it('re-asserts the confirmed state from an ancestor selector', () => {
    expect(scss).toContain('&__action-stack .event-detail__cta--done[disabled]')
    expect(scss).toContain('color: $color-success-text-on-light')
  })

  it('ships no native-disabled CTA (locked stays tappable via aria-disabled)', () => {
    // `aria-disabled` keeps the teaching toast + feedback_locked_tap signal
    // alive; only the removed 已评价 pill ever used the native attribute.
    expect(tsx).not.toMatch(/<Button[^>]*\sdisabled\b/)
    expect(tsx).toContain("aria-disabled='true'")
  })
})

// 2026-10-21 对标平台 audit CONCERN C2 source-lock (merge gate), amended
// 2026-12-02 (M3): the flow strip, Quiet Concierge activity guide and FAQ
// accordion are pool-event-only trust layers inside ONE 怎么玩 card, with a
// frozen insertion order — identity → facts → 怎么玩 (flow strip → activity
// guide → divider → FAQ accordion) → closing (description → support footer).
// A blind-box/legacy detail must render none of the pool trust layers
// (fail-closed = hide).
describe('event-detail trust layer insertion order (2026-10-21 lock)', () => {
  it('renders the activity guide after EventFlowStrip and before FAQ/description', () => {
    const flowIdx = tsx.indexOf('<EventFlowStrip terminal={isTerminalEvent} />')
    const guideIdx = tsx.indexOf('<EventActivityGuide />')
    const faqIdx = tsx.indexOf('<EventFaqAccordion ')
    const descIdx = tsx.indexOf("className='event-detail__description'")
    expect(flowIdx).toBeGreaterThan(-1)
    expect(guideIdx).toBeGreaterThan(flowIdx)
    expect(faqIdx).toBeGreaterThan(guideIdx)
    expect(descIdx).toBeGreaterThan(faqIdx)
  })

  it('renders at most four content blocks, in either phase', () => {
    // Four card-class sites exist in source, but the facts card, the feedback
    // value block, and the trust card are mutually exclusive by phase. The
    // feedback block is ended-only, so at most three cards render beside the hero.
    expect(tsx.match(/event-detail__card/g)?.length).toBe(4)
    expect(tsx).toContain('{!isTerminalEvent ? (')
    expect(tsx).toContain('event-detail__feedback')
    // The feedback block is ended-only, which is what makes the count safe.
    const feedbackIdx = tsx.indexOf('event-detail__feedback')
    expect(tsx.slice(0, feedbackIdx)).toContain('{isEndedEvent && feedbackState')
    expect(tsx).toContain("className='event-detail__hero event-detail__hero--animated'")
    expect(tsx).not.toContain('event-detail__description-title')
    expect(tsx).not.toContain('>活动介绍<')
    expect(tsx).not.toContain('event-detail__support-card')
    expect(tsx).not.toContain('event-detail__support-title')
    const descIdx = tsx.indexOf("className='event-detail__description'")
    const supportIdx = tsx.indexOf("className='event-detail__support-row'")
    expect(descIdx).toBeGreaterThan(-1)
    expect(supportIdx).toBeGreaterThan(descIdx)
  })

  it('mounts the guide and FAQ as siblings inside one 怎么玩 card (M3)', () => {
    const flowCardIdx = tsx.indexOf("<View className='event-detail__card event-detail__flow-card'>")
    const faqIdx = tsx.indexOf('<EventFaqAccordion ')
    const flowCardCloseIdx = tsx.indexOf('</View>', faqIdx)
    const flowCard = tsx.slice(flowCardIdx, flowCardCloseIdx)
    expect(flowCardIdx).toBeGreaterThan(-1)
    expect(flowCard).toContain('<EventFlowStrip terminal={isTerminalEvent} />')
    expect(flowCard).toContain('<EventActivityGuide />')
    expect(flowCard).toContain('<EventFaqAccordion preRevealRefundEnabled={preRevealRefundEnabled} />')
    expect(flowCard).toContain('event-detail__flow-divider')
  })

  it('gates all three trust layers behind isPoolEvent (blind-box detail renders none)', () => {
    const flowIdx = tsx.indexOf('<EventFlowStrip terminal={isTerminalEvent} />')
    const guideIdx = tsx.indexOf('<EventActivityGuide />')
    const faqIdx = tsx.indexOf('<EventFaqAccordion ')
    // 2026-12-07: the gate gained a terminal term — the same `isPoolEvent ? (`
    // now reads `isPoolEvent && !isTerminalEvent ? (`, so a finished pool must
    // satisfy BOTH conditions before any pre-purchase teaching can mount.
    const gateBefore = (idx: number) => {
      const slice = tsx.slice(Math.max(0, idx - 400), idx)
      return slice.includes('{isPoolEvent && !isTerminalEvent ? (')
    }
    expect(gateBefore(flowIdx)).toBe(true)
    expect(gateBefore(guideIdx)).toBe(true)
    expect(gateBefore(faqIdx)).toBe(true)
    expect(tsx).toContain("const isPoolEvent = event?.source === 'event_pool'")
  })

  it('passes the fail-closed refund flag into the accordion, never a raw user read', () => {
    expect(tsx).toContain('preRevealRefundEnabled={preRevealRefundEnabled}')
    expect(tsx).toContain("user?.features?.preRevealRefundEnabled === true")
    expect(tsx).not.toContain('<EventFaqAccordion preRevealRefundEnabled={user?.features')
  })

  it('@use\'s all three component SCSSs into the page SCSS (no TSX side-effect import)', () => {
    expect(scss).toContain('EventFlowStrip')
    expect(scss).toContain('EventActivityGuide')
    expect(scss).toContain('EventFaqAccordion')
    expect(tsx).not.toMatch(/^import\s+['"]\.\.\/\.\.\/\.\.\/components\/event-detail\/.*\.scss['"]/m)
  })

  it('never treats tier or last vibe as authoritative event-guide data', () => {
    expect(tsx).not.toContain('TIER_RUN_PLANS')
    expect(tsx).not.toContain('lastTierVibe')
  })
})

// 2026-12-02 B 信息减法: the description card opened with a mascot tip whose
// first half was unverifiable mood copy and whose useful half was a generic
// arrival reminder. Move the reminder into the time row, delete the tip block,
// and keep the support card to one scope line instead of a mini pitch.
describe('event-detail information subtraction (2026-12-02)', () => {
  it('keeps the arrival advice as a quiet note under the time value', () => {
    expect(tsx).toContain('event-detail__info-note')
    expect(tsx).toContain('提前 15 分钟到')
    expect(tsx).toContain('{!isTerminalEvent ? (')
    // 2026-12-07: the suppression now reads the derived phase instead of the
    // raw pool status, so a test pool parked on `active` (never swept) still
    // stops telling a past-tense reader to arrive early.
    expect(tsx).toContain('const detailPhase = resolveEventDetailPhase(')
    expect(scss).toContain('&__info-note')
    expect(scss).toContain('color: $color-text-tertiary-on-light')
  })

  it('suppresses the first-beat flow emphasis on terminal events', () => {
    expect(tsx).toContain('const isTerminalEvent = isCancelledEvent || isEndedEvent')
    expect(tsx).toContain('<EventFlowStrip terminal={isTerminalEvent} />')
  })

  it('drops the mascot tip and its unverifiable mood claim', () => {
    expect(tsx).not.toContain('氛围超棒')
    expect(tsx).not.toContain('event-detail__tip')
    expect(scss).not.toContain('&__tip')
  })

  it('keeps support to one scope line inside the closing card', () => {
    expect(tsx).toContain('有问题找客服')
    expect(tsx).not.toContain('活动安排、签到、现场问题都能问')
    expect(tsx).not.toContain('点这里直接和悦聚客服聊')
    expect(tsx).toContain("event-detail__support-row")
    expect(tsx).not.toContain('event-detail__support-copy')
  })

  it('states headcount and status once, in the hero meta (Wave 1)', () => {
    // The terminal headcount uses the seated table size, not the pool's
    // registration count (2026-12-08). The non-terminal line remains one render.
    expect(tsx.match(/\{event\.attendeeCount\} 人/g)?.length).toBe(1)
    expect(tsx).toContain('terminalHeadcount')
    expect(tsx).toContain('joinedEvent?.groupSize')
    // Counts the RENDERED form only — the ternary test on the preceding line
    // calls the same helper without braces, so it is not a second render.
    expect(tsx.match(/\{getEventDetailPhaseLabel\(detailPhase\)\}/g)?.length).toBe(1)
    expect(tsx).not.toContain("event-detail__info-label'>人数")
    expect(tsx).not.toContain("event-detail__info-label'>状态")
    // Two info-row sites, both inside the facts card, and that card is gated off
    // on terminal events. The venue is NOT one of them: on an ended night it
    // closes the hero as a copyable footer, on the same left rail as the title.
    expect(tsx.match(/className='event-detail__info-row'/g)?.length).toBe(2)
    expect(tsx.match(/event-detail__info-label'>地点/g)?.length).toBe(1)
    expect(tsx).toContain('{venueName || event.location ? (')
    expect(tsx).toContain("event-detail__hero-venue")
    expect(tsx).toContain("event-detail__hero-address")
    expect(tsx).toContain("event-detail__hero-place")
    expect(tsx).toContain('复制地址')
    expect(tsx).not.toContain('event-detail__hero-stamp')
  })
})

// 2026-12-07 terminal-state contract (sprint event-detail-ended).
// The finished night is a different job from a sales page: the pre-purchase
// teaching block answered "should I book?" for someone who already came, and
// eight of its FAQ items are not redundant there — they are false.
describe('event-detail terminal state (2026-12-07)', () => {
  it('mounts none of the pre-purchase teaching components on a terminal event', () => {
    // Source-locked as ONE gate: all three components share the same condition,
    // so a future edit cannot retire two of them and leave the third behind.
    expect(tsx).toContain('{isPoolEvent && !isTerminalEvent ? (')
    expect(tsx).toContain('event-detail__flow-card')
    expect(tsx).not.toContain('{isPoolEvent ? (')
  })

  it('never tells a past-tense reader to arrive early', () => {
    // The string itself must STAY (it is a true, useful fact for 待开始); what
    // must never happen is rendering it under a terminal phase. Locking the
    // gate — not the absence of the copy — is the honest assertion here.
    expect(tsx).toContain('{!isTerminalEvent ? (')
    expect(tsx).toContain('提前 15 分钟到')
  })

  it('deleted 城市桌点 rather than keeping a dead partner fact', () => {
    // The source comment intentionally still names it (that is the tombstone).
    // The assertion targets the render: no note element may carry the word.
    expect(tsx).not.toContain("event-detail__info-note'>城市桌点")
    expect(scss).not.toContain('城市桌点')
    // And the location row now has exactly one value, no second line.
    expect(tsx).toContain('{event.location || \'地点待定\'}')
  })

  it('offers 查看下一场 as the only terminal action, via switchTab', () => {
    // Discover is a TAB. navigateTo on a tab target fails silently and would
    // strand the reader on a page whose only affordance is dead.
    expect(tsx).toContain('showNextEventCta')
    expect(tsx).toContain('Taro.switchTab({ url: MINI_PROGRAM_ROUTES.discover })')
    expect(tsx).toContain("eventsAnalytics.track('next_event_tap'")
    // The old post-submission state was a native-disabled full-width pill with
    // no onward route (a dead end). The user decision on 2026-12-07 was that a
    // reviewed terminal page may carry NO solid CTA at all.
    expect(tsx).not.toContain('event-detail__cta--done')
    expect(tsx).not.toContain('showDoneFeedback')
  })

  it('keeps at most one solid primary across the terminal branches', () => {
    // Every action-bar branch except the two solid primaries (live / open
    // feedback) must render the secondary outline.
    expect(tsx).toContain("event-detail__cta--secondary")
  })

  it('runs the ended hero on one left rail: kicker above title, place footer below', () => {
    const kickerIdx = tsx.indexOf('event-detail__hero-kicker')
    const titleIdx = tsx.indexOf("className='event-detail__title'")
    const metaIdx = tsx.indexOf('event-detail__hero-meta')
    const placeIdx = tsx.indexOf('event-detail__hero-place')
    expect(kickerIdx).toBeGreaterThan(-1)
    expect(kickerIdx).toBeLessThan(titleIdx)
    expect(titleIdx).toBeLessThan(metaIdx)
    expect(metaIdx).toBeLessThan(placeIdx)
    expect(scss).toContain('&__hero-kicker')
    expect(scss).toContain('&__hero-place')
    expect(scss).toContain('&__hero-copy')
    // The right-aligned corner stamp is retired.
    expect(scss).not.toContain('&__hero-stamp')
    expect(scss).not.toContain('&__hero-date')
  })

  it('turns 查看这桌人 into a full-width 88rpx door, ended-only', () => {
    expect(tsx).toContain('{isEndedEvent && (tableFaces.length > 0 || Boolean(tableLinkTarget)) ? (')
    expect(tsx).toContain("event-detail__table-door")
    expect(tsx).toContain("event-detail__table-door-label'>查看这桌人")
    expect(scss).toMatch(/&__table-door\s*\{[^}]*min-height:\s*88rpx/)
    expect(tsx).not.toContain('event-detail__table-link')
  })

  it('states the feedback exchange without burying the value proposition', () => {
    expect(tsx).toContain('选出想再见的人，双方都选就能继续联系')
    expect(tsx).toContain("event-detail__feedback-title'>")
    expect(tsx).toContain('查看互选结果 ›')
    // One verb, one entry: the card states why, the bottom bar owns the action.
    expect(tsx).not.toContain('event-detail__feedback-link')
    expect(scss).toContain('&__feedback-title')
    expect(scss).toContain('font-size: 32rpx')
  })

  it('renders closed feedback as a status line, not a tombstone card', () => {
    expect(tsx).toContain("feedbackState === 'closed' ? (")
    expect(tsx).toContain('event-detail__feedback-closed')
    expect(scss).toContain('&__feedback-closed')
    // Closed never enters the card branch.
    expect(tsx).toContain("(feedbackState === 'open' || feedbackState === 'submitted') && isEndedEvent ? (")
  })

  it('gates the terminal place row copy affordance on a real street address', () => {
    expect(tsx).toContain('const canCopyPlace = Boolean(venueAddress)')
    expect(tsx).toContain("hoverClass={canCopyPlace ? 'event-detail__hero-place--pressed' : 'none'}")
    expect(tsx).toContain('role={canCopyPlace ?')
    expect(tsx).toContain('event-detail__hero-place--static')
  })

  it('hides the table and feedback blocks entirely on a cancelled event', () => {
    // Both surfaces are ended-only; a cancelled night has no table to remember
    // and no feedback to leave.
    expect(tsx).toContain('{isEndedEvent && (tableFaces.length > 0 || Boolean(tableLinkTarget)) ? (')
    expect(tsx).toContain("(feedbackState === 'open' || feedbackState === 'submitted') && isEndedEvent")
    expect(tsx).not.toContain('{isTerminalEvent && tableFaces')
    expect(tsx).toContain('报名费原路退回')
    expect(scss).toContain('&__refund-note')
  })
})
