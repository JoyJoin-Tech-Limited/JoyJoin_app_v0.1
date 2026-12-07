/**
 * Shared event display helpers for the mini-program.
 *
 * Centralises date/time formatting and status labelling so the Events tab,
 * Center Hub, and any future surfaces stay consistent.
 */

import { POOL_ICEBREAKER_LEAD_IN_MS, POOL_ICEBREAKER_TAIL_MS } from './eventLiveWindow'

// Statuses eligible to use the finalized group time as the displayed datetime.
const FINAL_DATE_TARGET_STATUSES = new Set(['upcoming', 'pending', 'registered', 'matched', 'confirmed', 'venue_unlocked'])

/**
 * Returns the datetime that should be displayed on a joined-event card,
 * matching the countdown target precedence.
 *
 * For active events that have been assigned to a group and received a finalized
 * time, `finalDateTime` is preferred. Otherwise fall back to the top-level
 * `dateTime`. This keeps partition logic, card display, and countdown in sync.
 */
export function getJoinedEventDisplayDateTime(event: { status?: string | null; displayStatus?: string | null; dateTime?: string | null; finalDateTime?: string | null; groupId?: string | null }): string | undefined {
  const status = event.displayStatus ?? event.status ?? 'upcoming'

  if (event.groupId && event.finalDateTime && FINAL_DATE_TARGET_STATUSES.has(status)) {
    return event.finalDateTime
  }

  return event.dateTime ?? undefined
}

const EVENT_WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const

/**
 * Formats an absolute event fact without relative labels such as 今天/明天.
 * Parsing and calendar fields follow this file's existing local-timezone
 * convention; `now` only determines whether the year needs to be shown.
 */
export function formatEventFactDateTime(value: string | Date | null | undefined, now?: Date): string {
  if (value == null || value === '') return '时间待定'

  const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value)
  if (Number.isNaN(parsed.getTime())) return '时间待定'

  const reference = now ?? new Date()
  const year = parsed.getFullYear() !== reference.getFullYear() ? `${parsed.getFullYear()}年` : ''
  const monthDay = `${parsed.getMonth() + 1}月${parsed.getDate()}日`
  const weekday = EVENT_WEEKDAY_LABELS[parsed.getDay()]
  const hour = String(parsed.getHours()).padStart(2, '0')
  const minute = String(parsed.getMinutes()).padStart(2, '0')

  return `${year}${monthDay} ${weekday} ${hour}:${minute}`
}

export interface EventDateParts {
  /** Empty unless the event falls outside the current calendar year. */
  yearLabel: string
  monthDay: string
  weekday: string
  timeLabel: string
}

/**
 * Splits an absolute event date into display-sized parts for the Footprint
 * split layout. Unlike `formatEventDateTime`, this never produces relative
 * 今天/明天 labels — the right-hand "when" column needs a stable absolute date.
 */
export function formatEventDateParts(
  value: string | Date | null | undefined,
): EventDateParts | null {
  if (value == null || value === '') return null

  const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value)
  if (Number.isNaN(parsed.getTime())) return null

  const now = new Date()
  const yearLabel = parsed.getFullYear() !== now.getFullYear() ? `${parsed.getFullYear()}年` : ''
  const monthDay = `${parsed.getMonth() + 1}月${parsed.getDate()}日`
  const weekday = EVENT_WEEKDAY_LABELS[parsed.getDay()]
  const hour = String(parsed.getHours()).padStart(2, '0')
  const minute = String(parsed.getMinutes()).padStart(2, '0')

  return {
    yearLabel,
    monthDay,
    weekday,
    timeLabel: `${hour}:${minute}`,
  }
}

export function formatEventDateTime(dateTime?: string | null): string {
  if (!dateTime) return '时间待定'
  const parsed = new Date(dateTime)
  if (Number.isNaN(parsed.getTime())) return '时间待定'

  const now = new Date()
  const includeYear = parsed.getFullYear() !== now.getFullYear()

  // Friendly relative labels for today / tomorrow / day after tomorrow.
  const dateMidnight = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((dateMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))

  let datePrefix: string | undefined
  if (diffDays === 0) datePrefix = '今天'
  else if (diffDays === 1) datePrefix = '明天'
  else if (diffDays === 2) datePrefix = '后天'

  const datePart = parsed.toLocaleDateString('zh-CN', {
    year: includeYear ? 'numeric' : undefined,
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  })

  const timePart = parsed.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  return datePrefix ? `${datePrefix} ${timePart}` : `${datePart} ${timePart}`
}

export function formatEventDateTimeParts(dateTime?: string | null): {
  dateLabel: string
  timeLabel: string
} {
  const formatted = formatEventDateTime(dateTime)
  const match = /^(.*)\s+(\d{2}:\d{2})$/.exec(formatted)
  if (!match) return { dateLabel: formatted, timeLabel: '' }
  return { dateLabel: match[1], timeLabel: match[2] }
}

export function formatEventDateShort(dateTime?: string | null): string {
  if (!dateTime) return '时间待定'
  const parsed = new Date(dateTime)
  if (Number.isNaN(parsed.getTime())) return '时间待定'

  const now = new Date()
  const includeYear = parsed.getFullYear() !== now.getFullYear()

  const dateMidnight = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((dateMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return `今天 ${formatTimePart(parsed)}`
  if (diffDays === 1) return `明天 ${formatTimePart(parsed)}`

  return parsed.toLocaleDateString('zh-CN', {
    year: includeYear ? 'numeric' : undefined,
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function formatTimePart(date: Date): string {
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
}

// Statuses that represent a finished or withdrawn event. Used by card UI and
// event partitioning to suppress countdowns and move items to the past bucket.
export const JOINED_EVENT_TERMINAL_STATUSES = new Set([
  'completed',
  'attended',
  'cancelled',
  'declined',
  'no_show',
])

export function isJoinedEventTerminal(status?: string | null): boolean {
  return !!status && JOINED_EVENT_TERMINAL_STATUSES.has(status)
}

export function getJoinedEventStatusLabel(status?: string | null): string {
  switch (status) {
    case 'matched':
      return '已排桌'
    case 'venue_unlocked':
      return '场地已解锁'
    case 'pending':
      return '排桌中'
    case 'registered':
      return '已报名'
    case 'confirmed':
      return '已确认'
    case 'completed':
    case 'attended':
      return '已完成'
    case 'cancelled':
    case 'declined':
      return '已取消'
    case 'no_show':
      return '未出席'
    case 'upcoming':
      return '待参加'
    default:
      return ''
  }
}

/**
 * Event-pool lifecycle status → user-facing Chinese label (2026-07-28).
 * The event-detail page previously rendered the raw enum (`active`) — pool
 * statuses were never localized on that surface. Mirrors the admin portal's
 * RAW_STATUS_LABEL (AdminEventPoolsPage) so both surfaces agree.
 */
export function getEventPoolStatusLabel(status?: string | null): string {
  switch (status) {
    case 'active':
      return '招募中'
    case 'matching':
      return '排桌中'
    case 'matched':
      return '已成局'
    case 'completed':
      return '已结束'
    case 'cancelled':
      return '已取消'
    case 'archived':
      return '已关闭'
    default:
      return ''
  }
}

/**
 * Lifecycle phase for the event-DETAIL surface (2026-12-07 ended-state rework).
 *
 * Why this exists: `event-detail` used to label the hero from the RAW
 * `event_pools.status` via `getEventPoolStatusLabel`. That is a *state-machine*
 * value, not a user-facing truth — a pool that was never swept (test pools are
 * excluded from `poolCompletionSweep`) keeps `status: 'active'` forever, so a
 * finished dinner advertised 「招募中」 and the page kept selling a table the
 * user had already sat at.
 *
 * The card never had this bug because it renders a server-derived
 * `displayStatus` + `isHistorical` (tab membership). The detail page has no tab
 * to belong to, so it must derive the phase itself — and the clock is the
 * authority that the status enum cannot be trusted to have kept up with.
 *
 * Order matters:
 *   1. The datetime wins once the night is provably over (`start + 3h`, the same
 *      boundary that opens feedback). A stale `active` cannot outvote the clock.
 *   2. Terminal enums win over the clock only in the cancellation family, which
 *      is never time-derived.
 *   3. Otherwise the enum decides, and an absent/unparseable event degrades to
 *      `unknown` (no pill) rather than fabricating 招募中.
 *
 * Return type is a plain union — total, no throws, no I/O.
 */
export type EventDetailPhase =
  | 'recruiting'
  | 'matching'
  | 'upcoming'
  | 'live'
  | 'ended'
  | 'cancelled'
  | 'unknown'

const DETAIL_CANCELLED_STATUSES = new Set(['cancelled', 'declined', 'archived'])
const DETAIL_FINISHED_STATUSES = new Set(['completed', 'attended', 'no_show'])
const DETAIL_LIVE_STATUSES = new Set(['started', 'ongoing'])
const DETAIL_UPCOMING_STATUSES = new Set(['matched', 'confirmed', 'venue_unlocked'])
const DETAIL_MATCHING_STATUSES = new Set(['matching', 'pending', 'registered'])

export function resolveEventDetailPhase(
  event: { status?: string | null; dateTime?: string | null },
  now: number = Date.now(),
): EventDetailPhase {
  const status = event.status ?? ''

  if (DETAIL_CANCELLED_STATUSES.has(status)) return 'cancelled'
  if (DETAIL_FINISHED_STATUSES.has(status)) return 'ended'

  const startMs = event.dateTime ? new Date(event.dateTime).getTime() : Number.NaN
  const hasClock = !Number.isNaN(startMs)

  if (hasClock) {
    if (now > startMs + POOL_ICEBREAKER_TAIL_MS) return 'ended'
    if (now >= startMs - POOL_ICEBREAKER_LEAD_IN_MS) return 'live'
  }

  if (DETAIL_LIVE_STATUSES.has(status)) return hasClock ? 'upcoming' : 'live'
  if (DETAIL_UPCOMING_STATUSES.has(status)) return 'upcoming'
  if (DETAIL_MATCHING_STATUSES.has(status)) return 'matching'
  if (!status && !hasClock) return 'unknown'

  return 'recruiting'
}

/**
 * Phase → user-facing label. One vocabulary per phase, and 已结束 is the single
 * word for a finished night (the 足迹 tab already says 已结束; the card's
 * 已参加/已完成 drift is tracked separately).
 */
export function getEventDetailPhaseLabel(phase: EventDetailPhase): string {
  switch (phase) {
    case 'recruiting':
      return '招募中'
    case 'matching':
      return '排桌中'
    case 'upcoming':
      return '已成局'
    case 'live':
      return '进行中'
    case 'ended':
      return '已结束'
    case 'cancelled':
      return '已取消'
    default:
      return ''
  }
}
