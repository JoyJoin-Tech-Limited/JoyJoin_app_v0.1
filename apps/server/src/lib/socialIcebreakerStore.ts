/**
 * Social Icebreaker persistent session store.
 *
 * Replaces the previous module-level in-memory Maps with a PostgreSQL-backed
 * store using Drizzle ORM.  This provides:
 *
 * - Durability across server restarts.
 * - Correctness in multi-instance deployments.
 * - Explicit TTL / expiry semantics (sessions have a stored `expiresAt`
 *   timestamp; clients receive a structured error rather than an opaque 404).
 * - Separated roster (joined-ever) from active presence (heartbeat-based).
 * - Server-only lie-truth storage that is never returned to clients.
 */

import { and, eq, gt, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import { db } from '../db';
import {
  socialIcebreakerSessions,
  socialIcebreakerParticipants,
  socialIcebreakerLieTruths,
  socialIcebreakerPhasePulseChecks,
  socialIcebreakerPhaseMetrics,
  socialIcebreakerMiniscriptSecrets,
  momentCardInteractions,
  preGenerationJobs,
  preGenerationResults,
  userInterests,
  users,
  eventPoolGroups,
} from '@shared/schema';
import { getFeatureFlag } from './featureFlags';
import { logger } from './logger';
import { extractEventRecapSnapshot, readPoolGroupIdForRecap } from './eventRecapSnapshot';
import {
  insertEventRecapSnapshots,
  type EventRecapSnapshotInsert,
} from '../repositories/eventRecapSnapshotsRepo';
import type {
  SocialIcebreakerPhase,
  SocialSessionParticipantSummary,
  SocialSessionState,
} from '@shared/socialIcebreaker';
import type {
  MiniScriptClue,
  MiniScriptSolution,
  MiniScriptPlayerKnowledge,
  MiniScriptRedHerring,
  MiniScriptDeductionChain,
} from '@shared/miniscriptStoryFramework';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SESSION_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
/** A participant is "active" if their last heartbeat is within this window. */export const PRESENCE_THRESHOLD_MS = 30_000; // 30 seconds

/**
 * W8 (AC-W8.1): marker written into `state_json` when a session passes its TTL.
 *
 * Expired sessions are TOMBSTONED rather than hard-deleted so a post-sweep read
 * reports `expired: true` (410 SESSION_EXPIRED) instead of "never existed"
 * (404 → `/start` silently creating a fresh session and losing mid-event
 * progress). Tombstones are hard-deleted after
 * `SESSION_EXPIRED_TOMBSTONE_RETENTION_MS` so the table stays bounded.
 */
export const SESSION_EXPIRED_MARKER = "__sessionExpired";
/** How long a tombstoned (expired) row is retained before hard delete. */
export const SESSION_EXPIRED_TOMBSTONE_RETENTION_MS = 24 * 60 * 60 * 1000;

/** True when a persisted `state_json` blob is an expiry tombstone. */
export function isExpiredSessionState(state: unknown): boolean {
  return Boolean(
    state &&
      typeof state === "object" &&
      (state as Record<string, unknown>)[SESSION_EXPIRED_MARKER] === true,
  );
}

// ---------------------------------------------------------------------------
// ID helpers
// ---------------------------------------------------------------------------

export function getSocialSessionId(icebreakerSessionId: string): string {
  return `social_${icebreakerSessionId}`;
}

function withExpiry(
  state: SocialSessionState,
  expiresAt: Date,
): SocialSessionState {
  return {
    ...state,
    expiresAt: expiresAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Session read helpers
// ---------------------------------------------------------------------------

/**
 * Returns the full session state, or null if not found.
 *
 * W8 (AC-W8.1): an expired/tombstoned row is treated as absent here (matching
 * the in-memory store contract). Routes that must distinguish "expired" from
 * "never existed" use `getSessionWithExpiry` / `resolveSession`.
 */
export async function getSession(
  socialSessionId: string,
): Promise<SocialSessionState | null> {
  const rows = await db
    .select({
      stateJson: socialIcebreakerSessions.stateJson,
      expiresAt: socialIcebreakerSessions.expiresAt,
    })
    .from(socialIcebreakerSessions)
    .where(eq(socialIcebreakerSessions.id, socialSessionId))
    .limit(1);

  if (!rows[0]) return null;
  if (rows[0].expiresAt < new Date()) return null;
  if (isExpiredSessionState(rows[0].stateJson)) return null;

  return withExpiry(rows[0].stateJson as SocialSessionState, rows[0].expiresAt);
}

/**
 * Returns the session state (or null if not found) AND whether it is expired.
 * Use this in route handlers so they can distinguish "never existed" from
 * "existed but expired".
 */
export async function getSessionWithExpiry(socialSessionId: string): Promise<{
  state: SocialSessionState | null;
  expired: boolean;
}> {
  const rows = await db
    .select({
      stateJson: socialIcebreakerSessions.stateJson,
      expiresAt: socialIcebreakerSessions.expiresAt,
    })
    .from(socialIcebreakerSessions)
    .where(eq(socialIcebreakerSessions.id, socialSessionId))
    .limit(1);

  if (!rows[0]) return { state: null, expired: false };

  const expired = rows[0].expiresAt < new Date();
  return {
    state: expired
      ? null
      : withExpiry(rows[0].stateJson as SocialSessionState, rows[0].expiresAt),
    expired,
  };
}

/** Look up socialSessionId by the upstream icebreakerSessionId key. */
export async function getSessionByIcebreakerSessionId(
  icebreakerSessionId: string,
): Promise<{ socialSessionId: string; state: SocialSessionState; expired: boolean } | null> {
  const rows = await db
    .select({
      id: socialIcebreakerSessions.id,
      stateJson: socialIcebreakerSessions.stateJson,
      expiresAt: socialIcebreakerSessions.expiresAt,
    })
    .from(socialIcebreakerSessions)
    .where(eq(socialIcebreakerSessions.icebreakerSessionId, icebreakerSessionId))
    .limit(1);

  if (!rows[0]) return null;

  const expired = rows[0].expiresAt < new Date();
  return {
    socialSessionId: rows[0].id,
    state: withExpiry(rows[0].stateJson as SocialSessionState, rows[0].expiresAt),
    expired,
  };
}

// ---------------------------------------------------------------------------
// Session write helpers
// ---------------------------------------------------------------------------

/** Persist a newly created session. */
export async function createSession(state: SocialSessionState): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(socialIcebreakerSessions).values({
    id: state.socialSessionId,
    icebreakerSessionId: state.icebreakerSessionId,
    hostUserId: state.hostUserId,
    hostDisplayName: state.hostDisplayName,
    currentPhase: state.currentPhase,
    phaseStartedAt: new Date(state.phaseStartedAt),
    sessionStartedAt: new Date(state.sessionStartedAt),
    expiresAt,
    stateJson: state as unknown as Record<string, unknown>,
    isTestSession: Boolean(state.singleTest),
  });
}

/** Persist an updated session state.  Only the mutable fields are updated. */
// NOTE (C2, 2026-08-31): this is read-modify-write on the whole state_json
// blob with no version/etag check — two concurrent mutations on the same
// session can lost-update each other's fields. Callers mitigate by merging
// only owned fields after a fresh read (see POST /topics), or by using
// `updateSessionAtomic` below for non-idempotent appends (see the W3 opt-out
// route). MiniScript V2 added
// three more mutation routes (present-evidence, confirm-read, advance-ceremony)
// on this primitive; the blast radius stays acceptable at 4–6 players because
// every mutation is guarded by an idempotency window or a self-healing gate:
// duplicate presents collapse to the existing entry, confirm-read rewrites the
// same timestamp, ceremony beats clamp at MINISCRIPT_CEREMONY_MAX_BEAT, and a
// lost ballot is re-cast on the client's next tap. If sessions ever grow
// beyond a single table or mutations become non-idempotent, add optimistic
// concurrency (state_version column) before extending this surface further.
//
// 2026-11-03 (P1): `expectedPhase` closes the highest-blast-radius case of that
// gap — phase advancement. Two concurrent /advance requests (same host on two
// devices) both pass the route's `currentPhase` check before either writes;
// both then re-run non-idempotent side effects (glow accrual for
// quip/mirror/miniscript/undercover has no banked marker, unlike auction).
// Passing the phase the caller validated against turns the write into a
// compare-and-swap on `current_phase`, so the loser persists nothing. Returns
// `false` when the row's phase no longer matches (or the row is gone).
export async function updateSession(
  socialSessionId: string,
  state: SocialSessionState,
  opts?: { expectedPhase?: SocialIcebreakerPhase },
): Promise<boolean> {
  const write = db.update(socialIcebreakerSessions).set({
    currentPhase: state.currentPhase,
    phaseStartedAt: new Date(state.phaseStartedAt),
    stateJson: state as unknown as Record<string, unknown>,
    updatedAt: new Date(),
  });

  if (opts?.expectedPhase) {
    const written = await write
      .where(
        and(
          eq(socialIcebreakerSessions.id, socialSessionId),
          eq(socialIcebreakerSessions.currentPhase, opts.expectedPhase),
        ),
      )
      .returning({ id: socialIcebreakerSessions.id });
    return written.length > 0;
  }

  await write.where(eq(socialIcebreakerSessions.id, socialSessionId));
  return true;
}

/** Outcome of `updateSessionAtomic`. */
export type UpdateSessionAtomicResult =
  | { outcome: 'updated'; state: SocialSessionState }
  | { outcome: 'aborted'; state: SocialSessionState }
  | { outcome: 'not_found' };

/**
 * Atomic read-modify-write on one session's `state_json`.
 *
 * The session row is locked (`SELECT … FOR UPDATE`) for the whole
 * read → mutate → write cycle, so two concurrent mutations on the same session
 * serialize instead of lost-updating each other. Use this for non-idempotent
 * appends that the plain `updateSession` read-modify-write cannot protect —
 * e.g. two players tapping opt-out simultaneously (W3 finding 2).
 *
 * The mutator runs synchronously on the freshly-read state. Return `false` to
 * abort the write (e.g. the phase changed between the route's validation and the
 * lock); the read state is still returned so the caller can report the conflict.
 */
export async function updateSessionAtomic(
  socialSessionId: string,
  mutator: (state: SocialSessionState) => boolean | void,
  afterWrite?: (state: SocialSessionState, tx: any) => Promise<void> | void,
): Promise<UpdateSessionAtomicResult> {
  return db.transaction(async (tx: any) => {
    const [row] = await tx
      .select({
        stateJson: socialIcebreakerSessions.stateJson,
        expiresAt: socialIcebreakerSessions.expiresAt,
      })
      .from(socialIcebreakerSessions)
      .where(eq(socialIcebreakerSessions.id, socialSessionId))
      .limit(1)
      .for('update');

    if (!row) return { outcome: 'not_found' };

    const state = withExpiry(row.stateJson as SocialSessionState, row.expiresAt);
    if (mutator(state) === false) {
      return { outcome: 'aborted', state };
    }

    await tx
      .update(socialIcebreakerSessions)
      .set({
        currentPhase: state.currentPhase,
        phaseStartedAt: new Date(state.phaseStartedAt),
        stateJson: state as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(socialIcebreakerSessions.id, socialSessionId));

    // Optional same-transaction side facts (e.g. M1 agent_commit episode).
    // Kept inside the row lock so state and episode can never diverge.
    if (afterWrite) await afterWrite(state, tx);

    return { outcome: 'updated', state };
  });
}

// ---------------------------------------------------------------------------
// Host resilience — atomic host transfer & host-removal recovery (W1)
// ---------------------------------------------------------------------------

export type TransferHostOutcome =
  | { outcome: 'transferred'; state: SocialSessionState }
  | { outcome: 'already_host'; state: SocialSessionState }
  | { outcome: 'conflict'; currentHostUserId: string | null }
  /** The host's heartbeat advanced after the caller's eligibility read. */
  | { outcome: 'host_active'; currentHostUserId: string | null; hostLastSeenAt: Date | null }
  | { outcome: 'not_found' };

/**
 * Atomically move the host role to another participant.
 *
 * Both `social_icebreaker_sessions.host_user_id` (column) and
 * `state_json.hostUserId` (the value `isHostAuthorized` reads) are updated
 * inside one row-locked transaction, so concurrent claims cannot interleave
 * and leave the two sources of truth diverged.
 *
 * Pass `expectedHostUserId` for a compare-and-swap claim (user-initiated,
 * must still be the host observed by the route). Omit it for an admin
 * override that intentionally ignores the current host.
 *
 * Pass `expectedHostLastSeenAtMs` for a silence-based claim: inside the same
 * row-locked transaction the host's participant row is re-read and the transfer
 * is rejected as `host_active` when the heartbeat is newer than the value the
 * caller observed. This closes the TOCTOU window between the route's grace
 * check and the CAS, so a host who heartbeats mid-claim cannot be deposed.
 * Pass `null` when the host had no participant row at observation time.
 *
 * Idempotent: re-claiming while already host returns `already_host`.
 */
export async function transferHost(
  socialSessionId: string,
  newHostUserId: string,
  newHostDisplayName: string,
  expectedHostUserId?: string,
  expectedHostLastSeenAtMs?: number | null,
): Promise<TransferHostOutcome> {
  return db.transaction(async (tx: any) => {
    const [row] = await tx
      .select({
        stateJson: socialIcebreakerSessions.stateJson,
        hostUserId: socialIcebreakerSessions.hostUserId,
      })
      .from(socialIcebreakerSessions)
      .where(eq(socialIcebreakerSessions.id, socialSessionId))
      .limit(1)
      .for('update');

    if (!row) return { outcome: 'not_found' };

    const state = row.stateJson as SocialSessionState;
    const currentHostUserId = state.hostUserId ?? row.hostUserId ?? null;

    // Idempotent no-op: caller already holds the role.
    if (currentHostUserId === newHostUserId) {
      return { outcome: 'already_host', state };
    }

    // Compare-and-swap: a concurrent claimer moved the host first.
    if (expectedHostUserId !== undefined && currentHostUserId !== expectedHostUserId) {
      return { outcome: 'conflict', currentHostUserId };
    }

    // TOCTOU re-verify: the route measured host silence BEFORE entering this
    // transaction. Re-read the host's heartbeat under the session row lock and
    // refuse if it advanced, so a host who was briefly silent but heartbeated
    // between the check and the claim is never deposed while active.
    if (expectedHostLastSeenAtMs !== undefined && currentHostUserId) {
      const hostRows = await tx
        .select({ lastSeenAt: socialIcebreakerParticipants.lastSeenAt })
        .from(socialIcebreakerParticipants)
        .where(
          and(
            eq(socialIcebreakerParticipants.socialSessionId, socialSessionId),
            eq(socialIcebreakerParticipants.userId, currentHostUserId),
          ),
        )
        .limit(1)
        .for('update');

      const currentHostLastSeenAt = hostRows[0]?.lastSeenAt
        ? new Date(hostRows[0].lastSeenAt)
        : null;
      const currentHostLastSeenMs = currentHostLastSeenAt ? currentHostLastSeenAt.getTime() : null;

      const hostHeartbeatAdvanced =
        expectedHostLastSeenAtMs === null
          ? currentHostLastSeenMs !== null
          : currentHostLastSeenMs !== null && currentHostLastSeenMs > expectedHostLastSeenAtMs;

      if (hostHeartbeatAdvanced) {
        return {
          outcome: 'host_active',
          currentHostUserId,
          hostLastSeenAt: currentHostLastSeenAt,
        };
      }
    }

    state.hostUserId = newHostUserId;
    state.hostDisplayName = newHostDisplayName;

    await tx
      .update(socialIcebreakerSessions)
      .set({
        hostUserId: newHostUserId,
        hostDisplayName: newHostDisplayName,
        stateJson: state as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(socialIcebreakerSessions.id, socialSessionId));

    return { outcome: 'transferred', state };
  });
}

/**
 * Recover every session hosted by a user whose account is being deleted or
 * banned. Must run inside the caller's transaction (before the departing
 * user's participant row is removed).
 *
 * For each hosted session:
 *  - if another participant remains, reassign the host to the most recently
 *    seen one (session is recovered in place);
 *  - otherwise tombstone it — keep the row so the session is not hard-deleted,
 *    but move it to `recap` so a dead mid-phase room cannot freeze.
 */
export async function reassignOrTombstoneHostedSessions(
  tx: any,
  hostUserId: string,
): Promise<{
  reassigned: Array<{ sessionId: string; newHostUserId: string }>;
  tombstoned: string[];
}> {
  const rows = await tx
    .select({
      id: socialIcebreakerSessions.id,
      stateJson: socialIcebreakerSessions.stateJson,
      expiresAt: socialIcebreakerSessions.expiresAt,
    })
    .from(socialIcebreakerSessions)
    .where(eq(socialIcebreakerSessions.hostUserId, hostUserId))
    .for('update');

  const reassigned: Array<{ sessionId: string; newHostUserId: string }> = [];
  const tombstoned: string[] = [];
  const now = new Date();

  for (const row of rows) {
    const state = row.stateJson as SocialSessionState;

    const candidates: Array<{
      userId: string;
      displayName: string;
      lastSeenAt: Date;
      isTestBot: boolean;
    }> = await tx
      .select({
        userId: socialIcebreakerParticipants.userId,
        displayName: socialIcebreakerParticipants.displayName,
        lastSeenAt: socialIcebreakerParticipants.lastSeenAt,
        isTestBot: socialIcebreakerParticipants.isTestBot,
      })
      .from(socialIcebreakerParticipants)
      .where(
        and(
          eq(socialIcebreakerParticipants.socialSessionId, row.id),
          ne(socialIcebreakerParticipants.userId, hostUserId),
          // Never hand the host role to a simulated bot. A single-test
          // tester+bots session must tombstone rather than let a bot host a
          // live room with no human able to advance it.
          eq(socialIcebreakerParticipants.isTestBot, false),
        ),
      );

    // Defense in depth: the query already excludes bots; re-filter so a future
    // query change (or a test double) cannot silently reintroduce a bot host.
    const humanCandidates = candidates.filter((candidate) => !candidate.isTestBot);

    if (humanCandidates.length > 0) {
      humanCandidates.sort(
        (left, right) => new Date(right.lastSeenAt).getTime() - new Date(left.lastSeenAt).getTime(),
      );
      const next = humanCandidates[0];
      state.hostUserId = next.userId;
      state.hostDisplayName = next.displayName;
      await tx
        .update(socialIcebreakerSessions)
        .set({
          hostUserId: next.userId,
          hostDisplayName: next.displayName,
          stateJson: state as unknown as Record<string, unknown>,
          updatedAt: now,
        })
        .where(eq(socialIcebreakerSessions.id, row.id));
      reassigned.push({ sessionId: row.id, newHostUserId: next.userId });
      continue;
    }

    // No one left to hand the room to. Keep the row (never hard-delete live
    // sessions) but end it so it is recoverable as history, not a frozen room.
    const live = new Date(row.expiresAt).getTime() > now.getTime();
    if (live && state.currentPhase !== 'recap') {
      state.interruptedAtPhase = state.currentPhase;
      state.endedEarlyAt = state.endedEarlyAt ?? now.toISOString();
      state.currentPhase = 'recap';
      state.phaseStartedAt = now.getTime();
      state.autoAdvanceEnabled = false;
      await tx
        .update(socialIcebreakerSessions)
        .set({
          currentPhase: 'recap',
          phaseStartedAt: now,
          stateJson: state as unknown as Record<string, unknown>,
          updatedAt: now,
        })
        .where(eq(socialIcebreakerSessions.id, row.id));
    }
    tombstoned.push(row.id);
  }

  return { reassigned, tombstoned };
}

// ---------------------------------------------------------------------------
// Participant roster & presence
// ---------------------------------------------------------------------------

/**
 * Record a participant joining (or re-joining) the session.
 * Upserts the row and bumps `lastSeenAt` to now.
 */
export async function upsertParticipant(
  socialSessionId: string,
  userId: string,
  displayName: string,
  isTestBot = false,
): Promise<void> {
  const now = new Date();
  await db
    .insert(socialIcebreakerParticipants)
    .values({ socialSessionId, userId, displayName, isTestBot, lastSeenAt: now })
    .onConflictDoUpdate({
      target: [
        socialIcebreakerParticipants.socialSessionId,
        socialIcebreakerParticipants.userId,
      ],
      set: { displayName, isTestBot, lastSeenAt: now },
    });
}

/**
 * W8 (AC-W8.1): sliding TTL — extend a LIVE session's expiry on activity.
 *
 * Returns true when a live session was renewed. Expired/tombstoned sessions are
 * deliberately NOT revived (a late heartbeat must never resurrect a swept
 * session into a fresh-looking room).
 */
export async function renewSessionTtl(
  socialSessionId: string,
  nowMs: number = Date.now(),
): Promise<boolean> {
  const now = new Date(nowMs);
  const updated = await db
    .update(socialIcebreakerSessions)
    .set({ expiresAt: new Date(nowMs + SESSION_TTL_MS), updatedAt: now })
    .where(
      and(
        eq(socialIcebreakerSessions.id, socialSessionId),
        gt(socialIcebreakerSessions.expiresAt, now),
      ),
    )
    .returning({ id: socialIcebreakerSessions.id });
  return updated.length > 0;
}

/** Bump lastSeenAt for presence tracking (call from heartbeat endpoint).
 *  Throttled in-memory: presence granularity is 30s, so writes within 10s
 *  are redundant. The 3s client poll would otherwise produce one UPDATE per
 *  user per poll (~7K writes/session/hour before buildClientState costs). */
const HEARTBEAT_WRITE_INTERVAL_MS = 10_000;
const lastHeartbeatWrite = new Map<string, number>();

export async function heartbeat(
  socialSessionId: string,
  userId: string,
): Promise<void> {
  const key = `${socialSessionId}:${userId}`;
  const last = lastHeartbeatWrite.get(key) ?? 0;
  const now = Date.now();
  if (now - last < HEARTBEAT_WRITE_INTERVAL_MS) return;
  lastHeartbeatWrite.set(key, now);
  // Bound the map: a session roster is small, but sweep stale keys hourly.
  if (lastHeartbeatWrite.size > 10_000) lastHeartbeatWrite.clear();
  await db
    .update(socialIcebreakerParticipants)
    .set({ lastSeenAt: new Date() })
    .where(
      and(
        eq(socialIcebreakerParticipants.socialSessionId, socialSessionId),
        eq(socialIcebreakerParticipants.userId, userId),
      ),
    );
  // W8 (AC-W8.1): slide the session TTL on the same throttle as presence so a
  // long dinner never expires mid-event. Guarded to LIVE sessions only.
  await renewSessionTtl(socialSessionId, now);
}

/** Total number of users who have ever joined this session (roster size). */
export async function getRosterCount(socialSessionId: string): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(socialIcebreakerParticipants)
    .where(eq(socialIcebreakerParticipants.socialSessionId, socialSessionId));
  return rows[0]?.count ?? 0;
}

/**
 * Number of participants who have been seen within `thresholdMs` milliseconds.
 * Defaults to PRESENCE_THRESHOLD_MS (30 s).
 */
export async function getActiveParticipantCount(
  socialSessionId: string,
  thresholdMs: number = PRESENCE_THRESHOLD_MS,
): Promise<number> {
  const since = new Date(Date.now() - thresholdMs);
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(socialIcebreakerParticipants)
    .where(
      and(
        eq(socialIcebreakerParticipants.socialSessionId, socialSessionId),
        gte(socialIcebreakerParticipants.lastSeenAt, since),
      ),
    );
  return rows[0]?.count ?? 0;
}

/**
 * Retrieve a participant row for rejoin/name-preservation logic.
 *
 * `isTestBot` rides along on the same query so host-transfer callers can refuse
 * to promote a simulated bot (a bot never advances a phase, so promoting one
 * freezes the table). Same row, no extra round trip.
 */
export async function getParticipant(
  socialSessionId: string,
  userId: string,
): Promise<{ displayName: string; isTestBot: boolean } | null> {
  const rows = await db
    .select({
      displayName: socialIcebreakerParticipants.displayName,
      isTestBot: socialIcebreakerParticipants.isTestBot,
    })
    .from(socialIcebreakerParticipants)
    .where(
      and(
        eq(socialIcebreakerParticipants.socialSessionId, socialSessionId),
        eq(socialIcebreakerParticipants.userId, userId),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}

/**
 * Latest heartbeat for a participant, used by the host-claim grace check.
 * Returns null when the user has never joined the session roster.
 */
export async function getParticipantLastSeenAt(
  socialSessionId: string,
  userId: string,
): Promise<Date | null> {
  const rows = await db
    .select({ lastSeenAt: socialIcebreakerParticipants.lastSeenAt })
    .from(socialIcebreakerParticipants)
    .where(
      and(
        eq(socialIcebreakerParticipants.socialSessionId, socialSessionId),
        eq(socialIcebreakerParticipants.userId, userId),
      ),
    )
    .limit(1);

  return rows[0]?.lastSeenAt ?? null;
}

/** Cap for untrusted interest JSON; effectively the full taxonomy (60 labels). */
const ROSTER_INTEREST_LABEL_LIMIT = 64;

/**
 * Extract all declared interest labels from a `user_interests` row. Prefers
 * the user's level-3 `topPriorities`, then fills from `selections` ordered by
 * heat (deterministic tie-break on label). The previous limit of 5 truncated
 * *before* the group intersection, so a broadly shared low-heat label could
 * be lost behind one member's private ranking. Intersection/selection now
 * happens at the deck layer (`icebreakerRosterSignals`), not in this read.
 */
export function extractRosterInterestLabels(
  selections: unknown,
  topPriorities: unknown,
  limit = ROSTER_INTEREST_LABEL_LIMIT,
): string[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  const push = (value: unknown) => {
    if (typeof value !== 'string') return;
    const label = value.trim();
    if (!label || seen.has(label)) return;
    seen.add(label);
    labels.push(label);
  };

  if (Array.isArray(topPriorities)) {
    for (const item of topPriorities) {
      if (item && typeof item === 'object') push((item as { label?: unknown }).label);
    }
  }

  const rows = Array.isArray(selections) ? [...selections] : [];
  rows.sort((a, b) => {
    const heatA = Number((a as { heat?: unknown })?.heat ?? 0);
    const heatB = Number((b as { heat?: unknown })?.heat ?? 0);
    if (heatB !== heatA) return heatB - heatA;
    const labelA = String((a as { label?: unknown })?.label ?? '');
    const labelB = String((b as { label?: unknown })?.label ?? '');
    return labelA.localeCompare(labelB);
  });
  for (const item of rows) {
    if (item && typeof item === 'object') push((item as { label?: unknown }).label);
  }

  return labels.slice(0, limit);
}

/**
 * Batch-load top interest labels for a set of users (one query, no N+1) to
 * seed matching-aware prompts. Only called when the matching-aware flag is on.
 */
export async function preloadRosterInterestLabels(
  userIds: string[],
): Promise<Map<string, string[]>> {
  const cache = new Map<string, string[]>();
  if (userIds.length === 0) return cache;

  const rows = await db
    .select({
      userId: userInterests.userId,
      selections: userInterests.selections,
      topPriorities: userInterests.topPriorities,
    })
    .from(userInterests)
    .where(inArray(userInterests.userId, userIds));

  for (const row of rows) {
    const labels = extractRosterInterestLabels(row.selections, row.topPriorities);
    if (labels.length > 0) cache.set(row.userId, labels);
  }
  return cache;
}

export async function listParticipants(
  socialSessionId: string,
  thresholdMs: number = PRESENCE_THRESHOLD_MS,
): Promise<SocialSessionParticipantSummary[]> {
  const rows = await db
    .select({
      userId: socialIcebreakerParticipants.userId,
      displayName: socialIcebreakerParticipants.displayName,
      joinedAt: socialIcebreakerParticipants.joinedAt,
      lastSeenAt: socialIcebreakerParticipants.lastSeenAt,
      isTestBot: socialIcebreakerParticipants.isTestBot,
      archetype: users.archetype,
      primaryArchetype: users.primaryArchetype,
      industryNicheLabel: users.industryNicheLabel,
      birthdate: users.birthdate,
      currentCity: users.currentCity,
      vibeVector: users.vibeVector,
      gender: users.gender,
      educationLevel: users.educationLevel,
      lifeStage: users.lifeStage,
      bio: users.bio,
      tableVibePreference: users.tableVibePreference,
    })
    .from(socialIcebreakerParticipants)
    .leftJoin(users, eq(socialIcebreakerParticipants.userId, users.id))
    .where(eq(socialIcebreakerParticipants.socialSessionId, socialSessionId));

  // W5 (gm-debrief): matching-aware interest hooks, behind the kill switch.
  // Flag off → no extra query and the participant projection is unchanged.
  let interestLabelsByUser = new Map<string, string[]>();
  if (rows.length > 0) {
    const matchingAware = await getFeatureFlag('icebreakerMatchingAwareEnabled', true);
    if (matchingAware) {
      interestLabelsByUser = await preloadRosterInterestLabels(
        rows.map((r: (typeof rows)[number]) => r.userId),
      ).catch((error) => {
        logger.warn('[SocialIcebreaker] roster interest preload failed; continuing without', {
          socialSessionId,
          error: error instanceof Error ? error.message : String(error),
        });
        return new Map<string, string[]>();
      });
    }
  }

  const cutoff = Date.now() - thresholdMs;

  return rows
    .sort(
      (left: (typeof rows)[number], right: (typeof rows)[number]) =>
        left.joinedAt.getTime() - right.joinedAt.getTime(),
    )
    .map((participant: (typeof rows)[number]) => {
      const interests = interestLabelsByUser.get(participant.userId);
      return {
        userId: participant.userId,
        displayName: participant.displayName,
        joinedAt: participant.joinedAt.toISOString(),
        lastSeenAt: participant.lastSeenAt.toISOString(),
        isActive: participant.lastSeenAt.getTime() >= cutoff,
        isTestBot: participant.isTestBot,
        archetype: participant.archetype ?? undefined,
        primaryArchetype: participant.primaryArchetype ?? undefined,
        profile: hasParticipantProfileSignal(participant) ? buildParticipantProfile(participant) : null,
        ...(interests ? { interests } : {}),
      };
    });
}

export function hasParticipantProfileSignal(row: Record<string, unknown>): boolean {
  return Boolean(
    row.archetype ||
      row.primaryArchetype ||
      row.industryNicheLabel ||
      row.birthdate ||
      row.currentCity ||
      row.vibeVector ||
      row.gender ||
      row.educationLevel ||
      row.lifeStage ||
      row.bio ||
      row.tableVibePreference,
  );
}

function buildParticipantProfile(row: Record<string, unknown>): NonNullable<SocialSessionParticipantSummary['profile']> {
  const vibeVector = typeof row.vibeVector === 'object' && row.vibeVector !== null
    ? row.vibeVector as Record<string, unknown>
    : null;
  const birthdate = row.birthdate instanceof Date ? row.birthdate : null;
  const age = birthdate
    ? new Date().getFullYear() - birthdate.getFullYear()
    : null;

  const stateLabel = vibeVector ? deriveStateLabel({
    extraversion: Number(vibeVector.energy ?? 0) * 100,
    positivity: Number(vibeVector.humor ?? 0) * 100,
    openness: Number(vibeVector.novelty ?? 0) * 100,
    affinity: Number(vibeVector.conversation_style ?? 0) * 100,
    emotionalStability: 50,
    conscientiousness: 50,
  }) : null;

  return {
    archetype: (row.archetype as string) ?? null,
    industryLabel: (row.industryNicheLabel as string) ?? null,
    age,
    city: (row.currentCity as string) ?? null,
    stateLabel,
    gender: (row.gender as string) ?? null,
    educationLevel: (row.educationLevel as string) ?? null,
    lifeStage: (row.lifeStage as string) ?? null,
    bio: (row.bio as string) ?? null,
    tableVibePreference: (row.tableVibePreference as string) ?? null,
  };
}

/** Derive social state label from vibeVector-style scores. Simplified version — full logic in xiaoyueAnalysisService. */
function deriveStateLabel(scores: {
  extraversion: number; positivity: number; openness: number; affinity: number; emotionalStability: number; conscientiousness: number;
}): string {
  if (scores.extraversion >= 72 && scores.positivity >= 70) return '快热带动型';
  if (scores.emotionalStability >= 72 && scores.conscientiousness >= 68) return '稳场推进型';
  if (scores.affinity >= 72 && scores.positivity >= 66) return '熟了更有火花型';
  if (scores.openness >= 74 && scores.extraversion >= 58) return '灵感破冰型';
  if (scores.extraversion <= 46 && scores.openness >= 62) return '慢热深聊型';
  if (scores.extraversion <= 46 && scores.emotionalStability >= 62) return '低耗观察型';
  return '局内升温型';
}

// ---------------------------------------------------------------------------
// Lie-truth storage (server-only; never returned to clients)
// ---------------------------------------------------------------------------

/** Persist or replace the server-only lie-truth statements for a player. */
export async function setLieTruths(
  socialSessionId: string,
  userId: string,
  statements: Array<{ index: number; text: string; isLie: boolean; is_ai?: boolean; source_tag?: string | null }>,
): Promise<void> {
  const now = new Date();
  const hasAiStatement = statements.some((s) => s.is_ai === true);
  const userTags = statements
    .filter((s) => s.source_tag)
    .map((s) => s.source_tag!)
    .join(',');
  await db
    .insert(socialIcebreakerLieTruths)
    .values({
      socialSessionId,
      userId,
      statementsJson: statements,
      isAi: hasAiStatement,
      sourceTag: userTags || null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        socialIcebreakerLieTruths.socialSessionId,
        socialIcebreakerLieTruths.userId,
      ],
      set: {
        statementsJson: statements,
        isAi: hasAiStatement,
        sourceTag: userTags || null,
        updatedAt: now,
      },
    });
}

/**
 * Retrieve the server-only lie-truth statements for a specific player.
 * Returns null if not found.
 */
export async function getLieTruths(
  socialSessionId: string,
  userId: string,
): Promise<Array<{ index: number; text: string; isLie: boolean; is_ai?: boolean; source_tag?: string | null }> | null> {
  const rows = await db
    .select({ statementsJson: socialIcebreakerLieTruths.statementsJson })
    .from(socialIcebreakerLieTruths)
    .where(
      and(
        eq(socialIcebreakerLieTruths.socialSessionId, socialSessionId),
        eq(socialIcebreakerLieTruths.userId, userId),
      ),
    )
    .limit(1);
  return rows[0]?.statementsJson ?? null;
}

/**
 * Retrieve all lie-truth entries for a session (used in recap/medal computation).
 * Returns a Map of userId → statements with isLie.
 */
export async function loadSessionLieTruths(
  socialSessionId: string,
): Promise<Map<string, Array<{ index: number; text: string; isLie: boolean; is_ai?: boolean; source_tag?: string | null }>>> {
  const rows = await db
    .select({
      userId: socialIcebreakerLieTruths.userId,
      statementsJson: socialIcebreakerLieTruths.statementsJson,
    })
    .from(socialIcebreakerLieTruths)
    .where(eq(socialIcebreakerLieTruths.socialSessionId, socialSessionId));

  const result = new Map<string, Array<{ index: number; text: string; isLie: boolean; is_ai?: boolean; source_tag?: string | null }>>();
  for (const row of rows) {
    result.set(row.userId, row.statementsJson);
  }
  return result;
}

// ---------------------------------------------------------------------------
// MiniScript secrets storage (server-only; never returned to clients)
// ---------------------------------------------------------------------------

export interface MiniScriptSecrets {
  solution: MiniScriptSolution;
  playerKnowledge: MiniScriptPlayerKnowledge[];
  redHerrings: MiniScriptRedHerring[];
  deductionChain: MiniScriptDeductionChain[];
  allClues: MiniScriptClue[];
  /** The narrative resolution summary is stored server-only until the host
   *  reveals the solution, then copied back into the public framework's ending. */
  resolutionSummary?: string;
  /** evidenceId → (roleSlot → reactionText). Server-only lookup table for the
   *  present-evidence flow; never shipped inside client framework payloads. */
  evidenceReactions?: Record<string, Record<string, string>>;
  /** V2 P2: 0-based index into the public motiveOptions marking the true
   *  motive. Resolved at story generate/select time via
   *  resolveCorrectMotiveIndex; null/absent = framework has no motive round
   *  (degrades to the single-step vote). Server-only. */
  correctMotiveIndex?: number | null;
}

export async function setMiniScriptSecrets(
  socialSessionId: string,
  secrets: MiniScriptSecrets,
): Promise<void> {
  await db
    .insert(socialIcebreakerMiniscriptSecrets)
    .values({
      socialSessionId,
      secretsJson: JSON.stringify(secrets),
      createdAt: new Date(),
    })
    .onConflictDoUpdate({
      target: socialIcebreakerMiniscriptSecrets.socialSessionId,
      set: { secretsJson: JSON.stringify(secrets) },
    });
}

export async function getMiniScriptSecrets(
  socialSessionId: string,
): Promise<MiniScriptSecrets | null> {
  const rows = await db
    .select({ secretsJson: socialIcebreakerMiniscriptSecrets.secretsJson })
    .from(socialIcebreakerMiniscriptSecrets)
    .where(eq(socialIcebreakerMiniscriptSecrets.socialSessionId, socialSessionId))
    .limit(1);

  if (!rows[0]?.secretsJson) return null;
  try {
    return JSON.parse(rows[0].secretsJson) as MiniScriptSecrets;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// TTL sweep (run periodically from route module)
// ---------------------------------------------------------------------------

/**
 * W8 (AC-W8.1): tombstone sessions whose `expiresAt` has passed instead of
 * hard-deleting them, so a post-sweep read reports `expired: true` (410) and a
 * returning client is never silently given a fresh session. Tombstones older
 * than `SESSION_EXPIRED_TOMBSTONE_RETENTION_MS` are purged (storage bound), and
 * expired participants are deleted (presence is meaningless once expired).
 *
 * Idempotent: the marker guard makes re-running against an already-tombstoned
 * row a no-op.
 */
export async function sweepExpiredSessions(): Promise<void> {
  const now = new Date();
  const retentionCutoff = new Date(now.getTime() - SESSION_EXPIRED_TOMBSTONE_RETENTION_MS);

  // Wave 5 T-2 (G3 recap-dwell leg): sessions expiring while in recap get a
  // terminal recap phase-metric row BEFORE tombstoning (the purge below
  // cascade-deletes metric children, so this is the only chance). Fail-open:
  // telemetry must never break housekeeping — a failure logs and the sweep
  // proceeds unchanged.
  try {
    const recapRows = await recordRecapDwellForExpiringSessions(now);
    if (recapRows > 0) {
      logger.info('[PhaseMetrics] recap dwell recorded for expiring sessions', {
        component: 'social_icebreaker_ttl_sweep',
        rowsWritten: recapRows,
      });
    }
  } catch (error) {
    logger.warn('[PhaseMetrics] recap dwell sweep write failed; continuing sweep', {
      component: 'social_icebreaker_ttl_sweep',
      error: error instanceof Error ? error.message : String(error),
    });
  }

  // 活动回顾 snapshot (2026-12-07, spec
  // docs/design/2026-12-07-event-recap-snapshot-spec.md): the recap artifact
  // only lives in `state_json` and the tombstone below destroys it. This is the
  // one seam where it still exists, so it is lifted into
  // `event_recap_snapshots` before the purge. Same fail-open discipline as the
  // metric above — a snapshot failure logs and must never block housekeeping.
  // Idempotent by `pool_group_id`, so a repeated sweep writes nothing.
  try {
    const snapshotsWritten = await captureEventRecapSnapshotsForExpiringSessions(now);
    if (snapshotsWritten > 0) {
      logger.info('[EventRecap] recap snapshots captured before tombstone', {
        component: 'social_icebreaker_ttl_sweep',
        rowsWritten: snapshotsWritten,
      });
    }
  } catch (error) {
    logger.warn('[EventRecap] recap snapshot capture failed; continuing sweep', {
      component: 'social_icebreaker_ttl_sweep',
      failOpen: true,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  await db.transaction(async (tx: any) => {
    // 1) Tombstone expired live sessions (idempotent marker guard).
    await tx
      .update(socialIcebreakerSessions)
      .set({ stateJson: { [SESSION_EXPIRED_MARKER]: true }, updatedAt: now })
      .where(
        and(
          lt(socialIcebreakerSessions.expiresAt, now),
          sql`${socialIcebreakerSessions.stateJson} ->> ${SESSION_EXPIRED_MARKER} IS DISTINCT FROM 'true'`,
        ),
      );

    // 2) Drop presence rows for expired sessions (they can never be read again).
    await tx.delete(socialIcebreakerParticipants).where(
      inArray(
        socialIcebreakerParticipants.socialSessionId,
        tx
          .select({ id: socialIcebreakerSessions.id })
          .from(socialIcebreakerSessions)
          .where(lt(socialIcebreakerSessions.expiresAt, now)),
      ),
    );

    // 3) Purge tombstones past the retention window (cascade removes children).
    await tx
      .delete(socialIcebreakerSessions)
      .where(
        and(
          lt(socialIcebreakerSessions.expiresAt, retentionCutoff),
          sql`${socialIcebreakerSessions.stateJson} ->> ${SESSION_EXPIRED_MARKER} = 'true'`,
        ),
      );
  });
}

// ---------------------------------------------------------------------------
// Phase metrics (Q2 pilot instrumentation)
// ---------------------------------------------------------------------------

export async function savePhaseMetric(
  socialSessionId: string,
  phase: string,
  metric: {
    dwellTimeMs?: number;
    startedAt?: Date;
    endedAt?: Date;
    participantCount?: number;
    actionCount?: number;
  },
): Promise<void> {
  await db
    .insert(socialIcebreakerPhaseMetrics)
    .values({
      socialSessionId,
      phase,
      dwellTimeMs: metric.dwellTimeMs ?? null,
      startedAt: metric.startedAt ?? null,
      endedAt: metric.endedAt ?? null,
      participantCount: metric.participantCount ?? null,
      actionCount: metric.actionCount ?? null,
    })
    .onConflictDoUpdate({
      target: [socialIcebreakerPhaseMetrics.socialSessionId, socialIcebreakerPhaseMetrics.phase],
      set: {
        dwellTimeMs: metric.dwellTimeMs ?? null,
        startedAt: metric.startedAt ?? null,
        endedAt: metric.endedAt ?? null,
        participantCount: metric.participantCount ?? null,
        actionCount: metric.actionCount ?? null,
      },
    });
}

/** Get per-phase metrics for a session. */
export async function getPhaseMetrics(
  socialSessionId: string,
): Promise<Array<{ phase: string; avgDwellTimeMs: number | null; totalActions: number | null }>> {
  const rows = await db
    .select({
      phase: socialIcebreakerPhaseMetrics.phase,
      avgDwellTimeMs: sql<string | null>`avg(${socialIcebreakerPhaseMetrics.dwellTimeMs})`,
      totalActions: sql<string | null>`sum(${socialIcebreakerPhaseMetrics.actionCount})`,
    })
    .from(socialIcebreakerPhaseMetrics)
    .where(eq(socialIcebreakerPhaseMetrics.socialSessionId, socialSessionId))
    .groupBy(socialIcebreakerPhaseMetrics.phase);

  return rows.map((r: { phase: string; avgDwellTimeMs: string | null; totalActions: string | null }) => ({
    phase: r.phase,
    avgDwellTimeMs: r.avgDwellTimeMs ? Math.round(parseFloat(r.avgDwellTimeMs)) : null,
    totalActions: r.totalActions ? parseInt(r.totalActions, 10) : null,
  }));
}

// ---------------------------------------------------------------------------
// Recap dwell on session termination (Wave 5 T-2, release-train §2-f G3-b)
// ---------------------------------------------------------------------------

/**
 * `savePhaseMetric` only fires when LEAVING a phase via `transitionPhase`;
 * recap is terminal and has no outgoing transition, so without these helpers
 * the recap dwell leg of launch gate G3 has no data source.
 *
 * Dwell 口径 (kept deliberately simple and honest): the recap AVAILABILITY
 * window — `terminatedAt − state.phaseStartedAt` where phaseStartedAt is the
 * moment the session entered recap and terminatedAt is the moment the
 * session closed (TTL `expiresAt` on the sweep path; wall-clock now on the
 * force-end path). This measures "recap was the live phase for this long",
 * NOT active viewing time; the §2-d baseline SQL compares like-for-like.
 *
 * Idempotency: `idx_phase_metrics_session_phase` (unique session+phase)
 * + `onConflictDoNothing` — the first termination write wins; a later sweep
 * after a force-end (or a repeated sweep) never overwrites or duplicates.
 */

/** Minimum recap dwell worth persisting — mirrors the transitionPhase floor. */
export const RECAP_DWELL_MIN_MS = 1000;

/** Pure dwell computation: null when the row should be skipped. */
export function computeRecapDwellMs(
  phaseStartedAtMs: number | null | undefined,
  terminatedAtMs: number,
): number | null {
  if (typeof phaseStartedAtMs !== 'number' || !Number.isFinite(phaseStartedAtMs)) return null;
  const dwell = terminatedAtMs - phaseStartedAtMs;
  if (dwell < RECAP_DWELL_MIN_MS) return null;
  return dwell;
}

/**
 * Write the terminal recap-phase metric for one session. First write wins
 * (onConflictDoNothing on the session+phase unique index).
 */
export async function recordRecapDwellMetric(
  socialSessionId: string,
  metric: {
    dwellTimeMs: number;
    startedAt: Date;
    endedAt: Date;
    participantCount?: number;
  },
): Promise<void> {
  await db
    .insert(socialIcebreakerPhaseMetrics)
    .values({
      socialSessionId,
      phase: 'recap',
      dwellTimeMs: metric.dwellTimeMs,
      startedAt: metric.startedAt,
      endedAt: metric.endedAt,
      participantCount: metric.participantCount ?? null,
    })
    .onConflictDoNothing({
      target: [socialIcebreakerPhaseMetrics.socialSessionId, socialIcebreakerPhaseMetrics.phase],
    });
}

/**
 * Sweep path: sessions expiring while sitting in recap get their terminal
 * recap dwell row before tombstoning. Termination time is the session's own
 * `expiresAt` (the moment it became unavailable), not the sweep run time.
 * Returns the number of rows written.
 */
export async function recordRecapDwellForExpiringSessions(now: Date): Promise<number> {
  const rows = await db
    .select({
      id: socialIcebreakerSessions.id,
      expiresAt: socialIcebreakerSessions.expiresAt,
      phaseStartedAtMs: sql<string | null>`(${socialIcebreakerSessions.stateJson} ->> 'phaseStartedAt')`,
      playerCount: sql<string | null>`(${socialIcebreakerSessions.stateJson} ->> 'playerCount')`,
    })
    .from(socialIcebreakerSessions)
    .where(
      and(
        lt(socialIcebreakerSessions.expiresAt, now),
        sql`${socialIcebreakerSessions.stateJson} ->> ${SESSION_EXPIRED_MARKER} IS DISTINCT FROM 'true'`,
        sql`${socialIcebreakerSessions.stateJson} ->> 'currentPhase' = 'recap'`,
      ),
    );

  const values = rows.flatMap((row: {
    id: string;
    expiresAt: Date;
    phaseStartedAtMs: string | null;
    playerCount: string | null;
  }) => {
    const phaseStartedAtMs = row.phaseStartedAtMs ? Number(row.phaseStartedAtMs) : null;
    const dwellTimeMs = computeRecapDwellMs(phaseStartedAtMs, row.expiresAt.getTime());
    if (dwellTimeMs === null || phaseStartedAtMs === null) return [];
    const playerCount = row.playerCount ? Number(row.playerCount) : NaN;
    return [{
      socialSessionId: row.id,
      phase: 'recap',
      dwellTimeMs,
      startedAt: new Date(phaseStartedAtMs),
      endedAt: row.expiresAt,
      participantCount: Number.isFinite(playerCount) ? playerCount : null,
    }];
  });

  if (values.length === 0) return 0;

  await db
    .insert(socialIcebreakerPhaseMetrics)
    .values(values)
    .onConflictDoNothing({
      target: [socialIcebreakerPhaseMetrics.socialSessionId, socialIcebreakerPhaseMetrics.phase],
    });
  return values.length;
}

/**
 * Sweep path: lift the recap artifact out of every expiring session that
 * produced one into `event_recap_snapshots`, immediately before the tombstone
 * destroys `state_json` (2026-12-07, spec
 * `docs/design/2026-12-07-event-recap-snapshot-spec.md`).
 *
 * This is NOT the pool completion sweep (T+3h): the icebreaker session is
 * still alive then and the recap has not been generated yet. The last moment
 * the artifact exists is here.
 *
 * Honest boundary: only sessions that reached the recap phase carry
 * `recapSnapshot.recapSummary`; a session with no recap writes no row. Only
 * real pool-group sessions carry `poolGroupContext`, so blind-box, legacy and
 * single-test sessions are excluded — and test sessions are excluded again
 * explicitly, because a bot simulation must never surface a recap to a person.
 *
 * Idempotent: the insert conflicts on `pool_group_id` (one recap per table),
 * so a repeated sweep — or two replicas sweeping the same row — adds nothing.
 *
 * @returns number of rows actually inserted
 */
export async function captureEventRecapSnapshotsForExpiringSessions(now: Date): Promise<number> {
  const rows = await db
    .select({
      sessionId: socialIcebreakerSessions.id,
      stateJson: socialIcebreakerSessions.stateJson,
      // Canonical events.id of the table, when the group already has one.
      eventId: eventPoolGroups.eventId,
    })
    .from(socialIcebreakerSessions)
    .leftJoin(
      eventPoolGroups,
      sql`(${eventPoolGroups.id} = ((${socialIcebreakerSessions.stateJson} -> 'poolGroupContext') ->> 'eventPoolGroupId'))`,
    )
    .where(
      and(
        lt(socialIcebreakerSessions.expiresAt, now),
        eq(socialIcebreakerSessions.isTestSession, false),
        sql`${socialIcebreakerSessions.stateJson} ->> ${SESSION_EXPIRED_MARKER} IS DISTINCT FROM 'true'`,
        sql`(${socialIcebreakerSessions.stateJson} -> 'recapSnapshot') -> 'recapSummary' IS NOT NULL`,
        sql`(${socialIcebreakerSessions.stateJson} -> 'poolGroupContext') ->> 'eventPoolGroupId' IS NOT NULL`,
      ),
    );

  const inserts: EventRecapSnapshotInsert[] = [];
  for (const row of rows) {
    const content = extractEventRecapSnapshot(row.stateJson);
    const poolGroupId = readPoolGroupIdForRecap(row.stateJson);
    if (!content || !poolGroupId) continue;
    inserts.push({
      poolGroupId,
      eventId: row.eventId ?? null,
      sessionId: row.sessionId,
      content,
      capturedAt: now,
    });
  }

  return insertEventRecapSnapshots(inserts);
}

// ---------------------------------------------------------------------------
// Pulse checks
// ---------------------------------------------------------------------------

/** Save a per-phase pulse check rating (1-3). Idempotent per user+phase. */
export async function savePulseCheck(
  socialSessionId: string,
  userId: string,
  phase: string,
  rating: number,
): Promise<void> {
  await db
    .insert(socialIcebreakerPhasePulseChecks)
    .values({ socialSessionId, userId, phase, rating })
    .onConflictDoNothing({
      target: [
        socialIcebreakerPhasePulseChecks.socialSessionId,
        socialIcebreakerPhasePulseChecks.userId,
        socialIcebreakerPhasePulseChecks.phase,
      ],
    });
}

/** Get average pulse-check rating per phase for a session. */
export async function getPhaseRatings(
  socialSessionId: string,
): Promise<Array<{ phase: string; avgRating: number; count: number }>> {
  const rows = await db
    .select({
      phase: socialIcebreakerPhasePulseChecks.phase,
      avgRating: sql<string | null>`avg(${socialIcebreakerPhasePulseChecks.rating})`,
      count: sql<string | null>`count(*)`,
    })
    .from(socialIcebreakerPhasePulseChecks)
    .where(eq(socialIcebreakerPhasePulseChecks.socialSessionId, socialSessionId))
    .groupBy(socialIcebreakerPhasePulseChecks.phase);

  return rows.map((r: { phase: string; avgRating: string | null; count: string | null }) => ({
    phase: r.phase,
    avgRating: Math.round((parseFloat(r.avgRating ?? '0') ?? 0) * 100) / 100,
    count: Number(r.count ?? 0),
  }));
}

// ---------------------------------------------------------------------------
// Moment Card interactions
// ---------------------------------------------------------------------------

/** Log a Moment Card interaction (save, share, qr_scan, generate — Wave 5 T-1). */
export async function logMomentCardInteraction(
  socialSessionId: string,
  userId: string,
  action: string,
  deviceInfo?: Record<string, unknown>,
): Promise<void> {
  await db.insert(momentCardInteractions).values({
    socialSessionId,
    userId,
    action,
    deviceInfo: deviceInfo ?? null,
  });
}

/** Get Moment Card interaction counts by action for a session. */
export async function getMomentCardStats(
  socialSessionId: string,
): Promise<Record<string, number>> {
  const rows = await db
    .select({
      action: momentCardInteractions.action,
      count: sql<number>`count(*)`,
    })
    .from(momentCardInteractions)
    .where(eq(momentCardInteractions.socialSessionId, socialSessionId))
    .groupBy(momentCardInteractions.action);

  const stats: Record<string, number> = {};
  for (const r of rows) {
    stats[r.action] = Number(r.count ?? 0);
  }
  return stats;
}


// ---------------------------------------------------------------------------
// Pre-generation pipeline
// ---------------------------------------------------------------------------

/**
 * When the host changes icebreaker tier during warmup, cached AI rows must be
 * dropped: results are keyed only by (session, phase) and would otherwise
 * make shouldSkipOnDemandGeneration serve content compiled for the old tier.
 * Marks existing jobs failed so workers do not treat superseded runs as publishable.
 */
export async function invalidatePreGenerationForSession(socialSessionId: string): Promise<void> {
  await db.transaction(async (tx: any) => {
    await tx
      .update(preGenerationJobs)
      .set({ status: 'failed', errorCode: 'tier_change', updatedAt: new Date() })
      .where(eq(preGenerationJobs.socialSessionId, socialSessionId));
    await tx.delete(preGenerationResults).where(eq(preGenerationResults.socialSessionId, socialSessionId));
  });
}

export async function enqueuePreGenerationJob(
  socialSessionId: string,
  phase: string,
  priority: number = 0,
  payload: Record<string, unknown> = {},
): Promise<string | undefined> {
  const result = await db
    .insert(preGenerationJobs)
    .values({ socialSessionId, phase, priority, payload, status: 'pending' })
    .onConflictDoUpdate({
      target: [preGenerationJobs.socialSessionId, preGenerationJobs.phase],
      set: { priority, payload, status: 'pending', updatedAt: new Date() },
      // Never downgrade an in-flight worker row to pending (avoids duplicate workers + wrong last-writer).
      setWhere: ne(preGenerationJobs.status, 'running'),
    })
    .returning({ id: preGenerationJobs.id });
  return result[0]?.id;
}

export async function dequeuePendingJob(): Promise<{
  id: string;
  socialSessionId: string;
  phase: string;
  payload: Record<string, unknown>;
} | null> {
  // Single-statement SELECT + UPDATE is not atomic: two workers can read the same
  // pending row before either UPDATE, causing duplicate AI work and last-writer
  // wins on pre_generation_results for (socialSessionId, phase). Use one
  // transaction with row-level lock so only one worker claims a job.
  return db.transaction(async (tx: any) => {
    const rows = await tx
      .select({
        id: preGenerationJobs.id,
        socialSessionId: preGenerationJobs.socialSessionId,
        phase: preGenerationJobs.phase,
        payload: preGenerationJobs.payload,
      })
      .from(preGenerationJobs)
      .where(eq(preGenerationJobs.status, 'pending'))
      .orderBy(sql`${preGenerationJobs.priority} desc`, preGenerationJobs.createdAt)
      .limit(1)
      .for('update', { skipLocked: true });

    if (!rows[0]) return null;

    await tx
      .update(preGenerationJobs)
      .set({ status: 'running', updatedAt: new Date() })
      .where(eq(preGenerationJobs.id, rows[0].id));

    return {
      id: rows[0].id,
      socialSessionId: rows[0].socialSessionId,
      phase: rows[0].phase,
      payload: (rows[0].payload as Record<string, unknown>) || {},
    };
  });
}

export async function completePreGenerationJob(jobId: string, resultId: string): Promise<boolean> {
  const updated = await db
    .update(preGenerationJobs)
    .set({ status: 'completed', resultId, updatedAt: new Date() })
    .where(and(eq(preGenerationJobs.id, jobId), eq(preGenerationJobs.status, 'running')))
    .returning({ id: preGenerationJobs.id });
  return updated.length > 0;
}

export async function failPreGenerationJob(jobId: string, errorCode: string): Promise<void> {
  await db
    .update(preGenerationJobs)
    .set({ status: 'failed', errorCode, updatedAt: new Date() })
    .where(and(eq(preGenerationJobs.id, jobId), eq(preGenerationJobs.status, 'running')));
}

/**
 * Terminally fail claims whose last running transition is older than staleBefore.
 * Re-queueing could repeat provider work accepted just before a crash; the status
 * predicate makes concurrent replica sweeps idempotent and suppresses late writes.
 */
export async function recoverStalePreGenerationJobs(staleBefore: Date): Promise<number> {
  const recovered = await db
    .update(preGenerationJobs)
    .set({ status: 'failed', errorCode: 'stale_running', updatedAt: new Date() })
    .where(and(eq(preGenerationJobs.status, 'running'), lt(preGenerationJobs.updatedAt, staleBefore)))
    .returning({ id: preGenerationJobs.id });
  return recovered.length;
}

/** Used when a result row was written but the job row was superseded before completion. */
export async function deletePreGenerationResultById(resultId: string): Promise<void> {
  await db.delete(preGenerationResults).where(eq(preGenerationResults.id, resultId));
}

export async function isPreGenerationJobRunning(jobId: string): Promise<boolean> {
  const [row] = await db
    .select({ status: preGenerationJobs.status })
    .from(preGenerationJobs)
    .where(eq(preGenerationJobs.id, jobId))
    .limit(1);
  return row?.status === 'running';
}

export async function storePreGenerationResult(
  socialSessionId: string,
  phase: string,
  contentJson: Record<string, unknown>,
  aiMeta?: Record<string, unknown>,
  judgeScores?: Record<string, unknown>,
): Promise<string> {
  const result = await db
    .insert(preGenerationResults)
    .values({ socialSessionId, phase, contentJson, aiMeta: aiMeta ?? null, judgeScores: judgeScores ?? null })
    .onConflictDoUpdate({
      target: [preGenerationResults.socialSessionId, preGenerationResults.phase],
      set: { contentJson, aiMeta: aiMeta ?? null, judgeScores: judgeScores ?? null },
    })
    .returning({ id: preGenerationResults.id });
  return result[0]?.id;
}

export async function getPreGenerationResult(
  socialSessionId: string,
  phase: string,
): Promise<{ contentJson: Record<string, unknown>; aiMeta?: Record<string, unknown> } | null> {
  const rows = await db
    .select({
      contentJson: preGenerationResults.contentJson,
      aiMeta: preGenerationResults.aiMeta,
    })
    .from(preGenerationResults)
    .where(
      and(
        eq(preGenerationResults.socialSessionId, socialSessionId),
        eq(preGenerationResults.phase, phase),
      ),
    )
    .limit(1);

  if (!rows[0]) return null;
  return {
    contentJson: (rows[0].contentJson as Record<string, unknown>) || {},
    aiMeta: (rows[0].aiMeta as Record<string, unknown>) || undefined,
  };
}

export async function getPreGenerationJobStatus(
  socialSessionId: string,
  phase: string,
): Promise<string | null> {
  const rows = await db
    .select({ status: preGenerationJobs.status })
    .from(preGenerationJobs)
    .where(
      and(
        eq(preGenerationJobs.socialSessionId, socialSessionId),
        eq(preGenerationJobs.phase, phase),
      ),
    )
    .limit(1);

  return rows[0]?.status ?? null;
}

export async function listPendingPreGenerationJobs(): Promise<
  Array<{ id: string; socialSessionId: string; phase: string; priority: number }>
> {
  return db
    .select({
      id: preGenerationJobs.id,
      socialSessionId: preGenerationJobs.socialSessionId,
      phase: preGenerationJobs.phase,
      priority: preGenerationJobs.priority,
    })
    .from(preGenerationJobs)
    .where(eq(preGenerationJobs.status, 'pending'))
    .orderBy(sql`${preGenerationJobs.priority} desc`, preGenerationJobs.createdAt);
}

export async function getInFlightJobForPhase(
  socialSessionId: string,
  phase: string,
): Promise<{ id: string; status: string; updatedAt?: Date } | null> {
  const rows = await db
    .select({
      id: preGenerationJobs.id,
      status: preGenerationJobs.status,
      updatedAt: preGenerationJobs.updatedAt,
    })
    .from(preGenerationJobs)
    .where(
      and(
        eq(preGenerationJobs.socialSessionId, socialSessionId),
        eq(preGenerationJobs.phase, phase),
        eq(preGenerationJobs.status, 'running'),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}
