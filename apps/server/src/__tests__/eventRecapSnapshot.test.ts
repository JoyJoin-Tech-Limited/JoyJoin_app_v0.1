/**
 * 活动回顾 snapshot (2026-12-07, spec
 * `docs/design/2026-12-07-event-recap-snapshot-spec.md` §8).
 *
 * The recap artifact only ever lived in
 * `social_icebreaker_sessions.state_json -> recapSnapshot.recapSummary` and was
 * destroyed at the 6h TTL tombstone, so 我的足迹's 翻翻这场回顾 link promised
 * something that could not exist. These tests lock the fix:
 *
 *   - extraction is honest (no recap → no row; AIGC badge fail-closed)
 *   - the sweep writes exactly one row per table and is idempotent
 *   - a capture failure never blocks the tombstone (fail-open, WARN logged)
 *   - `JoinedEventSummary.hasRecap` follows the row, not the event date
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const dbCtx = vi.hoisted(() => ({
  /** One entry per `db.select()` chain await, consumed in call order. */
  selectQueue: [] as unknown[][],
  insertError: null as Error | null,
  insertCalls: [] as Array<{ values: unknown; conflictTarget: unknown }>,
  /** Simulated unique index on pool_group_id — makes ON CONFLICT real. */
  insertedRows: new Map<string, Record<string, unknown>>(),
  transactionCalls: 0,
}));

const loggerCtx = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));

vi.mock('../lib/logger', () => ({
  logger: {
    info: loggerCtx.info,
    warn: loggerCtx.warn,
    error: loggerCtx.error,
    child: () => loggerCtx,
  },
}));

vi.mock('../db', () => {
  const createSelectChain = () => {
    const rows = dbCtx.selectQueue.length > 0 ? dbCtx.selectQueue.shift()! : [];
    const chain: any = new Proxy(
      {},
      {
        get(_target, prop: string) {
          if (prop === 'then') return (resolve: (value: unknown[]) => void) => resolve(rows);
          if (prop === 'limit') return async (n: number) => rows.slice(0, n);
          return () => chain;
        },
      },
    );
    return chain;
  };

  const createTx = () => {
    const tx: any = new Proxy(
      {},
      {
        get(_target, prop: string) {
          if (prop === 'then') return (resolve: (value: unknown) => void) => resolve(undefined);
          return () => tx;
        },
      },
    );
    return tx;
  };

  return {
    db: {
      select: () => createSelectChain(),
      insert: () => ({
        values: (values: unknown) => ({
          onConflictDoNothing: (opts?: { target?: unknown }) => ({
            returning: async () => {
              if (dbCtx.insertError) throw dbCtx.insertError;
              const batch = Array.isArray(values) ? values : [values];
              dbCtx.insertCalls.push({ values, conflictTarget: opts?.target });
              const inserted: Array<{ id: string }> = [];
              for (const row of batch as Array<Record<string, unknown>>) {
                const key = String(row.poolGroupId);
                // ON CONFLICT (pool_group_id) DO NOTHING: first write wins.
                if (dbCtx.insertedRows.has(key)) continue;
                dbCtx.insertedRows.set(key, row);
                inserted.push({ id: `snapshot-${dbCtx.insertedRows.size}` });
              }
              return inserted;
            },
          }),
        }),
      }),
      transaction: async (fn: (tx: unknown) => Promise<void>) => {
        dbCtx.transactionCalls += 1;
        await fn(createTx());
      },
    },
  };
});

import {
  extractEventRecapSnapshot,
  readPoolGroupIdForRecap,
  toEventRecapSnapshotView,
  RECAP_SNAPSHOT_MAX_MOMENTS,
} from '../lib/eventRecapSnapshot';
import {
  captureEventRecapSnapshotsForExpiringSessions,
  sweepExpiredSessions,
} from '../lib/socialIcebreakerStore';
import {
  findEventRecapSnapshotByPoolGroupId,
  findPoolGroupIdsWithRecap,
  insertEventRecapSnapshots,
} from '../repositories/eventRecapSnapshotsRepo';
import { getUserJoinedEventsSummary } from '../repositories/joinedEventsRepo';
import { eventRecapSnapshots as dbEventRecapSnapshots } from '@shared/schema';

// ── Fixtures ───────────────────────────────────────────────────────────────

const EXPIRED_SESSION_STATE = {
  socialSessionId: 'social_group-1',
  icebreakerSessionId: 'group-1',
  currentPhase: 'recap',
  poolGroupContext: { eventPoolGroupId: 'group-1', poolId: 'pool-1' },
  highlights: '五次同频点头',
  recapSnapshot: {
    recapSummary: {
      headline: '一桌人把周五聊成了深夜食堂',
      moments: ['柯基把话题接成了段子', '两位设计师认了同一位老师'],
      closingLine: '下次还坐这桌。',
    },
    meta: {
      generatedAt: '2026-12-05T14:00:00.000Z',
      fromCache: false,
      provider: 'deepseek',
      fallbackUsed: false,
      aigc: { aiGenerated: true, labelType: 'ai-generated' },
    },
  },
};

function resetDb() {
  dbCtx.selectQueue = [];
  dbCtx.insertError = null;
  dbCtx.insertCalls = [];
  dbCtx.insertedRows = new Map();
  dbCtx.transactionCalls = 0;
}

beforeEach(() => {
  resetDb();
  loggerCtx.info.mockReset();
  loggerCtx.warn.mockReset();
  loggerCtx.error.mockReset();
});

// ── Extraction (pure) ──────────────────────────────────────────────────────

describe('extractEventRecapSnapshot', () => {
  it('lifts the recap artifact and the AIGC badge payload out of session state', () => {
    const content = extractEventRecapSnapshot(EXPIRED_SESSION_STATE);

    expect(content).toEqual({
      headline: '一桌人把周五聊成了深夜食堂',
      moments: ['柯基把话题接成了段子', '两位设计师认了同一位老师'],
      closingLine: '下次还坐这桌。',
      aigc: { aiGenerated: true, labelType: 'ai-generated' },
      highlights: '五次同频点头',
    });
  });

  it('returns null when the session never reached the recap phase (honest boundary)', () => {
    expect(extractEventRecapSnapshot({ currentPhase: 'warmup' })).toBeNull();
    expect(extractEventRecapSnapshot({ recapSnapshot: {} })).toBeNull();
    expect(extractEventRecapSnapshot({ recapSnapshot: { recapSummary: null } })).toBeNull();
    expect(extractEventRecapSnapshot(null)).toBeNull();
    expect(extractEventRecapSnapshot('not-an-object')).toBeNull();
  });

  it('returns null when the headline is blank — an empty artifact must not become a row', () => {
    expect(
      extractEventRecapSnapshot({
        recapSnapshot: { recapSummary: { headline: '   ', moments: [], closingLine: 'x' } },
      }),
    ).toBeNull();
  });

  it('fail-closed on AIGC: no meta.aigc means no badge, never an inferred one', () => {
    const content = extractEventRecapSnapshot({
      recapSnapshot: {
        recapSummary: { headline: 'h', moments: [], closingLine: 'c' },
        meta: { generatedAt: '2026-12-05T14:00:00.000Z', provider: 'deepseek', fallbackUsed: false },
      },
    });

    expect(content?.aigc).toBeNull();
    expect(content?.highlights).toBeNull();
    expect(content?.closingLine).toBe('c');
  });

  it('drops blank moments and caps the stored moments at the storage bound', () => {
    const content = extractEventRecapSnapshot({
      recapSnapshot: {
        recapSummary: {
          headline: 'h',
          moments: ['', '  ', ...Array.from({ length: RECAP_SNAPSHOT_MAX_MOMENTS + 4 }, (_, i) => `m${i}`)],
          closingLine: '',
        },
      },
    });

    expect(content?.moments).toHaveLength(RECAP_SNAPSHOT_MAX_MOMENTS);
    expect(content?.moments[0]).toBe('m0');
  });
});

describe('readPoolGroupIdForRecap', () => {
  it('reads the server-confirmed pool group context', () => {
    expect(readPoolGroupIdForRecap(EXPIRED_SESSION_STATE)).toBe('group-1');
  });

  it('returns null for sessions with no real table (blind-box / legacy / single-test)', () => {
    expect(readPoolGroupIdForRecap({ currentPhase: 'recap' })).toBeNull();
    expect(readPoolGroupIdForRecap({ poolGroupContext: {} })).toBeNull();
    expect(readPoolGroupIdForRecap({ poolGroupContext: { eventPoolGroupId: '  ' } })).toBeNull();
  });
});

describe('toEventRecapSnapshotView', () => {
  it('projects the stored row into the client DTO without the session id', () => {
    const view = toEventRecapSnapshotView({
      recapHeadline: 'headline',
      recapMoments: ['a', 2, 'b'],
      recapClosingLine: 'closing',
      recapAigc: { aiGenerated: true },
      highlights: 'hl',
      capturedAt: new Date('2026-12-07T02:04:05.000Z'),
    });

    expect(view).toEqual({
      headline: 'headline',
      moments: ['a', 'b'],
      closingLine: 'closing',
      aigc: { aiGenerated: true },
      highlights: 'hl',
      capturedAt: '2026-12-07T02:04:05.000Z',
    });
    expect(Object.keys(view)).not.toContain('sessionId');
  });

  it('returns aigc: null when the stored badge payload is absent or malformed', () => {
    const base = {
      recapHeadline: 'h',
      recapMoments: [],
      recapClosingLine: 'c',
      highlights: null,
      capturedAt: '2026-12-07T02:04:05.000Z',
    };
    expect(toEventRecapSnapshotView({ ...base, recapAigc: null }).aigc).toBeNull();
    expect(toEventRecapSnapshotView({ ...base, recapAigc: { nope: 1 } }).aigc).toBeNull();
  });
});

// ── Repository ─────────────────────────────────────────────────────────────

describe('eventRecapSnapshotsRepo', () => {
  it('reads one table recap and answers null when the table never had one', async () => {
    dbCtx.selectQueue = [
      [
        {
          recapHeadline: 'headline',
          recapMoments: ['a'],
          recapClosingLine: 'closing',
          recapAigc: null,
          highlights: null,
          capturedAt: new Date('2026-12-07T02:04:05.000Z'),
        },
      ],
    ];
    await expect(findEventRecapSnapshotByPoolGroupId('group-1')).resolves.toEqual({
      headline: 'headline',
      moments: ['a'],
      closingLine: 'closing',
      aigc: null,
      highlights: null,
      capturedAt: '2026-12-07T02:04:05.000Z',
    });

    dbCtx.selectQueue = [[]];
    await expect(findEventRecapSnapshotByPoolGroupId('group-1')).resolves.toBeNull();
  });

  it('batched existence lookup returns the set of groups that have a recap', async () => {
    dbCtx.selectQueue = [[{ poolGroupId: 'group-1' }, { poolGroupId: 'group-3' }]];

    const withRecap = await findPoolGroupIdsWithRecap(['group-1', 'group-2', 'group-3']);

    expect(withRecap.has('group-1')).toBe(true);
    expect(withRecap.has('group-2')).toBe(false);
    expect(withRecap.has('group-3')).toBe(true);
  });

  it('no-ops without querying when there are no candidate groups', async () => {
    await expect(findPoolGroupIdsWithRecap([])).resolves.toEqual(new Set());
    expect(dbCtx.selectQueue).toHaveLength(0);
  });

  it('targets pool_group_id as the conflict key (one recap per table)', async () => {
    const inserted = await insertEventRecapSnapshots([
      {
        poolGroupId: 'group-1',
        eventId: 'event-9',
        sessionId: 'social_group-1',
        content: {
          headline: 'h',
          moments: ['m'],
          closingLine: 'c',
          aigc: null,
          highlights: null,
        },
        capturedAt: new Date('2026-12-07T02:04:05.000Z'),
      },
    ]);

    expect(inserted).toBe(1);
    expect(dbCtx.insertCalls).toHaveLength(1);
    expect(dbCtx.insertCalls[0].values).toEqual([
      {
        poolGroupId: 'group-1',
        eventId: 'event-9',
        recapHeadline: 'h',
        recapMoments: ['m'],
        recapClosingLine: 'c',
        recapAigc: null,
        highlights: null,
        sessionId: 'social_group-1',
        capturedAt: new Date('2026-12-07T02:04:05.000Z'),
      },
    ]);
    // Idempotency evidence: the conflict target is the unique pool_group_id
    // index, so a repeated sweep can never duplicate a table's recap.
    expect(dbEventRecapSnapshots.poolGroupId.name).toBe('pool_group_id');
    expect(dbCtx.insertCalls[0].conflictTarget).toBe(dbEventRecapSnapshots.poolGroupId);
  });
});

// ── Sweep-path capture ─────────────────────────────────────────────────────

describe('captureEventRecapSnapshotsForExpiringSessions', () => {
  const now = new Date('2026-12-07T02:00:00.000Z');

  it('writes one snapshot for an expiring session that finished the recap', async () => {
    dbCtx.selectQueue = [
      [
        {
          sessionId: 'social_group-1',
          stateJson: EXPIRED_SESSION_STATE,
          eventId: 'event-9',
        },
      ],
    ];

    const written = await captureEventRecapSnapshotsForExpiringSessions(now);

    expect(written).toBe(1);
    expect(dbCtx.insertCalls[0].values).toEqual([
      expect.objectContaining({
        poolGroupId: 'group-1',
        eventId: 'event-9',
        recapHeadline: '一桌人把周五聊成了深夜食堂',
        recapMoments: ['柯基把话题接成了段子', '两位设计师认了同一位老师'],
        recapClosingLine: '下次还坐这桌。',
        sessionId: 'social_group-1',
        capturedAt: now,
      }),
    ]);
  });

  it('writes nothing when the session never produced a recap', async () => {
    dbCtx.selectQueue = [
      [
        {
          sessionId: 'social_group-2',
          stateJson: { currentPhase: 'warmup', poolGroupContext: { eventPoolGroupId: 'group-2' } },
          eventId: null,
        },
      ],
    ];

    await expect(captureEventRecapSnapshotsForExpiringSessions(now)).resolves.toBe(0);
    expect(dbCtx.insertCalls).toHaveLength(0);
  });

  it('writes nothing for a recap with no real table behind it', async () => {
    dbCtx.selectQueue = [
      [
        {
          sessionId: 'social_single-test',
          stateJson: {
            ...EXPIRED_SESSION_STATE,
            poolGroupContext: undefined,
          },
          eventId: null,
        },
      ],
    ];

    await expect(captureEventRecapSnapshotsForExpiringSessions(now)).resolves.toBe(0);
    expect(dbCtx.insertCalls).toHaveLength(0);
  });

  it('is idempotent: a second sweep over the same session inserts no second row', async () => {
    const sessionRow = {
      sessionId: 'social_group-1',
      stateJson: EXPIRED_SESSION_STATE,
      eventId: 'event-9',
    };

    dbCtx.selectQueue = [[sessionRow]];
    await expect(captureEventRecapSnapshotsForExpiringSessions(now)).resolves.toBe(1);

    // Second sweep (another replica, or the next tick before the tombstone).
    dbCtx.selectQueue = [[sessionRow]];
    await expect(
      captureEventRecapSnapshotsForExpiringSessions(new Date(now.getTime() + 60_000)),
    ).resolves.toBe(0);

    expect(dbCtx.insertCalls).toHaveLength(2); // both attempted
    expect(dbCtx.insertedRows.size).toBe(1); // exactly one row exists
    // The first capture is never rewritten by the later sweep.
    expect(dbCtx.insertedRows.get('group-1')?.capturedAt).toEqual(now);
  });
});

describe('sweepExpiredSessions — recap snapshot seam', () => {
  const sessionRow = {
    sessionId: 'social_group-1',
    stateJson: EXPIRED_SESSION_STATE,
    eventId: 'event-9',
  };

  it('captures the snapshot and still tombstones in the same sweep', async () => {
    // Query order: recap-dwell writer, then the recap snapshot capture.
    dbCtx.selectQueue = [[], [sessionRow]];

    await sweepExpiredSessions();

    expect(dbCtx.insertedRows.size).toBe(1);
    expect(dbCtx.transactionCalls).toBe(1);
    expect(loggerCtx.info).toHaveBeenCalledWith(
      '[EventRecap] recap snapshots captured before tombstone',
      expect.objectContaining({ rowsWritten: 1 }),
    );
  });

  it('fail-open: a capture failure logs a WARN and never blocks the tombstone', async () => {
    dbCtx.selectQueue = [[], [sessionRow]];
    dbCtx.insertError = new Error('relation "event_recap_snapshots" does not exist');

    await expect(sweepExpiredSessions()).resolves.toBeUndefined();

    expect(dbCtx.transactionCalls).toBe(1); // tombstone still ran
    expect(loggerCtx.warn).toHaveBeenCalledWith(
      '[EventRecap] recap snapshot capture failed; continuing sweep',
      expect.objectContaining({
        component: 'social_icebreaker_ttl_sweep',
        failOpen: true,
        error: 'relation "event_recap_snapshots" does not exist',
      }),
    );
  });

  it('does nothing when no session is expiring', async () => {
    dbCtx.selectQueue = [[], []];

    await sweepExpiredSessions();

    expect(dbCtx.insertCalls).toHaveLength(0);
    expect(dbCtx.transactionCalls).toBe(1);
  });
});

// ── Joined-events projection (hasRecap) ────────────────────────────────────

describe('getUserJoinedEventsSummary — hasRecap', () => {
  const FUTURE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const poolRow = {
    id: 'pool-1',
    registrationId: 'reg-1',
    title: '周五饭局',
    dateTime: FUTURE,
    location: '深圳',
    status: 'completed',
    description: null,
    eventType: 'dining',
    city: '深圳',
    district: '南山区',
    registrationDeadline: null,
    price: 18800,
    matchedAt: null,
    matchStatus: 'completed',
    assignedGroupId: 'group-1',
    revealedAt: null,
    venueName: '山止川行',
    venueAddress: '深圳市南山区',
    venueLatitude: null,
    venueLongitude: null,
    finalDateTime: null,
    venueAssignmentStatus: 'assigned',
    memberCount: 6,
    theme: null,
    themeVibe: null,
    themeSubtitle: null,
    themeHighlights: [],
    overallScore: 88,
    canonicalEventId: 'event-9',
  };

  it('is true when the table has a durable recap snapshot', async () => {
    // legacy rows, pool rows, member archetypes, recap existence
    dbCtx.selectQueue = [[], [poolRow], [], [{ poolGroupId: 'group-1' }]];

    const [summary] = await getUserJoinedEventsSummary('user-1');

    expect(summary.hasRecap).toBe(true);
    expect(summary.groupId).toBe('group-1');
  });

  it('is false when no snapshot exists — the card must not offer a dead link', async () => {
    dbCtx.selectQueue = [[], [poolRow], [], []];

    const [summary] = await getUserJoinedEventsSummary('user-1');

    expect(summary.hasRecap).toBe(false);
  });

  it('is false for a pool registration that was never matched to a table', async () => {
    dbCtx.selectQueue = [
      [],
      [{ ...poolRow, assignedGroupId: null, matchStatus: 'pending', venueName: null, venueAssignmentStatus: 'pending' }],
    ];

    const [summary] = await getUserJoinedEventsSummary('user-1');

    expect(summary.hasRecap).toBe(false);
  });

  it('legacy events never advertise a recap', async () => {
    dbCtx.selectQueue = [
      [
        {
          id: 'event-1',
          title: '旧活动',
          dateTime: new Date('2026-01-01T11:00:00.000Z'),
          location: '深圳',
          area: '南山区',
          status: 'completed',
          description: null,
          attendanceStatus: 'completed',
        },
      ],
      [],
    ];

    const [summary] = await getUserJoinedEventsSummary('user-1');

    expect(summary.id).toBe('event-1');
    expect(summary.hasRecap).toBeUndefined();
  });
});
