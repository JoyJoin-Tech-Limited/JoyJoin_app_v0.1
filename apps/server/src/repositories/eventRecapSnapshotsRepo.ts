/**
 * Event recap snapshot repository (2026-12-07).
 *
 * Persistence for `event_recap_snapshots` — the durable copy of a finished
 * table's recap, written at the social-icebreaker TTL sweep seam right before
 * the session is tombstoned. See
 * `docs/design/2026-12-07-event-recap-snapshot-spec.md`.
 *
 * Layering: the pure "is there a recap worth keeping?" decision lives in
 * `lib/eventRecapSnapshot.ts`; this file only touches the table.
 */
import { eq, inArray } from 'drizzle-orm';
import { db } from '../db';
import { eventRecapSnapshots } from '@shared/schema';
import type { EventRecapSnapshot } from '@shared/api';
import { toEventRecapSnapshotView, type EventRecapSnapshotContent } from '../lib/eventRecapSnapshot';

export interface EventRecapSnapshotInsert {
  poolGroupId: string;
  eventId: string | null;
  sessionId: string;
  content: EventRecapSnapshotContent;
  capturedAt: Date;
}

/**
 * Insert captured recaps, first write wins.
 *
 * Idempotent by `pool_group_id` (unique index
 * `event_recap_snapshots_pool_group_id_uidx`): a repeated sweep — or two
 * replicas sweeping the same expired session — can never duplicate a row or
 * overwrite a recap that was already captured. Returns the number of rows
 * actually inserted, so the caller can log the honest count.
 */
export async function insertEventRecapSnapshots(
  rows: EventRecapSnapshotInsert[],
): Promise<number> {
  if (rows.length === 0) return 0;

  const inserted = await db
    .insert(eventRecapSnapshots)
    .values(
      rows.map((row) => ({
        poolGroupId: row.poolGroupId,
        eventId: row.eventId,
        recapHeadline: row.content.headline,
        recapMoments: row.content.moments,
        recapClosingLine: row.content.closingLine,
        recapAigc: row.content.aigc,
        highlights: row.content.highlights,
        sessionId: row.sessionId,
        capturedAt: row.capturedAt,
      })),
    )
    .onConflictDoNothing({ target: eventRecapSnapshots.poolGroupId })
    .returning({ id: eventRecapSnapshots.id });

  return inserted.length;
}

/**
 * Read one table's recap. `null` means "this table never had a recap" — the
 * route answers 200 `{ recap: null }`, never 404.
 */
export async function findEventRecapSnapshotByPoolGroupId(
  poolGroupId: string,
): Promise<EventRecapSnapshot | null> {
  const [row] = await db
    .select({
      recapHeadline: eventRecapSnapshots.recapHeadline,
      recapMoments: eventRecapSnapshots.recapMoments,
      recapClosingLine: eventRecapSnapshots.recapClosingLine,
      recapAigc: eventRecapSnapshots.recapAigc,
      highlights: eventRecapSnapshots.highlights,
      capturedAt: eventRecapSnapshots.capturedAt,
    })
    .from(eventRecapSnapshots)
    .where(eq(eventRecapSnapshots.poolGroupId, poolGroupId))
    .limit(1);

  if (!row) return null;
  return toEventRecapSnapshotView(row);
}

/**
 * Batched existence lookup for the joined-events projection
 * (`JoinedEventSummary.hasRecap`). One round-trip for the viewer's whole table
 * set — no per-event query.
 */
export async function findPoolGroupIdsWithRecap(groupIds: string[]): Promise<Set<string>> {
  if (groupIds.length === 0) return new Set();
  const rows = await db
    .select({ poolGroupId: eventRecapSnapshots.poolGroupId })
    .from(eventRecapSnapshots)
    .where(inArray(eventRecapSnapshots.poolGroupId, groupIds));
  return new Set(rows.map((row: { poolGroupId: string }) => row.poolGroupId));
}
