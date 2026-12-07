/**
 * Event recap snapshot — pure extraction (2026-12-07).
 *
 * The finished-table recap lives in `social_icebreaker_sessions.state_json`
 * as `recapSnapshot.recapSummary` (`RecapSummary`:
 * `{ headline, moments[], closingLine }`) and is destroyed when the session
 * hits its 6h TTL. `extractEventRecapSnapshot` lifts that artifact out of the
 * session blob into the durable row shape, and `toEventRecapSnapshotView`
 * projects a stored row into the client DTO.
 *
 * This module holds NO database access and NO session knowledge: it is the
 * single place where "is there a recap worth keeping?" is decided, so the
 * sweep writer and the tests can agree on one rule.
 *
 * Honest boundary (spec §3): a session that never reached the recap phase
 * has no `recapSummary`, so it yields `null` and no row is written. Absence
 * is normal, not an error.
 */
import type { AIGCMeta } from '@shared/types/aiMeta';
import type { EventRecapSnapshot } from '@shared/api';

/**
 * Storage bounds. Recap text is model output that already has prompt-side
 * limits; these caps are the durable-storage backstop so one pathological
 * generation cannot bloat the table. Generous relative to what the recap page
 * renders (3 moments), so a normal recap is stored verbatim.
 */
export const RECAP_SNAPSHOT_MAX_HEADLINE_CHARS = 120;
export const RECAP_SNAPSHOT_MAX_CLOSING_LINE_CHARS = 400;
export const RECAP_SNAPSHOT_MAX_MOMENTS = 6;
export const RECAP_SNAPSHOT_MAX_MOMENT_CHARS = 400;
export const RECAP_SNAPSHOT_MAX_HIGHLIGHTS_CHARS = 600;

export interface EventRecapSnapshotContent {
  headline: string;
  moments: string[];
  closingLine: string;
  aigc: AIGCMeta | null;
  highlights: string | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function boundedString(value: unknown, maxChars: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > maxChars ? trimmed.slice(0, maxChars) : trimmed;
}

function normalizeAigc(value: unknown): AIGCMeta | null {
  const meta = asRecord(value);
  if (!meta || typeof meta.aiGenerated !== 'boolean') return null;
  const labelType =
    meta.labelType === 'ai-generated' || meta.labelType === 'ai-assisted'
      ? meta.labelType
      : undefined;
  return labelType ? { aiGenerated: meta.aiGenerated, labelType } : { aiGenerated: meta.aiGenerated };
}

/**
 * Which pool group a session's recap belongs to, or `null` when the session is
 * not attached to a real table (blind-box, legacy, single-test sessions carry
 * no `poolGroupContext`, and `resolveRealPoolGroupContext` already fails closed
 * for test pools). A recap with no table has no card to appear on, so the
 * sweep stores nothing.
 */
export function readPoolGroupIdForRecap(state: unknown): string | null {
  const session = asRecord(state);
  if (!session) return null;
  const context = asRecord(session.poolGroupContext);
  if (!context) return null;
  const groupId = context.eventPoolGroupId;
  return typeof groupId === 'string' && groupId.trim() ? groupId.trim() : null;
}

/**
 * Extract the recap artifact from a persisted session state blob.
 *
 * @param state raw `social_icebreaker_sessions.state_json`
 * @returns the row content, or `null` when the session never produced a recap
 */
export function extractEventRecapSnapshot(state: unknown): EventRecapSnapshotContent | null {
  const session = asRecord(state);
  if (!session) return null;

  const snapshot = asRecord(session.recapSnapshot);
  if (!snapshot) return null;

  const summary = asRecord(snapshot.recapSummary);
  if (!summary) return null;

  // The headline is the artifact's existence proof — `ensureRecapSnapshot`
  // always writes it together with the summary. An empty headline means there
  // is nothing honest to show, so we store nothing.
  const headline = boundedString(summary.headline, RECAP_SNAPSHOT_MAX_HEADLINE_CHARS);
  if (!headline) return null;

  const rawMoments = Array.isArray(summary.moments) ? summary.moments : [];
  const moments: string[] = [];
  for (const raw of rawMoments) {
    if (moments.length >= RECAP_SNAPSHOT_MAX_MOMENTS) break;
    const moment = boundedString(raw, RECAP_SNAPSHOT_MAX_MOMENT_CHARS);
    if (moment) moments.push(moment);
  }

  // A missing closing line is not a reason to drop a real recap; the client
  // skips the empty paragraph.
  const closingLine =
    boundedString(summary.closingLine, RECAP_SNAPSHOT_MAX_CLOSING_LINE_CHARS) ?? '';

  return {
    headline,
    moments,
    closingLine,
    // Fail-closed AIGC badge: only what the recap actually carried. `meta.aigc`
    // is `AIResponseMeta.aigc` — the badge payload, not the provider/model
    // internals, which must not become a durable client-facing artifact.
    aigc: normalizeAigc(asRecord(snapshot.meta)?.aigc),
    highlights: boundedString(session.highlights, RECAP_SNAPSHOT_MAX_HIGHLIGHTS_CHARS),
  };
}

/**
 * Project a stored row into the client DTO. Keeps `session_id` and other
 * internal columns on the server.
 */
export function toEventRecapSnapshotView(row: {
  recapHeadline: string;
  recapMoments: unknown;
  recapClosingLine: string;
  recapAigc: unknown;
  highlights: string | null;
  capturedAt: Date | string;
}): EventRecapSnapshot {
  const moments = Array.isArray(row.recapMoments)
    ? row.recapMoments.filter((moment: unknown): moment is string => typeof moment === 'string' && moment.length > 0)
    : [];
  const capturedAt =
    row.capturedAt instanceof Date ? row.capturedAt.toISOString() : String(row.capturedAt);

  return {
    headline: row.recapHeadline,
    moments,
    closingLine: row.recapClosingLine,
    aigc: normalizeAigc(row.recapAigc),
    highlights: row.highlights,
    capturedAt,
  };
}
