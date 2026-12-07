import type { JoinedEventSummary } from '@shared/api'
import { describe, expect, it, vi } from 'vitest'
import {
  formatEventDateParts,
  formatEventDateTime,
  formatEventDateTimeParts,
  formatEventFactDateTime,
  getEventDetailPhaseLabel,
  getEventPoolStatusLabel,
  getJoinedEventDisplayDateTime,
  getJoinedEventStatusLabel,
  isJoinedEventTerminal,
  resolveEventDetailPhase,
} from '../eventDisplay'

describe('eventDisplay', () => {
  describe('getJoinedEventDisplayDateTime', () => {
    it('prefers finalDateTime when grouped and status is active', () => {
      const event: JoinedEventSummary = {
        id: '1',
        status: 'matched',
        groupId: 'g1',
        dateTime: '2026-04-12T19:30:00+08:00',
        finalDateTime: '2026-04-14T19:30:00+08:00',
      }
      expect(getJoinedEventDisplayDateTime(event)).toBe('2026-04-14T19:30:00+08:00')
    })

    it('prefers displayStatus over raw status when choosing finalDateTime', () => {
      const event: JoinedEventSummary = {
        id: '1',
        status: 'closed',
        displayStatus: 'venue_unlocked',
        groupId: 'g1',
        dateTime: '2026-04-12T19:30:00+08:00',
        finalDateTime: '2026-04-14T19:30:00+08:00',
      }
      expect(getJoinedEventDisplayDateTime(event)).toBe('2026-04-14T19:30:00+08:00')
    })

    it('falls back to dateTime when displayStatus is terminal', () => {
      const event: JoinedEventSummary = {
        id: '1',
        status: 'completed',
        displayStatus: 'attended',
        groupId: 'g1',
        dateTime: '2026-04-12T19:30:00+08:00',
        finalDateTime: '2026-04-14T19:30:00+08:00',
      }
      expect(getJoinedEventDisplayDateTime(event)).toBe('2026-04-12T19:30:00+08:00')
    })

    it('falls back to dateTime when groupId is missing', () => {
      const event: JoinedEventSummary = {
        id: '1',
        status: 'registered',
        dateTime: '2026-04-12T19:30:00+08:00',
        finalDateTime: '2026-04-14T19:30:00+08:00',
      }
      expect(getJoinedEventDisplayDateTime(event)).toBe('2026-04-12T19:30:00+08:00')
    })

    it('falls back to dateTime for terminal statuses even with groupId', () => {
      const event: JoinedEventSummary = {
        id: '1',
        status: 'cancelled',
        groupId: 'g1',
        dateTime: '2026-04-12T19:30:00+08:00',
        finalDateTime: '2026-04-14T19:30:00+08:00',
      }
      expect(getJoinedEventDisplayDateTime(event)).toBe('2026-04-12T19:30:00+08:00')
    })

    it('returns undefined when both date fields are missing', () => {
      expect(getJoinedEventDisplayDateTime({ status: undefined })).toBeUndefined()
    })
  })

  describe('formatEventDateTime', () => {
    it('returns placeholder for missing date', () => {
      expect(formatEventDateTime(undefined)).toBe('时间待定')
    })

    it('returns placeholder for invalid date', () => {
      expect(formatEventDateTime('not-a-date')).toBe('时间待定')
    })

    it('includes year when event is in a different year', () => {
      const date = '2027-01-01T19:30:00+08:00'
      expect(formatEventDateTime(date)).toContain('2027')
    })

    it('uses 今天 when event is today', () => {
      const now = new Date()
      const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T19:30:00+08:00`
      expect(formatEventDateTime(date)).toMatch(/^今天 /)
    })

    it('uses 明天 when event is tomorrow', () => {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
      const date = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}T19:30:00+08:00`
      expect(formatEventDateTime(date)).toMatch(/^明天 /)
    })

    it('uses 后天 when event is the day after tomorrow', () => {
      const dayAfter = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
      const date = `${dayAfter.getFullYear()}-${String(dayAfter.getMonth() + 1).padStart(2, '0')}-${String(dayAfter.getDate()).padStart(2, '0')}T19:30:00+08:00`
      expect(formatEventDateTime(date)).toMatch(/^后天 /)
    })

    it('omits year and relative prefix when event is further out', () => {
      // Pin the clock: deriving "next month" from the real clock turns this
      // into a year-boundary time bomb (on 2026-12-01 the event lands in 2027,
      // where the formatter is supposed to print the year).
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-03-10T12:00:00Z'))
      try {
        const future = new Date(2026, 3, 15, 19, 30)
        const formatted = formatEventDateTime(future.toISOString())
        expect(formatted).not.toMatch(/^(今天|明天|后天) /)
        expect(formatted).not.toContain('2026')
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('formatEventDateTimeParts', () => {
    it('separates the numeric time run without changing the formatted value', () => {
      const value = '2026-04-12T19:30:00+08:00'
      const formatted = formatEventDateTime(value)
      const parts = formatEventDateTimeParts(value)
      expect(parts.timeLabel).toMatch(/^\d{2}:\d{2}$/)
      expect(`${parts.dateLabel} ${parts.timeLabel}`).toBe(formatted)
    })

    it('keeps an invalid or missing date wholly in the label slot', () => {
      expect(formatEventDateTimeParts('not-a-date')).toEqual({ dateLabel: '时间待定', timeLabel: '' })
      expect(formatEventDateTimeParts(undefined)).toEqual({ dateLabel: '时间待定', timeLabel: '' })
    })
  })

  describe('formatEventFactDateTime', () => {
    const now = new Date(2026, 9, 27, 12, 0)

    it('formats a same-year UTC instant with local calendar fields and no year', () => {
      const value = new Date(2026, 9, 28, 19, 0).toISOString()
      expect(formatEventFactDateTime(value, now)).toBe('10月28日 周三 19:00')
    })

    it('includes the year for a cross-year Date value', () => {
      const value = new Date(2027, 0, 2, 19, 0)
      expect(formatEventFactDateTime(value, now)).toBe('2027年1月2日 周六 19:00')
    })

    it.each([undefined, null, '', 'not-a-date', new Date(Number.NaN)])(
      'returns 时间待定 for empty or invalid input: %s',
      (value) => {
        expect(formatEventFactDateTime(value, now)).toBe('时间待定')
      },
    )
  })

  describe('getJoinedEventStatusLabel', () => {
    it('maps known statuses to labels', () => {
      expect(getJoinedEventStatusLabel('matched')).toBe('已排桌')
      expect(getJoinedEventStatusLabel('pending')).toBe('排桌中')
      expect(getJoinedEventStatusLabel('registered')).toBe('已报名')
      expect(getJoinedEventStatusLabel('confirmed')).toBe('已确认')
      expect(getJoinedEventStatusLabel('venue_unlocked')).toBe('场地已解锁')
      expect(getJoinedEventStatusLabel('cancelled')).toBe('已取消')
      expect(getJoinedEventStatusLabel('declined')).toBe('已取消')
      expect(getJoinedEventStatusLabel('no_show')).toBe('未出席')
    })

    it('treats completed and attended as completed', () => {
      expect(getJoinedEventStatusLabel('completed')).toBe('已完成')
      expect(getJoinedEventStatusLabel('attended')).toBe('已完成')
    })

    it('returns empty string for unknown status', () => {
      expect(getJoinedEventStatusLabel('unknown')).toBe('')
    })
  })

  describe('isJoinedEventTerminal', () => {
    it('returns true for terminal statuses', () => {
      expect(isJoinedEventTerminal('completed')).toBe(true)
      expect(isJoinedEventTerminal('attended')).toBe(true)
      expect(isJoinedEventTerminal('cancelled')).toBe(true)
      expect(isJoinedEventTerminal('declined')).toBe(true)
      expect(isJoinedEventTerminal('no_show')).toBe(true)
    })

    it('returns false for null, undefined, or empty status', () => {
      expect(isJoinedEventTerminal(null)).toBe(false)
      expect(isJoinedEventTerminal(undefined)).toBe(false)
      expect(isJoinedEventTerminal('')).toBe(false)
    })

    it('returns false for active statuses', () => {
      expect(isJoinedEventTerminal('pending')).toBe(false)
      expect(isJoinedEventTerminal('registered')).toBe(false)
      expect(isJoinedEventTerminal('matched')).toBe(false)
      expect(isJoinedEventTerminal('confirmed')).toBe(false)
      expect(isJoinedEventTerminal('venue_unlocked')).toBe(false)
      expect(isJoinedEventTerminal('upcoming')).toBe(false)
    })
  })

  // 2026-12-07 (sprint event-detail-ended). The pool status alone cannot answer
  // "is this over?" — apps/server/src/lib/poolCompletionSweep.ts excludes test
  // pools (`or(isNull(isTestPool), eq(isTestPool, false))`), so a finished
  // test-pool night stays `active` forever and the detail page rendered 招募中
  // on an event that had already happened. The resolver adds the clock, which
  // is the only signal the client always has.
  describe('resolveEventDetailPhase (2026-12-07 — terminal truth)', () => {
    const HOUR = 60 * 60 * 1000
    const start = new Date('2026-12-04T18:59:00+08:00').getTime()

    it('maps every finished status to ended', () => {
      for (const status of ['completed', 'attended', 'no_show']) {
        expect(resolveEventDetailPhase({ status, dateTime: new Date(start).toISOString() }, start + HOUR)).toBe('ended')
      }
    })

    it('maps every cancelled-family status to cancelled', () => {
      for (const status of ['cancelled', 'declined', 'archived']) {
        expect(resolveEventDetailPhase({ status, dateTime: new Date(start).toISOString() }, start)).toBe('cancelled')
      }
    })

    it('reads a stale `active` past the clock as ended (the test-pool hole)', () => {
      // 5h after start: past the 3h icebreaker tail the server itself uses.
      expect(resolveEventDetailPhase({ status: 'active', dateTime: new Date(start).toISOString() }, start + 5 * HOUR)).toBe('ended')
    })

    it('reads live inside the lead-in / tail window', () => {
      const iso = new Date(start).toISOString()
      expect(resolveEventDetailPhase({ status: 'active', dateTime: iso }, start - 30 * 60 * 1000)).toBe('live')
      expect(resolveEventDetailPhase({ status: 'active', dateTime: iso }, start)).toBe('live')
      expect(resolveEventDetailPhase({ status: 'active', dateTime: iso }, start + 2 * HOUR)).toBe('live')
    })

    it('keeps the pre-event vocabulary before the lead-in', () => {
      const iso = new Date(start).toISOString()
      const before = start - 6 * HOUR
      expect(resolveEventDetailPhase({ status: 'active', dateTime: iso }, before)).toBe('recruiting')
      expect(resolveEventDetailPhase({ status: 'matching', dateTime: iso }, before)).toBe('matching')
      expect(resolveEventDetailPhase({ status: 'matched', dateTime: iso }, before)).toBe('upcoming')
      expect(resolveEventDetailPhase({ status: 'confirmed', dateTime: iso }, before)).toBe('upcoming')
    })

    it('lets the clock overrule an explicit live status, but keeps the status when it has no clock', () => {
      // Contradictory data: the stored status says started while the timestamp
      // says the night is hours away. The clock wins (an entry into a session
      // that is not happening is worse than a missing entry), and a live status
      // with no timestamp keeps its only remaining signal.
      expect(resolveEventDetailPhase({ status: 'started' }, start + HOUR)).toBe('live')
      expect(resolveEventDetailPhase({ status: 'ongoing', dateTime: new Date(start).toISOString() }, start - 8 * HOUR)).toBe('upcoming')
      // ...but `completed` is never overruled: the night happened.
      expect(resolveEventDetailPhase({ status: 'completed', dateTime: new Date(start).toISOString() }, start - 8 * HOUR)).toBe('ended')
    })

    it('returns unknown only when it has nothing to go on', () => {
      expect(resolveEventDetailPhase({})).toBe('unknown')
      expect(resolveEventDetailPhase({ status: null, dateTime: null })).toBe('unknown')
      expect(resolveEventDetailPhase({ status: '', dateTime: undefined })).toBe('unknown')
    })

    it('never renders a label for unknown, and labels every other phase', () => {
      expect(getEventDetailPhaseLabel('unknown')).toBe('')
      expect(getEventDetailPhaseLabel('recruiting')).toBe('招募中')
      expect(getEventDetailPhaseLabel('matching')).toBe('排桌中')
      expect(getEventDetailPhaseLabel('upcoming')).toBe('已成局')
      expect(getEventDetailPhaseLabel('live')).toBe('进行中')
      expect(getEventDetailPhaseLabel('ended')).toBe('已结束')
      expect(getEventDetailPhaseLabel('cancelled')).toBe('已取消')
    })

    it('cannot be talked out of ended by a malformed dateTime on a finished status', () => {
      expect(resolveEventDetailPhase({ status: 'completed', dateTime: 'not-a-date' })).toBe('ended')
    })
  })

  describe('getEventPoolStatusLabel (2026-07-28 — event-detail raw `active` fix)', () => {
    it('localizes every pool lifecycle status', () => {
      expect(getEventPoolStatusLabel('active')).toBe('招募中')
      expect(getEventPoolStatusLabel('matching')).toBe('排桌中')
      expect(getEventPoolStatusLabel('matched')).toBe('已成局')
      expect(getEventPoolStatusLabel('completed')).toBe('已结束')
      expect(getEventPoolStatusLabel('cancelled')).toBe('已取消')
      expect(getEventPoolStatusLabel('archived')).toBe('已关闭')
    })

    it('never leaks a raw enum for unknown/empty statuses', () => {
      expect(getEventPoolStatusLabel(null)).toBe('')
      expect(getEventPoolStatusLabel(undefined)).toBe('')
      expect(getEventPoolStatusLabel('')).toBe('')
      expect(getEventPoolStatusLabel('some_future_status')).toBe('')
    })
  })

  describe('formatEventDateParts (split Footprint when-column)', () => {
    it('returns absolute month/day, weekday and 24h time', () => {
      const parts = formatEventDateParts(new Date(new Date().getFullYear(), 10, 14, 0, 30))

      expect(parts).not.toBeNull()
      expect(parts?.yearLabel).toBe('')
      expect(parts?.monthDay).toBe('11月14日')
      expect(parts?.weekday).toMatch(/^周[日一二三四五六]$/)
      expect(parts?.timeLabel).toBe('00:30')
    })

    it('only exposes the year when it differs from the current year', () => {
      const future = formatEventDateParts(new Date(2126, 0, 2, 19, 5))

      expect(future?.yearLabel).toBe('2126年')
      expect(future?.monthDay).toBe('1月2日')
      expect(future?.timeLabel).toBe('19:05')
    })

    it('returns null for missing or invalid values', () => {
      expect(formatEventDateParts(null)).toBeNull()
      expect(formatEventDateParts(undefined)).toBeNull()
      expect(formatEventDateParts('')).toBeNull()
      expect(formatEventDateParts('not-a-date')).toBeNull()
    })
  })
})
