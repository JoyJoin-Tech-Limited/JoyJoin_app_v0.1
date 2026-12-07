/**
 * GET /api/pool-groups/:groupId/recap — route contract (2026-12-07,
 * spec `docs/design/2026-12-07-event-recap-snapshot-spec.md` §4).
 *
 * Boundary being locked:
 *   - `null` is a NORMAL 200 response (a table that never reached the recap
 *     phase has no artifact). Turning absence into 404 would make "no recap"
 *     and "no such table" indistinguishable to the client.
 *   - authorization is the SAME gate as `GET /api/pool-groups/:groupId`:
 *     non-member → 403, unauthenticated → 401, unknown group → 404.
 *   - a read failure is observable (500 + coded error), never a silent `null`
 *     that would hide a broken table.
 *
 * Harness reuses the `withServer` + `findFirst` mock pattern from
 * `poolGroupVenueDeal.test.ts`.
 */
import express from 'express';
import { createWithServer } from '../test-utils/withServer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindGroup = vi.fn();
const mockFindPool = vi.fn();
const mockFindRegistration = vi.fn();
const mockFindManyRegistrations = vi.fn();
const mockSelect = vi.fn();
const mockExecute = vi.fn();

const dbCtx = vi.hoisted(() => ({
  selectQueue: [] as unknown[][],
  limitError: null as Error | null,
}));

vi.mock('../db', () => {
  const createSelectChain = () => {
    const rows = dbCtx.selectQueue.length > 0 ? dbCtx.selectQueue.shift()! : [];
    const chain: any = new Proxy(
      {},
      {
        get(_target, prop: string) {
          if (prop === 'then') return (resolve: (value: unknown[]) => void) => resolve(rows);
          if (prop === 'limit') {
            return async (n: number) => {
              if (dbCtx.limitError) throw dbCtx.limitError;
              return rows.slice(0, n);
            };
          }
          return () => chain;
        },
      },
    );
    return chain;
  };

  return {
    db: {
      query: {
        eventPoolGroups: { findFirst: mockFindGroup },
        eventPools: { findFirst: mockFindPool },
        eventPoolRegistrations: { findFirst: mockFindRegistration, findMany: mockFindManyRegistrations },
      },
      select: mockSelect,
      execute: mockExecute,
    },
  };
});

vi.mock('../repositories/venueDealsRepo', () => ({
  getGroupVenueDeal: vi.fn(),
  computeHasGuaranteedDeal: vi.fn(),
  getPoolGuarantee: vi.fn(),
  getVenueDealById: vi.fn(),
  listVenueDeals: vi.fn(),
}));
vi.mock('../repositories/attendanceRepo', () => ({
  attendanceRepo: { getAttendanceStatuses: vi.fn() },
}));
vi.mock('../storage', () => ({
  storage: {
    getAttendanceStatus: vi.fn(),
    updateAttendanceStatus: vi.fn(),
    getUser: vi.fn(),
  },
}));
vi.mock('../paymentService', () => ({
  paymentService: {},
  REFUND_CLAIM_ERROR_MESSAGE: 'Can only refund completed payments',
}));
vi.mock('../routes/domains/payments', () => ({ resolveCouponValidation: vi.fn() }));
vi.mock('../adminAuth', () => ({
  requireAdmin: (_req: any, _res: any, next: any) => next(),
  requireOperatorOrAbove: (_req: any, _res: any, next: any) => next(),
}));
vi.mock('../eventBroadcast', () => ({ broadcastAttendanceStatusUpdated: vi.fn() }));
vi.mock('../wsService', () => ({
  wsService: {
    broadcastToEvent: vi.fn(),
    broadcastToUser: vi.fn(),
    broadcastToUsers: vi.fn(),
    broadcastToAll: vi.fn(),
  },
}));
vi.mock('../lib/requestAuth', () => ({
  getAuthenticatedUserId: (req: any) => req.session?.userId ?? null,
}));
vi.mock('../lib/budgetOptionsResolver', () => ({
  resolveBudgetOptions: vi.fn(async () => []),
}));

const { registerUserEventPoolRoutes } = await import('../routes/domains/userEventPools');

let currentUserId: string | null = 'user-1';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).session = currentUserId ? { userId: currentUserId } : {};
    next();
  });
  registerUserEventPoolRoutes(app);
  return app;
}
const withServer = createWithServer(createApp);

const GROUP = { id: 'group-1', poolId: 'pool-1' };

const RECAP_ROW = {
  recapHeadline: '一桌人把周五聊成了深夜食堂',
  recapMoments: ['柯基把话题接成了段子'],
  recapClosingLine: '下次还坐这桌。',
  recapAigc: { aiGenerated: true, labelType: 'ai-generated' },
  highlights: null,
  capturedAt: new Date('2026-12-07T02:00:00.000Z'),
};

describe('GET /api/pool-groups/:groupId/recap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentUserId = 'user-1';
    dbCtx.selectQueue = [];
    dbCtx.limitError = null;
    mockFindGroup.mockResolvedValue(GROUP);
    mockFindRegistration.mockResolvedValue({ id: 'reg-1' });
    mockSelect.mockImplementation(() => {
      const rows = dbCtx.selectQueue.length > 0 ? dbCtx.selectQueue.shift()! : [];
      const chain: any = new Proxy(
        {},
        {
          get(_target, prop: string) {
            if (prop === 'then') return (resolve: (value: unknown[]) => void) => resolve(rows);
            if (prop === 'limit') {
              return async (n: number) => {
                if (dbCtx.limitError) throw dbCtx.limitError;
                return rows.slice(0, n);
              };
            }
            return () => chain;
          },
        },
      );
      return chain;
    });
  });

  it('returns the recap for a member whose table finished the icebreaker', async () => {
    dbCtx.selectQueue = [[RECAP_ROW]];

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/group-1/recap`);
      expect(res.status).toBe(200);
      const body: any = await res.json();
      expect(body.recap).toEqual({
        headline: '一桌人把周五聊成了深夜食堂',
        moments: ['柯基把话题接成了段子'],
        closingLine: '下次还坐这桌。',
        aigc: { aiGenerated: true, labelType: 'ai-generated' },
        highlights: null,
        capturedAt: '2026-12-07T02:00:00.000Z',
      });
      // Provenance stays on the server.
      expect(body.recap.sessionId).toBeUndefined();
    });
  });

  it('returns 200 { recap: null } when the table has no recap (normal, not 404)', async () => {
    dbCtx.selectQueue = [[]];

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/group-1/recap`);
      expect(res.status).toBe(200);
      const body: any = await res.json();
      expect(body).toEqual({ recap: null });
    });
  });

  it('403 for a non-member, with the coded error the client maps to copy', async () => {
    mockFindRegistration.mockResolvedValue(undefined);

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/group-1/recap`);
      expect(res.status).toBe(403);
      const body: any = await res.json();
      expect(body.code).toBe('NOT_GROUP_MEMBER');
      expect(body.recap).toBeUndefined();
    });
  });

  it('404 for an unknown group', async () => {
    mockFindGroup.mockResolvedValue(undefined);

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/nope/recap`);
      expect(res.status).toBe(404);
      const body: any = await res.json();
      expect(body.code).toBe('not-found');
    });
  });

  it('401 when unauthenticated', async () => {
    currentUserId = null;

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/group-1/recap`);
      expect(res.status).toBe(401);
    });
  });

  it('500 with a coded error when the read fails — a failure is never flattened into null', async () => {
    dbCtx.selectQueue = [[]];
    dbCtx.limitError = new Error('connection terminated');

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/group-1/recap`);
      expect(res.status).toBe(500);
      const body: any = await res.json();
      expect(body.code).toBe('load-failed');
    });
  });
});

describe('GET /api/pool-groups/:groupId — membership gate after the shared helper', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentUserId = 'user-1';
    dbCtx.selectQueue = [];
    dbCtx.limitError = null;
    mockFindGroup.mockResolvedValue(GROUP);
    mockFindPool.mockResolvedValue({
      id: 'pool-1',
      title: '周五饭局',
      description: null,
      eventType: 'dining',
      city: '深圳',
      district: '南山区',
      dateTime: new Date('2026-11-20T11:30:00Z'),
      guaranteedVenueId: null,
      guaranteedDealId: null,
    });
    mockFindRegistration.mockResolvedValue({ id: 'reg-1', revealedAt: null });
  });

  it('still 403s a stranger (the recap route shares this exact gate)', async () => {
    mockFindRegistration.mockResolvedValue(undefined);

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/group-1`);
      expect(res.status).toBe(403);
      const body: any = await res.json();
      expect(body.code).toBe('NOT_GROUP_MEMBER');
    });
  });

  it('still 404s an unknown group', async () => {
    mockFindGroup.mockResolvedValue(undefined);

    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/pool-groups/nope`);
      expect(res.status).toBe(404);
      const body: any = await res.json();
      expect(body.code).toBe('not-found');
    });
  });
});
