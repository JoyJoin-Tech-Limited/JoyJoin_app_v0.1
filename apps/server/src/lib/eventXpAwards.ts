/**
 * Event XP wiring (2026-12-02, growth-system sprint).
 *
 * `XP_REWARDS` has defined `event_register` / `event_checkin` / `event_complete`
 * since the gamification system shipped, but nothing ever called them — the
 * growth line in 「我的」 therefore sat at 0 for every user. These helpers keep
 * the wiring boring on purpose:
 *   - fire-and-forget callers (a failed award must never fail registration,
 *     check-in, or the completion sweep),
 *   - idempotent underneath (`awardXPAndCoins` inserts the ledger row first and
 *     bails when the partial unique index rejects it),
 *   - no backfill: the product decision on 2026-12-02 is "count from today".
 *
 * `relatedEventId` carries two id families, on purpose:
 *   - `event_register` stores the **pool id** (one award per user per pool),
 *   - `event_checkin` / `event_complete` store the **blind-box event id**.
 * The ledger's unique index is (user_id, transaction_type, related_event_id),
 * so the two families can never collide across transaction types.
 */
import { and, eq, inArray } from 'drizzle-orm'
import { blindBoxEvents, eventAttendance, eventPools } from '@shared/schema'
import { db } from '../db'
import { awardXPAndCoins } from '../gamificationService'
import { logger } from './logger'

export type EventXpAction = 'event_register' | 'event_checkin' | 'event_complete'

/**
 * Award event XP at most once per (user, action, event). Never throws.
 * `relatedEventId` is the dedupe key: the pool id for registration and the
 * blind-box event id for check-in / completion.
 */
export async function awardEventXpOnce(
  userId: string,
  action: EventXpAction,
  eventId: string | null | undefined,
): Promise<void> {
  if (!userId || !eventId) return
  try {
    const result = await awardXPAndCoins(userId, action, eventId)
    if (!result.success && result.error !== 'Already awarded for this event') {
      logger.warn('[event-xp] award skipped', { userId, action, eventId, error: result.error })
    }
  } catch (error) {
    logger.error('[event-xp] award failed', {
      userId,
      action,
      eventId,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}

/**
 * Completion XP for the pools a sweep just closed.
 *
 * `event_attendance` has no pool column, so the join is pool → blind box event
 * → attendance. Only people who actually showed up (`confirmed` / `late`) are
 * paid: the sweep flips `matchStatus` for every matched registration, including
 * no-shows, and paying them would make "完成活动" mean "报名了".
 */
export async function awardCompletionXpForPools(poolIds: string[]): Promise<number> {
  if (poolIds.length === 0) return 0

  try {
    const eventRows = await db
      .select({ id: blindBoxEvents.id })
      .from(blindBoxEvents)
      .innerJoin(eventPools, eq(eventPools.id, blindBoxEvents.poolId))
      .where(and(inArray(blindBoxEvents.poolId, poolIds), eq(eventPools.isTestPool, false)))

    if (eventRows.length === 0) return 0
    const eventIds = eventRows.map((row: { id: string }) => row.id)

    const attendees = await db
      .select({ userId: eventAttendance.userId, eventId: eventAttendance.blindBoxEventId })
      .from(eventAttendance)
      .where(
        and(
          inArray(eventAttendance.blindBoxEventId, eventIds),
          inArray(eventAttendance.attendanceStatus, ['confirmed', 'late']),
        ),
      )

    let awarded = 0
    for (const attendee of attendees) {
      if (!attendee.userId || !attendee.eventId) continue
      await awardEventXpOnce(attendee.userId, 'event_complete', attendee.eventId)
      awarded += 1
    }
    return awarded
  } catch (error) {
    logger.error('[event-xp] completion award failed', {
      poolIds,
      error: error instanceof Error ? error.message : String(error),
    })
    return 0
  }
}
