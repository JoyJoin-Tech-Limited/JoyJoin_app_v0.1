import type { Express, Request } from "express";
import { db } from "../../db";
import { eq, and, desc, inArray, gt, sql, or, isNull } from "drizzle-orm";
import {
  eventPools,
  eventPoolRegistrations,
  eventPoolGroups,
  users,
  invitations,
  invitationUses,
  blindBoxEvents,
  poolAICopy,
  userInterests,
  userInterestSignals,
  referralCodes,
  referralConversions,
} from "@shared/schema";
import type { User } from "@shared/schema";
import { formatAge } from "@shared/utils";
import { getArchetypeFamily } from "@shared/archetypeColors";
import { storage } from "../../storage";
import {
  assertBudgetTierSupplied,
  buildEventPoolRegistrationInsert,
  BudgetTierValidationError,
  isSessionPendingReferralCode,
  resolveDuoBindingResult,
  resolveOptionalRegistrationAttribution,
  type DuoBindingResult,
  type EventPoolRegistrationPreferenceDNA,
} from "../../lib/eventPoolRegistration";
import { resolveDuoBindingAvailability } from "../../repositories/duoBindingRepo";
import { resolveEffectivePreferenceDNA } from "../../lib/matchCompass";
import { describePoolRegistrationAvailability } from "../../lib/poolRegistrationRules";
import { awardEventXpOnce } from "../../lib/eventXpAwards";
import { findPoolOverflowAlternatives } from "../../lib/poolOverflowAlternatives";
import { resolveEntitlementMode } from "../../lib/entitlement";
import { eventCreditsRepo } from "../../repositories/eventCreditsRepo";
import { attendanceRepo } from "../../repositories/attendanceRepo";
import { equipmentRepository } from "../../repositories/equipmentRepo";
import { buildPoolPersonaSnapshot } from "../../repositories/eventPoolPersonaRepo";
import { computeHasGuaranteedDeal, getGroupVenueDeal } from "../../repositories/venueDealsRepo";
import { findEventRecapSnapshotByPoolGroupId } from "../../repositories/eventRecapSnapshotsRepo";
import { loadInterestSignalsByUserIds } from "./helpers";
import { recordPoolCardCopyCache } from "../../middleware/metrics";
import { enrichProfileFromRegistration } from "../../lib/profileEnrichment";
import { logger } from "../../lib/logger";
import { captureLocationSnapshot } from "../../lib/captureLocationSnapshot";
import { getFeatureFlag } from "../../lib/featureFlags";
import { countGatheringRoomAttendance } from "../../lib/gatheringRoomAttendance";
import { POOL_COMPLETION_BUFFER_MS } from "../../lib/poolCompletionSweep";
import { buildGuestEventPreview } from "../../lib/guestEventPreview";
import { shellCache } from "../../lib/shellCache";
import { computeOracleCardFields } from "../../lib/oracleCardComputation";
import { resolveBudgetOptions } from "../../lib/budgetOptionsResolver";
import { broadcastAttendanceStatusUpdated, broadcastUserConfirmed } from "../../eventBroadcast";
import { wsService } from "../../wsService";
import { aiEndpointLimiter, guestEventPreviewLimiter } from "../../rateLimiter";
import { requireAdmin, requireOperatorOrAbove } from "../../adminAuth";
import { getAuthenticatedUserId } from "../../lib/requestAuth";
import { paymentService, CouponFullDiscountError } from "../../paymentService";
import { cancelPoolRegistrationWithPolicy, computeRegistrationCancelPolicy } from "../../lib/poolRegistrationCancel";
import { resolveCouponValidation } from "../domains/payments";
import { getTestPriceCents } from "../../lib/paymentTestPrice";
import type { GroupAnalysisResponse } from "@shared/types/groupAnalysis";
import * as schema from "@shared/schema";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

// Ten so the Discover presence strip can render a face per seated member
// instead of collapsing the rest into a `+N` counter (2026-11-10).
const SAMPLE_ARCHETYPE_COUNT = 10;
type DbTransaction = NodePgDatabase<typeof schema>;

function createEmptyInsightsData() {
  return {
    engagementMetrics: {
      totalUsers: 0,
      activeUsers: 0,
      totalEvents: 0,
      avgEventsPerUser: 0,
      newUsers7Days: 0,
      newUsersPrevious7Days: 0,
      newUsersExcludedTestAccounts: 0,
    },
    userGrowth: [],
    eventTrends: [],
    personalityDistribution: [],
    matchingEfficiency: {
      successRate: 0,
      avgMatchTime: 0,
      attemptsPerUser: 0,
    },
    retention: {
      weeklyRetention: [],
      userSegments: {
        new: 0,
        active: 0,
        dormant: 0,
        churned: 0,
      },
      superUsers: {
        count: 0,
        topArchetypes: [],
      },
    },
    eventQuality: {
      completionRate: 0,
      avgRating: 0,
      complaintRate: 0,
      lowRatedEvents: [],
    },
    monetization: {
      conversionRate: 0,
      revenueBreakdown: {
        subscription: 0,
        singleEvent: 0,
      },
      arpu: 0,
      conversionFunnel: {
        registered: 0,
        browsedEvents: 0,
        signedUp: 0,
        paid: 0,
      },
      monthlyRevenue: 0,
    },
    isFallback: true,
    warning: "部分数据源暂不可用，已显示空状态。请稍后重试或联系技术团队检查数据洞察查询。",
  };
}

function resolvePoolCapacity(pool: {
  minGroupSize?: number | null;
  maxGroupSize?: number | null;
  targetGroups?: number | null;
}): number {
  const minGroupSize = Math.max(pool.minGroupSize ?? 4, 1);
  const maxGroupSize = Math.max(pool.maxGroupSize ?? minGroupSize, minGroupSize);
  const targetGroups = Math.max(pool.targetGroups ?? 1, 1);
  return maxGroupSize * targetGroups;
}

function getUserDisplayName(user: any): string {
  return user?.displayName || user?.display_name || user?.firstName || 'Unknown';
}

async function requireAuth(req: Request, res: any, next: any) {
  if (!getAuthenticatedUserId(req)) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
}

/**
 * The single pool-group membership gate.
 *
 * One definition for "is this user allowed to see this table": the group must
 * exist (404) and the caller must hold a registration assigned to it (403).
 * `GET /api/pool-groups/:groupId` and `GET /api/pool-groups/:groupId/recap`
 * both authorize through here so the recap can never be wider than the table
 * it belongs to.
 *
 * Coded errors per repo convention (`code` is what the client maps to copy).
 */
type PoolGroupMembershipResult =
  | { ok: true; group: any; userRegistration: any }
  | { ok: false; status: 403 | 404; body: Record<string, unknown> };

async function loadPoolGroupMembership(
  groupId: string,
  userId: string,
): Promise<PoolGroupMembershipResult> {
  const group = await db.query.eventPoolGroups.findFirst({
    where: (groups: any, { eq }: any) => eq(groups.id, groupId),
  });

  if (!group) {
    return {
      ok: false,
      status: 404,
      // Reuses the existing `not-found` template instead of minting a new code:
      // the copy budget is a freeze ("delete before add"), and a missing table
      // needs no bespoke wording.
      body: { message: "Group not found", code: "not-found" },
    };
  }

  const userRegistration = await db.query.eventPoolRegistrations.findFirst({
    where: (regs: any, { eq, and }: any) => and(
      eq(regs.assignedGroupId, groupId),
      eq(regs.userId, userId)
    ),
  });

  if (!userRegistration) {
    return {
      ok: false,
      status: 403,
      body: { message: "You are not a member of this group", code: "NOT_GROUP_MEMBER" },
    };
  }

  return { ok: true, group, userRegistration };
}

export function registerUserEventPoolRoutes(app: Express): void {
  // ============ USER EVENT POOLS (用户端活动池) ============
  
  // Get all active event pools (for DiscoverPage)
  app.get('/api/event-pools', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { city, eventType } = req.query;
      const now = new Date();

      const whereClauses = [
        eq(eventPools.status, "active"),
        gt(eventPools.registrationDeadline, now),
        // Test pools (single-test / matching-test) are internal tooling and must
        // never surface in the public Discover feed. is_test_pool is nullable
        // (default false), so keep both false and NULL rows and exclude only true.
        or(eq(eventPools.isTestPool, false), isNull(eventPools.isTestPool)),
      ];

      if (city) {
        whereClauses.push(eq(eventPools.city, String(city)));
      }

      if (eventType) {
        whereClauses.push(eq(eventPools.eventType, String(eventType)));
      }

      const pools = await db
        .select()
        .from(eventPools)
        .where(and(...whereClauses))
        // 不用 asc/desc，直接按时间排序即可，防止少 import 报错
        .orderBy(eventPools.dateTime);

      if (pools.length === 0) {
        return res.json([]);
      }

      const poolIds = (pools as any[]).map((p: any) => p.id);

      // 查出当前用户在这些池子里的报名记录
      const userRegistrations = await db
        .select({ poolId: eventPoolRegistrations.poolId })
        .from(eventPoolRegistrations)
        .where(
          and(
            eq(eventPoolRegistrations.userId, userId),
            inArray(eventPoolRegistrations.poolId, poolIds)
          )
        );

      const registeredPoolIds = new Set((userRegistrations as any[]).map((r: any) => r.poolId));

      // 过滤掉已经报名过的池子
      const visiblePools = (pools as any[]).filter((p: any) => !registeredPoolIds.has(p.id));

      const visiblePoolIds = visiblePools.map((pool: any) => pool.id);
      const registrationCountRows = visiblePoolIds.length > 0
        ? await db
            .select({
              poolId: eventPoolRegistrations.poolId,
              count: sql<number>`count(*)::int`,
            })
            .from(eventPoolRegistrations)
            .where(
              and(
                inArray(eventPoolRegistrations.poolId, visiblePoolIds),
                inArray(eventPoolRegistrations.matchStatus, ["pending", "matched"]),
              ),
            )
            .groupBy(eventPoolRegistrations.poolId)
        : [];

      const registrationCountByPool = new Map<string, number>();
      for (const row of registrationCountRows as Array<{ poolId: string; count: number }>) {
        registrationCountByPool.set(row.poolId, row.count);
      }

      const sampleRegistrationRows = visiblePoolIds.length > 0
        ? await db.execute(sql<{ poolId: string; userId: string }>`
            SELECT ranked.pool_id AS "poolId", ranked.user_id AS "userId"
            FROM (
              SELECT
                pool_id,
                user_id,
                row_number() OVER (
                  PARTITION BY pool_id
                  ORDER BY registered_at ASC
                ) AS sample_rank
              FROM event_pool_registrations
              WHERE pool_id = ANY(${visiblePoolIds})
            ) ranked
            WHERE ranked.sample_rank <= ${SAMPLE_ARCHETYPE_COUNT}
          `)
        : { rows: [] as Array<{ poolId: string; userId: string }> };

      const sampleRegistrationsByPool = new Map<string, Array<{ userId: string }>>();
      for (const row of sampleRegistrationRows.rows as Array<{ poolId: string; userId: string }>) {
        const entries = sampleRegistrationsByPool.get(row.poolId) ?? [];
        entries.push({ userId: row.userId });
        sampleRegistrationsByPool.set(row.poolId, entries);
      }

      const sampleUserIds = Array.from(
        new Set(
          [...sampleRegistrationsByPool.values()]
            .flatMap((registrations) => registrations.slice(0, SAMPLE_ARCHETYPE_COUNT).map((registration) => registration.userId)),
        ),
      );

      const sampleUserRows = sampleUserIds.length > 0
        ? await db
            .select({
              id: users.id,
              archetype: sql<string | null>`coalesce(${users.primaryArchetype}, ${users.archetype})`,
            })
            .from(users)
            .where(inArray(users.id, sampleUserIds))
        : [];

      const userArchetypeMap = new Map<string, string | null>(
        sampleUserRows.map((row: { id: string; archetype: string | null }) => [row.id, row.archetype]),
      );

      // ── Fetch current user's archetype for personalization ──
      const [currentUserRow] = await db
        .select({
          archetype: sql<string | null>`coalesce(${users.primaryArchetype}, ${users.archetype})`,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      const userArchetype = currentUserRow?.archetype ?? null;

      // ── Aggregate top archetypes per visible pool ──
      const topArchetypeRows = visiblePoolIds.length > 0
        ? await db
            .select({
              poolId: eventPoolRegistrations.poolId,
              archetype: sql<string>`coalesce(${users.primaryArchetype}, ${users.archetype}, '未设置')`,
              count: sql<number>`count(*)::int`,
            })
            .from(eventPoolRegistrations)
            .innerJoin(users, eq(eventPoolRegistrations.userId, users.id))
            .where(inArray(eventPoolRegistrations.poolId, visiblePoolIds))
            .groupBy(eventPoolRegistrations.poolId, sql`coalesce(${users.primaryArchetype}, ${users.archetype}, '未设置')`)
            .orderBy(eventPoolRegistrations.poolId, sql`count(*) desc`)
        : [];

      // Build full archetype breakdown (for Oracle Card computation) + capped top-3 (backward compat)
      const allArchetypesByPool = new Map<string, Array<{ archetype: string; count: number }>>();
      const topArchetypesByPool = new Map<string, Array<{ archetype: string; count: number }>>();
      for (const row of topArchetypeRows as Array<{ poolId: string; archetype: string; count: number }>) {
        // All archetypes (no cap) — used for Oracle Card computation
        const allEntries = allArchetypesByPool.get(row.poolId) ?? [];
        allEntries.push({ archetype: row.archetype, count: row.count });
        allArchetypesByPool.set(row.poolId, allEntries);

        // Capped at 3 — backward compatible field
        const topEntries = topArchetypesByPool.get(row.poolId) ?? [];
        if (topEntries.length < 3) {
          topEntries.push({ archetype: row.archetype, count: row.count });
          topArchetypesByPool.set(row.poolId, topEntries);
        }
      }

      // ── Fetch cached AI headlines (Slice 3 will populate this) ──
      const aiCopyRows = visiblePoolIds.length > 0
        ? await db
            .select({
              poolId: poolAICopy.poolId,
              headline: poolAICopy.headline,
            })
            .from(poolAICopy)
            .where(
              and(
                inArray(poolAICopy.poolId, visiblePoolIds),
                eq(poolAICopy.displayStatus, 'live'),
                gt(poolAICopy.expiresAt, new Date())
              )
            )
        : [];

      const aiHeadlineByPool = new Map<string, string | null>();
      for (const row of aiCopyRows) {
        if (row.headline) {
          aiHeadlineByPool.set(row.poolId, row.headline);
        }
      }

      // Instrument cache hit/miss per pool for observability
      for (const poolId of visiblePoolIds) {
        recordPoolCardCopyCache(aiHeadlineByPool.has(poolId) ? 'hit' : 'miss');
      }

      const poolsWithSocialProof = visiblePools.map((pool: any) => {
        const registrations = sampleRegistrationsByPool.get(pool.id) ?? [];
        const registrationCount = registrationCountByPool.get(pool.id) ?? 0;
        const capacity = resolvePoolCapacity(pool);
        const sampleArchetypes = registrations
          .map((registration) => userArchetypeMap.get(registration.userId))
          .filter((archetype): archetype is string => Boolean(archetype));

        const topArchetypes = topArchetypesByPool.get(pool.id) ?? [];
        const dominantArchetype = topArchetypes[0]?.archetype;
        const accentFamily = getArchetypeFamily(dominantArchetype);
        const hasUserArchetypeMatch = userArchetype
          ? sampleArchetypes.includes(userArchetype)
          : false;

        // ── Oracle Card computation (Phase 1) ──
        const allArchetypes = allArchetypesByPool.get(pool.id) ?? [];
        const oracleFields = computeOracleCardFields({
          pool,
          allArchetypes,
          userArchetype,
          registrationCount,
          now,
        });

        // S2：保底绑定是运营配置，不下发给普通用户（合同 AC-05）
        const {
          guaranteedVenueId: _guaranteedVenueId,
          guaranteedDealId: _guaranteedDealId,
          ...publicPool
        } = pool as any;

        return {
          ...publicPool,
          registrationCount,
          currentParticipants: registrationCount,
          maxParticipants: capacity,
          spotsLeft: Math.max(capacity - registrationCount, 0),
          sampleArchetypes,
          topArchetypes,
          accentFamily,
          aiHeadline: aiHeadlineByPool.get(pool.id) ?? null,
          hasUserArchetypeMatch,
          ...oracleFields,
        };
      });

      logger.info("[EventPools] visible pools for user", {
        userId,
        total: pools.length,
        registeredCount: userRegistrations.length,
        visibleCount: visiblePools.length,
      });

      return res.json(poolsWithSocialProof);
    } catch (error) {
      logger.error(`Error fetching event pools for user ${req.session?.userId}: ${error}`);
      return res.status(500).json({ message: "Failed to fetch event pools" });
    }
  });

  // P1c 游客预告卡 (对标平台 AC-08): guest-safe event preview. NO requireAuth —
  // landing-page guests must reach it. Registered BEFORE /api/event-pools/:id
  // so the param route can never swallow this path. Fail-closed inside
  // lib/guestEventPreview.ts (flag OFF, qualified supply < 3, or the full-pool
  // eligibility cut drops supply below 3 → 200 + []), so this handler never
  // emits an error page. Rate-limited by client IP.
  app.get("/api/event-pools/guest-preview", guestEventPreviewLimiter, async (req: any, res) => {
    const rawCity = req.query?.city;
    const city =
      typeof rawCity === "string" && rawCity.trim() !== "" ? rawCity.trim() : undefined;
    const items = await buildGuestEventPreview(city);
    res.json(items);
  });

  // Get single event pool details
  app.get("/api/event-pools/:id", requireAuth, async (req: any, res) => {
    try {
      const pool = await db.query.eventPools.findFirst({
        where: (pools: any, { eq }: any) => eq(pools.id, req.params.id),
      });

      if (!pool) {
        return res.status(404).json({ message: "Event pool not found" });
      }

      // Get registration count + archetype breakdown
      const registrations = await db.query.eventPoolRegistrations.findMany({
        where: and(
          eq(eventPoolRegistrations.poolId, req.params.id),
          inArray(eventPoolRegistrations.matchStatus, ["pending", "matched"]),
        ),
      });

      const regUserIds = registrations.map((r: any) => r.userId);
      const regUsers = regUserIds.length > 0
        ? await db
            .select({
              id: users.id,
              archetype: sql<string | null>`coalesce(${users.primaryArchetype}, ${users.archetype})`,
            })
            .from(users)
            .where(inArray(users.id, regUserIds))
        : [];

      const sampleArchetypes = regUsers
        .map((u: { archetype: string | null }) => u.archetype)
        .filter((a: string | null): a is string => Boolean(a));

      const archetypeCounts = new Map<string, number>();
      for (const a of sampleArchetypes) {
        archetypeCounts.set(a, (archetypeCounts.get(a) ?? 0) + 1);
      }
      const allArchetypes = Array.from(archetypeCounts.entries())
        .map(([archetype, count]) => ({ archetype, count }))
        .sort((a, b) => b.count - a.count);
      const topArchetypes = allArchetypes.slice(0, 3);

      const accentFamily = getArchetypeFamily(topArchetypes[0]?.archetype);

      // ── Fetch current user's archetype for Oracle Card personalization ──
      const userId = req.session?.userId;
      const [currentUserRow] = userId
        ? await db
            .select({
              archetype: sql<string | null>`coalesce(${users.primaryArchetype}, ${users.archetype})`,
            })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1)
        : [null];
      const userArchetype = currentUserRow?.archetype ?? null;
      const hasUserArchetypeMatch = userArchetype
        ? sampleArchetypes.includes(userArchetype)
        : false;

      // ── Oracle Card computation ──
      const capacity = resolvePoolCapacity(pool);
      const oracleFields = computeOracleCardFields({
        pool,
        allArchetypes,
        userArchetype,
        registrationCount: registrations.length,
        now: new Date(),
      });

      // ── T7 / B6: city-level offered budget tiers (annotated with coverage).
      //    Additive field; client consumption is a follow-up dispatch. The
      //    resolver is fail-open, so this never blocks or empties the payload. ──
      const budgetOptions = await resolveBudgetOptions(pool.city, pool.eventType);

      // S2：保底字段不下发（AC-05）；hasGuaranteedDeal 由服务端按目录资格 + 可兑现判定计算（D7）
      const {
        guaranteedVenueId: _guaranteedVenueId,
        guaranteedDealId: _guaranteedDealId,
        ...publicPool
      } = pool as any;
      const hasGuaranteedDeal = await computeHasGuaranteedDeal({
        guaranteedVenueId: pool.guaranteedVenueId ?? null,
        guaranteedDealId: pool.guaranteedDealId ?? null,
        city: pool.city,
        district: pool.district ?? null,
        eventType: pool.eventType,
      });

      res.json({
        ...publicPool,
        hasGuaranteedDeal,
        registrationCount: registrations.length,
        currentParticipants: registrations.length,
        maxParticipants: capacity,
        spotsLeft: Math.max(capacity - registrations.length, 0),
        sampleArchetypes,
        topArchetypes,
        accentFamily,
        aiHeadline: null,
        hasUserArchetypeMatch,
        budgetOptions,
        ...oracleFields,
      });
    } catch (error) {
      logger.error("Error fetching event pool", { error: String(error), poolId: req.params.id });
      res.status(500).json({ message: "Failed to fetch event pool" });
    }
  });

  // Aggregate persona snapshot for pool registration preview card
  app.get("/api/event-pools/:id/persona-snapshot", requireAuth, async (req: any, res) => {
    try {
      const poolId = req.params.id;
      if (!poolId || typeof poolId !== "string" || poolId.trim() === "") {
        return res.status(400).json({ message: "Invalid pool ID" });
      }
      const userId = req.session?.userId;
      const snapshot = await buildPoolPersonaSnapshot(poolId, userId);

      if (!snapshot) {
        return res.status(404).json({ message: "Event pool not found" });
      }

      res.json(snapshot);
    } catch (error) {
      logger.error("Error fetching persona snapshot", { error: String(error), poolId: req.params.id });
      res.status(500).json({ message: "Failed to fetch persona snapshot" });
    }
  });

  // Get group-fill progress for a pool (lightweight progress tracking)
  app.get("/api/event-pools/:poolId/group-fill", async (req, res) => {
    try {
      const { poolId } = req.params;

      // Count active registrations in this pool. Pending users drive the waiting
      // seat visual, while pending + matched determines whether the whole pool
      // has reached capacity.
      const pendingRegs = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(eventPoolRegistrations)
        .where(
          and(
            eq(eventPoolRegistrations.poolId, poolId),
            eq(eventPoolRegistrations.matchStatus, "pending")
          )
        );

      const activeRegs = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(eventPoolRegistrations)
        .where(
          and(
            eq(eventPoolRegistrations.poolId, poolId),
            sql`${eventPoolRegistrations.matchStatus} in ('pending', 'matched')`
          )
        );

      // Get pool config for min/max group size
      const pool = await db.query.eventPools.findFirst({
        where: (pools: any, { eq }: any) => eq(pools.id, poolId),
        columns: { minGroupSize: true, maxGroupSize: true, targetGroups: true },
      });

      if (!pool) {
        return res.status(404).json({ message: "Event pool not found" });
      }

      const minSize = pool.minGroupSize || 4;
      const maxSize = pool.maxGroupSize || 6;
      const targetGroups = Math.max(pool.targetGroups || 1, 1);
      const capacity = maxSize * targetGroups;
      const pendingFill = pendingRegs[0]?.count || 0;
      const totalFill = activeRegs[0]?.count || 0;
      const currentFill = Math.min(pendingFill, maxSize);
      
      // Progress is based on reaching minSize, capped at 100%
      const progress = Math.min((currentFill / minSize) * 100, 100);

      res.json({
        currentFill,
        totalFill,
        capacity,
        isFull: totalFill >= capacity,
        minGroupSize: minSize,
        maxGroupSize: maxSize,
        targetGroups,
        progress,
      });
    } catch (error) {
      logger.error("Error fetching group-fill progress", { error: String(error), poolId: req.params.poolId });
      res.status(500).json({ message: "Failed to fetch group-fill progress" });
    }
  });

  // User register for event pool with preferences
  app.post("/api/event-pools/:id/register", requireAuth, async (req, res) => {
    try {
      const poolId = req.params.id;
      const userId = getAuthenticatedUserId(req);
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Feature flag kill-switch for emergency registration disable
      if (!(await getFeatureFlag("registrationEnabled", true))) {
        return res.status(503).json({
          message: "Registration is temporarily unavailable",
          code: "REGISTRATION_DISABLED",
        });
      }

      // Check if pool exists and is active, and load user's preference DNA
      const [pool, user] = await Promise.all([
        db.query.eventPools.findFirst({
          where: (pools: any, { eq }: any) => eq(pools.id, poolId)
        }),
        db.query.users.findFirst({
          where: (u: any, { eq }: any) => eq(u.id, userId),
          columns: {
            id: true,
            archetype: true,
            primaryArchetype: true,
            defaultPreferenceStrictness: true,
            defaultAcceptPairs: true,
            defaultGenderComposition: true,
            defaultPreferredDistricts: true,
            defaultKolComfort: true,
          },
        }),
      ]);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!pool) {
        return res.status(404).json({ message: "Event pool not found" });
      }

      const dna = resolveEffectivePreferenceDNA(user);
      const preferenceDNA: EventPoolRegistrationPreferenceDNA = {
        strictness: dna.strictness,
        acceptPairs: dna.acceptPairs,
        genderComposition: dna.genderComposition,
        preferredDistricts: dna.preferredDistricts,
        kolComfort: dna.kolComfort,
      };

      // T6-strict required-budget gate (decision B5: min(1) = yes). Enforced at
      // the funnel, not on the shared insert schema — legitimate direct-Drizzle
      // writers omit budget. See sprint-contract.budget-t6-strict-20260916 §3.
      assertBudgetTierSupplied(req.body);

      const { invitationCode, values: validatedData } = buildEventPoolRegistrationInsert({
        poolId,
        userId,
        payload: req.body,
        preferenceDNA,
      });

      // Check if user already registered
      const existingReg = await db.query.eventPoolRegistrations.findFirst({
        where: (regs: any, { eq, and }: any) => and(
          eq(regs.poolId, poolId),
          eq(regs.userId, userId)
        )
      });

      if (existingReg) {
        // Duplicate registration is a terminal joined state, not a failure:
        // carry the machine-readable code (same contract as
        // register-with-payment below) so clients can map it to the
        // AlreadyJoined/success surface instead of a generic error card whose
        // retry can never succeed.
        return res.status(400).json({
          message: "你已经报名过这个活动了",
          code: "ALREADY_REGISTERED",
        });
      }

      const [registrationCountRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(eventPoolRegistrations)
        .where(
          and(
            eq(eventPoolRegistrations.poolId, poolId),
            inArray(eventPoolRegistrations.matchStatus, ["pending", "matched"]),
          ),
        );

      const availability = describePoolRegistrationAvailability(
        {
          status: pool.status,
          registrationDeadline: pool.registrationDeadline,
          minGroupSize: pool.minGroupSize,
          maxGroupSize: pool.maxGroupSize,
          targetGroups: pool.targetGroups,
          isTestPool: pool.isTestPool,
        },
        registrationCountRow?.count ?? 0,
      );

      if (!availability.allowed) {
        const alternatives =
          availability.code === "POOL_FULL"
            ? await findPoolOverflowAlternatives(poolId)
            : [];
        return res.status(availability.status).json({
          message: availability.message,
          code: availability.code,
          ...(alternatives.length > 0 ? { alternatives } : {}),
        });
      }

      // ── Entitlement gate ─────────────────────────────────────────────
      // Single source of truth: resolveEntitlementMode() (lib/entitlement.ts)
      // mirrors these semantics verbatim for the auth-response signal.
      // APP_MODE=test bypasses entitlement storage because local test DBs may
      // omit `subscriptions` and `event_credit_grants`; staging single-test
      // mode must still exercise the real payment path.
      const { mode: entitlementMode, availableEventCredits } =
        await resolveEntitlementMode(userId);

      if (!entitlementMode) {
        return res.status(403).json({ 
          message: "Subscription or event pack required",
          requiresSubscription: true,
          requiresEventPack: true,
          availableEventCredits,
          code: "NO_ACTIVE_ENTITLEMENT"
        });
      }

      // Validate invitation/referral code if provided
      let invitationId: string | undefined;
      let inviterId: string | undefined;
      let referralCodeId: string | undefined;
      // 双人成行 S1: duo-binding outcome surfaced on the registration response
      // (undefined unless the presented code is a duo invitation).
      let duoBinding: DuoBindingResult | undefined;
      if (invitationCode) {
        // First check if it's an invitation code
        const [invitation] = await db
          .select()
          .from(invitations)
          .where(eq(invitations.code, invitationCode))
          .limit(1);

        let referral: { id: string; userId: string } | undefined;
        if (!invitation) {
          // Not an invitation code — check if it's a referral code
          [referral] = await db
            .select({ id: referralCodes.id, userId: referralCodes.userId })
            .from(referralCodes)
            .where(eq(referralCodes.code, invitationCode))
            .limit(1);

        }

        // S1 (one-partner-per-pool): pre-fetch the duo-binding facts BEFORE the
        // attribution decision so the shared resolver stays pure. Scoped to
        // duo invitations for THIS pool — a mismatched-pool code discards as
        // pool_mismatch before the guard is consulted, so the probes are
        // skipped there. Refusal never blocks registration: the invitation_uses
        // write (and the total_acceptances increment) is simply skipped.
        const duoAvailability =
          invitation &&
          invitation.invitationType === "duo" &&
          invitation.poolId === poolId
            ? await resolveDuoBindingAvailability(db, {
                poolId,
                userId,
                invitationId: invitation.id,
              })
            : undefined;

        const attribution = resolveOptionalRegistrationAttribution({
          userId,
          poolId,
          invitation,
          referral,
          duo: duoAvailability,
        });

        duoBinding = resolveDuoBindingResult({
          invitationType: invitation?.invitationType,
          attribution,
        });

        if (attribution.kind === "invitation") {
          invitationId = attribution.invitationId;
          inviterId = attribution.inviterId;
        } else if (attribution.kind === "referral") {
          referralCodeId = attribution.referralCodeId;
          inviterId = attribution.inviterId;
        } else {
          const source = isSessionPendingReferralCode(
            invitationCode,
            req.session?.pendingReferralCode,
          )
            ? "session"
            : "request";

          logger.warn("Discarding unusable attribution during pool registration", {
            poolId,
            userId,
            reason: attribution.reason,
            source,
          });

          if (source === "session") {
            req.session.pendingReferralCode = undefined;
          }
        }
      }

      const registration = await db.transaction(async (tx: DbTransaction) => {
        const [createdRegistration] = await tx
          .insert(eventPoolRegistrations)
          .values(validatedData)
          .returning();

        if (entitlementMode === "event_pack") {
          try {
            await eventCreditsRepo.consumeCreditForPoolRegistration(tx, {
              userId,
              poolId,
              registrationId: createdRegistration.id,
            });
          } catch (error) {
            const legacyCreditConsumed = await eventCreditsRepo.consumeLegacyUserCreditForPoolRegistration(tx, {
              userId,
            });
            if (!legacyCreditConsumed) {
              throw error;
            }
          }
        }

        if (invitationId && inviterId) {
          const [existingUse] = await tx
            .select({ id: invitationUses.id })
            .from(invitationUses)
            .where(and(
              eq(invitationUses.invitationId, invitationId),
              eq(invitationUses.inviteeId, userId),
            ))
            .limit(1);

          if (!existingUse) {
            await tx.insert(invitationUses).values({
              invitationId,
              inviteeId: userId,
              poolRegistrationId: createdRegistration.id,
            });

            await tx.update(invitations)
              .set({ totalAcceptances: sql`COALESCE(total_acceptances, 0) + 1` })
              .where(eq(invitations.id, invitationId));
          }
        }

        if (referralCodeId) {
          const [existingConversion] = await tx
            .select({ id: referralConversions.id })
            .from(referralConversions)
            .where(eq(referralConversions.invitedUserId, userId))
            .limit(1);

          if (!existingConversion) {
            await tx.insert(referralConversions).values({
              referralCodeId,
              invitedUserId: userId,
            });

            await tx.update(referralCodes)
              .set({ totalConversions: sql`COALESCE(total_conversions, 0) + 1` })
              .where(eq(referralCodes.id, referralCodeId));
          }
        }

        return createdRegistration;
      });

      // Invalidate Predictive Shell caches so Discover/Events reflect new state.
      shellCache.invalidateUser(userId);

      // Growth XP (2026-12-02): one award per user per pool; the ledger's
      // partial unique index turns repeats into no-ops.
      void awardEventXpOnce(userId, 'event_register', poolId);

      // Clear pending referral code from session after successful use
      if (req.session?.pendingReferralCode) {
        req.session.pendingReferralCode = undefined;
        req.session.save?.(() => {});
      }

      // Trigger realtime matching scan after registration (fire and forget with error handling)
      // Import at top: import { scanPoolAndMatch } from "./poolRealtimeMatchingService";
      const { scanPoolAndMatch } = await import("../../poolRealtimeMatchingService");
      
      // Async trigger (don't block response)
      scanPoolAndMatch(poolId, "realtime", "user_registration").catch((err: any) =>  {
        logger.error(`[Realtime Matching] Scan failed after registration:`, err);
        // Error logged, operation continues
      });

      // Fire-and-forget: regenerate AI card copy when archetype mix changes
      const { generateAndSavePoolCardCopy } = await import("../../ai/workers/poolCardCopyWorker");
      generateAndSavePoolCardCopy(poolId).catch((err: any) => {
        logger.error(`[poolCardCopyWorker] Failed to regenerate copy after registration ${poolId}:`, err);
      });

      // Silently backfill empty profile fields from registration data (fire-and-forget)
      enrichProfileFromRegistration({
        userId: registration.userId,
        eventIntent: registration.eventIntent ?? undefined,
        preferredLanguages: registration.preferredLanguages ?? undefined,
        dietaryRestrictions: registration.dietaryRestrictions ?? undefined,
      }).catch((err: any) => {
        // Log but don't fail the registration
        logger.error("[profileEnrichment] Failed to enrich profile:", err);
      });

      logger.info("Registered for event pool", {
        poolId,
        userId,
        entitlementMode,
        registrationId: registration.id,
      });

      res.json({
        ...registration,
        entitlementMode,
        // 双人成行 S1: present only when a duo code was presented; a refused
        // binding reports { state: "unavailable", reason } and never fails the
        // registration itself.
        duoBinding,
      });

      // Fire-and-forget: if the pool just reached capacity, notify registered users.
      // Skipped for test-only pools (单人调试局 / matching-test), which sit at
      // capacity by design — bots don't read notifications and the tester gets
      // a meaningless "pool full" broadcast on every debug run.
      if (!pool.isTestPool) {
        (async () => {
          try {
            const [{ count }] = await db
              .select({ count: sql<number>`count(*)::int` })
              .from(eventPoolRegistrations)
              .where(eq(eventPoolRegistrations.poolId, poolId));

            const capacity = resolvePoolCapacity(pool);
            if (count >= capacity) {
              const registeredUserRows = await db
                .select({ userId: eventPoolRegistrations.userId })
                .from(eventPoolRegistrations)
                .where(eq(eventPoolRegistrations.poolId, poolId));

              const registeredUserIds: string[] = registeredUserRows.map((r: { userId: string }) => r.userId);

              await Promise.all(
                registeredUserIds.map((registeredUserId: string) =>
                  storage.createNotification({
                    userId: registeredUserId,
                    category: 'activities',
                    type: 'pool_full',
                    title: '活动池已满员',
                    message: `「${pool.title}」报名已满，匹配即将开始`,
                    relatedResourceId: poolId,
                  })
                )
              );

              wsService.broadcastToUsers(registeredUserIds, {
                type: 'POOL_FULL',
                data: {
                  poolId,
                  poolTitle: pool.title,
                  totalRegistrations: count,
                  capacity,
                },
                timestamp: new Date().toISOString(),
              });

              logger.info("Pool reached capacity; pool_full notifications sent", {
                poolId,
                capacity,
                totalRegistrations: count,
              });
            }
          } catch (poolFullErr) {
            logger.error("Failed to send pool_full notifications", {
              poolId,
              error: poolFullErr instanceof Error ? poolFullErr.message : String(poolFullErr),
            });
          }
        })();
      }

      // Best-effort geolocation capture at pool registration.
      captureLocationSnapshot(req, "pool_registration", userId).catch(() => {});
    } catch (error: any) {
      logger.error("Failed to register for event pool", {
        route: "/api/event-pools/:id/register",
        poolId: req.params.id,
        userId: (req.user as User | undefined)?.id,
        code: typeof error?.code === "string" ? error.code : undefined,
        error: error instanceof Error ? error.message : String(error),
      });

      // T6-strict: budget validation failures carry their own machine code.
      // Mapping them to REGISTRATION_FAILED ("提交没成功，再试一次") was wrong —
      // retrying the same invalid value can never succeed (2026-09-10 class).
      if (error instanceof BudgetTierValidationError) {
        return res.status(400).json({ message: error.message, code: error.code });
      }

      if (error?.code === "23505" || error?.cause?.code === "23505") {
        // Unique-violation on (pool_id, user_id) — same terminal-joined
        // contract as the pre-check above (code required for client mapping).
        return res.status(400).json({
          message: "你已经报名过这个活动了",
          code: "ALREADY_REGISTERED",
        });
      }

      if (error instanceof Error && error.message === "No available event-pack credits remain") {
        return res.status(403).json({
          message: "No available event-pack credits remain",
          requiresSubscription: true,
          requiresEventPack: true,
          code: "NO_AVAILABLE_EVENT_PACK_CREDITS",
        });
      }

      if (error instanceof Error && "validationErrors" in error) {
        return res.status(400).json({
          message: "Invalid registration payload",
          code: "REGISTRATION_FAILED",
        });
      }

      res.status(500).json({ 
        message: "Failed to register for event pool",
        code: "REGISTRATION_FAILED",
      });
    }
  });

  // Unified register-with-payment: creates payment + auto-registers on fulfillment.
  // For users who do NOT have an active subscription or event-pack credits.
  app.post("/api/event-pools/:poolId/register-with-payment", requireAuth, async (req, res) => {
    try {
      const poolId = req.params.poolId;
      const userId = getAuthenticatedUserId(req) as string;

      if (!(await getFeatureFlag("registrationEnabled", true))) {
        return res.status(503).json({
          message: "报名暂不可用，请稍后重试",
          code: "REGISTRATION_DISABLED",
        });
      }

      if (!(await getFeatureFlag("paymentsEnabled", false))) {
        return res.status(503).json({
          message: "支付功能暂不可用，请稍后重试",
          code: "PAYMENTS_DISABLED",
        });
      }

      // T6-strict required-budget gate (decision B5: min(1) = yes) — same
      // funnel policy as /register above.
      assertBudgetTierSupplied(req.body);

      const { invitationCode, values: validatedData } = buildEventPoolRegistrationInsert({
        poolId,
        userId,
        payload: req.body,
      });

      // Check if pool exists and is active
      const pool = await db.query.eventPools.findFirst({
        where: (pools: any, { eq }: any) => eq(pools.id, poolId)
      });

      if (!pool) {
        return res.status(404).json({ message: "活动不存在", code: "POOL_NOT_FOUND" });
      }

      // Check duplicates
      const existingReg = await db.query.eventPoolRegistrations.findFirst({
        where: (regs: any, { eq, and }: any) => and(
          eq(regs.poolId, poolId),
          eq(regs.userId, userId)
        )
      });

      if (existingReg) {
        return res.status(400).json({ message: "你已经报名过这个活动了", code: "ALREADY_REGISTERED" });
      }

      // Check capacity
      const [registrationCountRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(eventPoolRegistrations)
        .where(
          and(
            eq(eventPoolRegistrations.poolId, poolId),
            inArray(eventPoolRegistrations.matchStatus, ["pending", "matched"]),
          ),
        );

      const availability = describePoolRegistrationAvailability(
        {
          status: pool.status,
          registrationDeadline: pool.registrationDeadline,
          minGroupSize: pool.minGroupSize,
          maxGroupSize: pool.maxGroupSize,
          targetGroups: pool.targetGroups,
          isTestPool: pool.isTestPool,
        },
        registrationCountRow?.count ?? 0,
      );

      if (!availability.allowed) {
        const messageMap: Record<string, string> = {
          POOL_CANCELLED: "该活动已取消",
          POOL_CLOSED: "该活动已停止报名",
          REGISTRATION_DEADLINE_PASSED: "报名已截止",
          POOL_FULL: "该活动已满员",
        };
        const alternatives =
          availability.code === "POOL_FULL"
            ? await findPoolOverflowAlternatives(poolId)
            : [];
        return res.status(availability.status).json({
          message: messageMap[availability.code] ?? availability.message,
          code: availability.code,
          ...(alternatives.length > 0 ? { alternatives } : {}),
        });
      }

      // Get pricing from admin portal
      const testPrice = getTestPriceCents();
      let originalAmount: number;
      if (testPrice !== null) {
        originalAmount = testPrice;
      } else {
        const pricing = await storage.getActivePricingSettings().catch(() => []);
        const eventSinglePlan = pricing.find((item: any) => item.planType === "event_single");
        originalAmount = eventSinglePlan?.priceInCents ?? 8800;
      }

      // Validate optional coupon code
      let couponId: string | undefined;
      const couponCode = typeof req.body?.couponCode === "string" ? req.body.couponCode.trim() : "";
      if (couponCode) {
        const couponValidation = await resolveCouponValidation(userId, couponCode, originalAmount);
        if (!couponValidation.valid) {
          return res.status(400).json({ message: couponValidation.message, code: couponValidation.code ?? "INVALID_COUPON" });
        }
        couponId = couponValidation.couponId;
      }

      // Collect the full registration payload to store on the payment row
      const eventRegistrationPayload = {
        poolId,
        budgetRange: validatedData.budgetRange ?? [],
        preferredLanguages: validatedData.preferredLanguages ?? [],
        eventIntent: validatedData.eventIntent ?? [],
        cuisinePreferences: validatedData.cuisinePreferences ?? [],
        dietaryRestrictions: validatedData.dietaryRestrictions ?? [],
        tasteIntensity: validatedData.tasteIntensity ?? [],
        barThemes: validatedData.barThemes ?? [],
        alcoholComfort: validatedData.alcoholComfort ?? [],
        barBudgetRange: validatedData.barBudgetRange ?? [],
        // 双人成行: duo/invitation codes must survive the payment hop so the
        // fulfillment path can bind the invitee (write invitation_uses).
        invitationCode: invitationCode ?? null,
      };

      // Create WeChat Pay prepay via payment service
      const user = await storage.getUser(userId);
      const paymentOpenId = user?.wechatOpenId?.trim();
      if (!paymentOpenId) {
        return res.status(400).json({ message: "微信身份未绑定，请重新登录", code: "WECHAT_BINDING_REQUIRED" });
      }

      const paymentResult = await paymentService.createMiniProgramPayment({
        userId,
        paymentType: "event",
        relatedId: poolId,
        originalAmount,
        couponId,
        eventRegistrationPayload,
        clientIp: req.ip || req.socket.remoteAddress || "127.0.0.1",
        openid: paymentOpenId,
      });

      logger.info("Register-with-payment payment created", {
        poolId,
        userId,
        paymentId: paymentResult.paymentId,
        wechatOrderId: paymentResult.wechatOrderId,
        originalAmount,
      });

      res.json({
        paymentId: paymentResult.paymentId,
        wechatOrderId: paymentResult.wechatOrderId,
        timeStamp: paymentResult.timeStamp,
        nonceStr: paymentResult.nonceStr,
        package: paymentResult.package,
        signType: paymentResult.signType,
        paySign: paymentResult.paySign,
        outTradeNo: paymentResult.wechatOrderId,
      });
    } catch (error: any) {
      logger.error("Failed to create register-with-payment", {
        route: "/api/event-pools/:poolId/register-with-payment",
        poolId: req.params.poolId,
        userId: (req.user as User | undefined)?.id,
        code: typeof error?.code === "string" ? error.code : undefined,
        error: error instanceof Error ? error.message : String(error),
      });

      // T6-strict: surface budget validation codes verbatim instead of
      // collapsing to PAYMENT_CREATION_FAILED (retry cannot succeed).
      if (error instanceof BudgetTierValidationError) {
        return res.status(400).json({ message: error.message, code: error.code });
      }

      // Coupon full-cover guard (2026-10-12): coded 400, not a 500 — retrying
      // the same coupon can never succeed.
      if (error instanceof CouponFullDiscountError) {
        return res.status(400).json({ message: error.message, code: error.code });
      }

      if (error?.code === "23505" || error?.cause?.code === "23505") {
        return res.status(400).json({ message: "你已经报名过这个活动了", code: "ALREADY_REGISTERED" });
      }

      res.status(500).json({
        message: "支付创建失败，请稍后重试",
        code: "PAYMENT_CREATION_FAILED",
      });
    }
  });

  // Get user's pool registrations
  app.get("/api/my-pool-registrations", requireAuth, async (req, res) => {
    try {
      const anyReq = req as any;
      const session = anyReq.session;
      const reqUser = anyReq.user;

      // 尽量兼容不同的 user 存放方式：req.user / session.userId / session.user.id
      const userId: string | undefined =
        reqUser?.id ||
        session?.userId ||
        session?.user?.id;

      logger.info("[MyPoolRegistrations] identity debug:", {
        hasReqUser: !!reqUser,
        hasSession: !!session,
        sessionUserId: session?.userId,
        sessionUser: session?.user,
        finalUserId: userId,
      });

      if (!userId) {
        logger.error("[MyPoolRegistrations] No user on request/session");
        return res.status(401).json({ message: "Unauthorized" });
      }

      logger.info("[MyPoolRegistrations] fetching registrations for userId:", { userId });

      const registrations = await db
        .select({
          id: eventPoolRegistrations.id,
          poolId: eventPoolRegistrations.poolId,
          budgetRange: eventPoolRegistrations.budgetRange,
          preferredLanguages: eventPoolRegistrations.preferredLanguages,
          eventIntent: eventPoolRegistrations.eventIntent,
          matchStatus: eventPoolRegistrations.matchStatus,
          assignedGroupId: eventPoolRegistrations.assignedGroupId,
          matchScore: eventPoolRegistrations.matchScore,
          registeredAt: eventPoolRegistrations.registeredAt,
          // Pool details
          poolTitle: eventPools.title,
          poolEventType: eventPools.eventType,
          poolCity: eventPools.city,
          poolDistrict: eventPools.district,
          poolDateTime: eventPools.dateTime,
          poolStatus: eventPools.status,
          poolOperatorReviewStatus: eventPools.operatorReviewStatus,
          poolIsTestPool: eventPools.isTestPool,
          theme: eventPoolGroups.theme,
          subtitle: eventPoolGroups.subtitle,
          vibe: eventPoolGroups.vibe,
          themeEmoji: eventPoolGroups.themeEmoji,
          highlights: eventPoolGroups.themeHighlights,
          venueName: eventPoolGroups.venueName,
          venueAddress: eventPoolGroups.venueAddress,
          finalDateTime: eventPoolGroups.finalDateTime,
          groupOperatorReviewStatus: eventPoolGroups.operatorReviewStatus,
        })
        .from(eventPoolRegistrations)
        .innerJoin(eventPools, eq(eventPoolRegistrations.poolId, eventPools.id))
        .leftJoin(eventPoolGroups, eq(eventPoolRegistrations.assignedGroupId, eventPoolGroups.id))
        .where(eq(eventPoolRegistrations.userId, userId))
        .orderBy(desc(eventPoolRegistrations.registeredAt));

      logger.info("[MyPoolRegistrations] base registrations count:", { count: registrations.length });

      // Phase 0 安心补位 (AC-9): server-computed cancelPolicy per registration.
      // The client never reads feature flags directly; the field is omitted
      // entirely when both flags are off (legacy-safe encoding).
      const [preRevealRefundEnabled, noRefundAfterReveal] = await Promise.all([
        getFeatureFlag("preRevealRefundEnabled"),
        getFeatureFlag("noRefundAfterReveal"),
      ]);

      const registrationIds = (registrations as any[]).map((registration: any) => registration.id);
      const registrationPoolIds = Array.from(
        new Set((registrations as any[]).map((registration: any) => registration.poolId)),
      );

      const inviteUses = registrationIds.length > 0
        ? await db
            .select({
              poolRegistrationId: invitationUses.poolRegistrationId,
              invitationId: invitationUses.invitationId,
              inviteeId: invitationUses.inviteeId,
            })
            .from(invitationUses)
            .where(inArray(invitationUses.poolRegistrationId, registrationIds))
        : [];

      const inviteUseByRegistrationId = new Map<
        string,
        { poolRegistrationId: string; invitationId: string | null; inviteeId: string | null }
      >(
        inviteUses.map((inviteUse: {
          poolRegistrationId: string;
          invitationId: string | null;
          inviteeId: string | null;
        }) => [inviteUse.poolRegistrationId, inviteUse]),
      );

      const invitationIds = Array.from(
        new Set(
          inviteUses
            .map((inviteUse: { invitationId: string | null }) => inviteUse.invitationId)
            .filter((invitationId: string | null): invitationId is string => Boolean(invitationId)),
        ),
      );

      const invitationRows = invitationIds.length > 0
        ? await db
            .select({
              id: invitations.id,
              code: invitations.code,
              inviterId: invitations.inviterId,
            })
            .from(invitations)
            .where(inArray(invitations.id, invitationIds as string[]))
        : [];

      const invitationById = new Map<string, { id: string; code: string; inviterId: string }>(
        invitationRows.map((invitation: { id: string; code: string; inviterId: string }) => [invitation.id, invitation]),
      );

      const userInvitations = await db
        .select({ id: invitations.id })
        .from(invitations)
        .where(eq(invitations.inviterId, userId))
        .limit(10);

      const userInvitationIds = userInvitations.map((invitation: { id: string }) => invitation.id);

      const relatedInviteUses = userInvitationIds.length > 0 && registrationPoolIds.length > 0
        ? await db
            .select({
              invitationId: invitationUses.invitationId,
              inviteeId: invitationUses.inviteeId,
              poolId: eventPoolRegistrations.poolId,
            })
            .from(invitationUses)
            .innerJoin(
              eventPoolRegistrations,
              eq(invitationUses.poolRegistrationId, eventPoolRegistrations.id),
            )
            .where(
              and(
                inArray(invitationUses.invitationId, userInvitationIds),
                inArray(eventPoolRegistrations.poolId, registrationPoolIds),
              ),
            )
        : [];

      const relatedInviteUseByPoolId = new Map<string, { inviteeId: string | null }>();
      for (const relatedInviteUse of relatedInviteUses) {
        if (!relatedInviteUseByPoolId.has(relatedInviteUse.poolId)) {
          relatedInviteUseByPoolId.set(relatedInviteUse.poolId, {
            inviteeId: relatedInviteUse.inviteeId,
          });
        }
      }

      const relatedUserIds = Array.from(
        new Set(
          [
            ...invitationRows.map((invitation: { inviterId: string }) => invitation.inviterId),
            ...Array.from(relatedInviteUseByPoolId.values()).map((inviteUse) => inviteUse.inviteeId),
          ].filter((candidate): candidate is string => Boolean(candidate)),
        ),
      );

      const relatedUsers = relatedUserIds.length > 0
        ? await db
            .select({
              id: users.id,
              displayName: users.displayName,
              firstName: users.firstName,
              lastName: users.lastName,
            })
            .from(users)
            .where(inArray(users.id, relatedUserIds))
        : [];

      const relatedUserMap = new Map<string, string>(
        relatedUsers.map((relatedUser: {
          id: string;
          displayName: string | null;
          firstName: string | null;
          lastName: string | null;
        }) => [
          relatedUser.id,
          relatedUser.displayName ||
            `${relatedUser.firstName || ""} ${relatedUser.lastName || ""}`.trim() ||
            "好友",
        ]),
      );

      const enrichedRegistrations = (registrations as any[]).map((reg: any) => {
        const { poolIsTestPool, ...regFields } = reg;
        const inviteUse = inviteUseByRegistrationId.get(reg.id);
        let invitationRole: "inviter" | "invitee" | null = null;
        let relatedUserName: string | null = null;

        if (inviteUse?.invitationId) {
          const invitation = invitationById.get(inviteUse.invitationId);
          if (invitation?.inviterId) {
            invitationRole = "invitee";
            relatedUserName = relatedUserMap.get(invitation.inviterId) ?? "好友";
          }
        } else {
          const relatedInviteUse = relatedInviteUseByPoolId.get(reg.poolId);
          if (relatedInviteUse?.inviteeId) {
            invitationRole = "inviter";
            relatedUserName = relatedUserMap.get(relatedInviteUse.inviteeId) ?? "好友";
          }
        }

        const cancelPolicy = computeRegistrationCancelPolicy({
          matchStatus: reg.matchStatus,
          isTestPool: poolIsTestPool,
          preRevealRefundEnabled,
          noRefundAfterReveal,
        });

        return {
          ...regFields,
          highlights: Array.isArray(reg.highlights) ? reg.highlights : [],
          invitationRole,
          relatedUserName,
          ...(cancelPolicy ? { cancelPolicy } : {}),
        };
      });

      logger.info("[MyPoolRegistrations] enriched registrations:", { enrichedRegistrations });

      res.json(enrichedRegistrations);
    } catch (error) {
      logger.error("Error fetching user pool registrations:", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch registrations" });
    }
  });


    // 取消盲盒报名（从活动池中移除当前用户的报名记录）
    app.delete('/api/pool-registrations/:id', requireAuth, async (req: any, res) => {
      try {
        logger.info('[MyPoolRegistrationsCancel] route hit for /api/pool-registrations/:id', {
          method: req.method,
          originalUrl: req.originalUrl,
          params: req.params,
          sessionUserId: req.session?.userId,
        });

        const userId = req.session.userId;
        if (!userId) return res.status(401).json({ message: "Unauthorized" });

        const { id } = req.params;

        if (!userId) {
          logger.error('[MyPoolRegistrationsCancel] No userId in session');
          return res.status(401).json({ message: 'Unauthorized' });
        }

        logger.info('[MyPoolRegistrationsCancel] attempting to delete registration', {
          userId,
          registrationId: id,
        });

        // Phase 0 安心补位 (2026-08-27, sprint post-reveal-phase0): the shared
        // orchestrator selects legacy / pre-reveal-refund / post-reveal-no-refund
        // by the two feature flags × the registration's matchStatus. Flags off
        // = byte-identical legacy behavior. Parity with the blind-box cancel
        // path is via the same helper (contract AC-12).
        const result = await cancelPoolRegistrationWithPolicy({
          registrationId: id,
          userId,
          logPrefix: '[MyPoolRegistrationsCancel]',
        });

        if (!result.ok) {
          return res.status(result.status).json({
            message: result.message,
            ...(result.code ? { code: result.code } : {}),
          });
        }

        logger.info('[MyPoolRegistrationsCancel] cancel complete', {
          userId,
          registrationId: id,
          branch: result.branch,
          refundedMoney: result.refundedMoney,
          reversedCredit: result.reversedCredit,
          remainingCount: result.remainingCount,
          collapsed: result.collapsed,
        });

        return res.json({
          ok: true,
          cancelledRegistrationIds: [result.registrationId],
          policy: result.branch,
        });
      } catch (error) {
        logger.error('[MyPoolRegistrationsCancel] error while cancelling registration', { error: String(error) });
        return res.status(500).json({ message: 'Failed to cancel pool registration' });
      }
    });

    // Get pool group details (members + activity info)
    app.get("/api/pool-groups/:groupId", requireAuth, async (req, res) => {
      try {
        const groupId = req.params.groupId;
        const userId = (req.session as any).userId as string;

        // Group + membership (single gate shared with GET /recap).
        const membership = await loadPoolGroupMembership(groupId, userId);
        if (!membership.ok) {
          return res.status(membership.status).json(membership.body);
        }
        const { group, userRegistration } = membership;

        // Get pool info
        const pool = await db.query.eventPools.findFirst({
          where: (pools: any, { eq }: any) => eq(pools.id, group.poolId),
        });

        if (!pool) {
          return res.status(404).json({ message: "Event pool not found", code: "POOL_NOT_FOUND" });
        }

        // Get all group members with their profile info
        const members = await db
          .select({
            userId: users.id,
            displayName: users.displayName,
            profileImageUrl: users.profileImageUrl,
            wechatAvatarUrl: users.wechatAvatarUrl,
            isTestBot: users.isTestBot,
            // V4 users + matching-test bots only populate primary_archetype;
            // legacy rows only have archetype (nameCn). Coalesce so both work.
            archetype: sql<string | null>`coalesce(${users.primaryArchetype}, ${users.archetype})`,
            topInterests: users.interestsRankedTop3,
            birthdate: users.birthdate,
            // UPDATED: Use 3-tier industry classification
            industryNicheLabel: users.industryNicheLabel,
            industryCategoryLabel: users.industryCategoryLabel,
            ageVisible: users.ageVisibility,
            industryVisible: users.workVisibility,
            gender: users.gender,
            educationLevel: users.educationLevel,
            hometownRegionCity: users.hometownRegionCity,
            hometownAffinityOptin: users.hometownAffinityOptin,
            educationVisible: users.educationVisibility,
            relationshipStatus: users.relationshipStatus,
            // Event-specific preferences from registration
            intent: eventPoolRegistrations.eventIntent,
          })
          .from(eventPoolRegistrations)
          .innerJoin(users, eq(eventPoolRegistrations.userId, users.id))
          .where(eq(eventPoolRegistrations.assignedGroupId, groupId));

        const memberSummaries = members.map((member: (typeof members)[number]) => ({
          userId: member.userId,
          displayName: member.displayName,
          avatarUrl: member.isTestBot
            ? member.profileImageUrl || member.wechatAvatarUrl
            : null,
          archetype: member.archetype,
          topInterests: member.topInterests,
          ageLabel: formatAge(member.birthdate, member.ageVisible ?? 'hide_all'),
          industryNicheLabel: member.industryNicheLabel,
          industryCategoryLabel: member.industryCategoryLabel,
          ageVisible: member.ageVisible !== 'hide_all',
          industryVisible: member.industryVisible !== 'hide_all',
          gender: member.gender,
          educationLevel: member.educationLevel,
          hometownRegionCity: member.hometownRegionCity,
          hometownAffinityOptin: member.hometownAffinityOptin,
          educationVisible: member.educationVisible !== 'hide_all',
          relationshipStatus: member.relationshipStatus,
          intent: member.intent,
        }));

        const venueDeal = await getGroupVenueDeal({
          venueId: group.venueId ?? null,
          venueName: group.venueName ?? null,
          assignmentStatus: group.venueAssignmentStatus ?? null,
          poolGuaranteedVenueId: pool.guaranteedVenueId ?? null,
          poolGuaranteedDealId: pool.guaranteedDealId ?? null,
        });

        res.json({
          group: {
            id: group.id,
            groupNumber: group.groupNumber,
            memberCount: group.memberCount,
            matchScore: group.overallScore,
            avgPairScore: group.avgChemistryScore, // stored as avgChemistryScore in DB (= avgPairScore)
            diversityScore: group.diversityScore,
            energyBalance: group.energyBalance,
            matchExplanation: group.matchExplanation,
            theme: group.theme,
            subtitle: group.subtitle,
            vibe: group.vibe,
            themeEmoji: group.themeEmoji,
            highlights: Array.isArray(group.themeHighlights) ? group.themeHighlights : [],
            venueName: group.venueName,
            venueAddress: group.venueAddress,
            venueAssignmentStatus: group.venueAssignmentStatus,
            venueAssignmentReason: group.venueAssignmentReason,
            // S2：唯一一张可兑现权益（D5/D6）；未 assigned / 失效 / 保底跨店均为 null
            venueDeal,
            finalDateTime: group.finalDateTime,
            status: group.status,
          },
          pool: {
            id: pool.id,
            title: pool.title,
            description: pool.description,
            eventType: pool.eventType,
            city: pool.city,
            district: pool.district,
            dateTime: pool.dateTime,
            // 2026-12-08: group.status is not written by the completion sweep,
            // so the terminal squad page needs the pool's own lifecycle status
            // to tell 已结束 from 已取消.
            status: pool.status,
            // S3：保底真值随同一响应下发，避免两次请求之间的状态竞争
            hasGuaranteedDeal: await computeHasGuaranteedDeal(pool),
            // 「当前保底仍有效」与「这桌基于保底绑定成局」是两个事实：
            // 权益被撤销后前者变 false，后者仍为 true，页面据此显示「已调整」而不是静默消失。
            hasGuaranteedDealBinding: Boolean(pool.guaranteedVenueId && pool.guaranteedDealId),
          },
          members: memberSummaries,
          // Reveal fact for THIS viewer, server-owned (2026-11-11). The sealed
          // Events card must know whether this table is still unopened for them;
          // a device-local flag made a second device re-offer the ceremony.
          viewer: {
            revealedAt: userRegistration.revealedAt ?? null,
          },
        });
      } catch (error) {
        logger.error("Error fetching pool group details:", { error: String(error) });
        res.status(500).json({ message: "Failed to fetch group details" });
      }
    });

    // 活动回顾 (2026-12-07, spec
    // docs/design/2026-12-07-event-recap-snapshot-spec.md §4).
    //
    // The durable recap of a finished table, captured at the social-icebreaker
    // TTL sweep before the live session was tombstoned. `null` is a NORMAL 200
    // response: a table that never reached the recap phase has no artifact, and
    // that is the common case — the client renders no entry rather than an
    // empty page. Never turn absence into 404; that would make "no recap" and
    // "no such table" indistinguishable to the client.
    app.get("/api/pool-groups/:groupId/recap", requireAuth, async (req, res) => {
      try {
        const groupId = req.params.groupId;
        const userId = (req.session as any).userId as string;

        // Same gate as GET /api/pool-groups/:groupId — a recap is never wider
        // than the table it belongs to.
        const membership = await loadPoolGroupMembership(groupId, userId);
        if (!membership.ok) {
          return res.status(membership.status).json(membership.body);
        }

        const recap = await findEventRecapSnapshotByPoolGroupId(groupId);
        return res.json({ recap });
      } catch (error) {
        logger.error("[PoolGroupRecap] failed to read recap snapshot", {
          groupId: req.params.groupId,
          error: error instanceof Error ? error.message : String(error),
        });
        return res.status(500).json({
          message: "Failed to load recap",
          // Existing `load-failed` template — a transient read failure, not a
          // missing artifact (absence is a 200 `{recap: null}`).
          code: "load-failed",
        });
      }
    });

    // Claim the reveal — idempotent, first write wins.
    //
    // The Events card now routes a sealed table straight into the ceremony, so
    // this fires when the box is actually opened (not when the page mounts).
    // Re-calls return the original timestamp instead of moving it: the 15s
    // receipt window and any "how long until they opened it" reading both hang
    // off that value, and a retry must not restart them.
    app.post("/api/pool-groups/:groupId/reveal", requireAuth, async (req, res) => {
      try {
        const groupId = req.params.groupId;
        const userId = (req.session as any).userId as string;

        const [claimed] = await db
          .update(eventPoolRegistrations)
          .set({ revealedAt: new Date(), updatedAt: new Date() })
          .where(and(
            eq(eventPoolRegistrations.assignedGroupId, groupId),
            eq(eventPoolRegistrations.userId, userId),
            isNull(eventPoolRegistrations.revealedAt),
          ))
          .returning({ revealedAt: eventPoolRegistrations.revealedAt });

        if (claimed?.revealedAt) {
          return res.json({ revealedAt: claimed.revealedAt });
        }

        // Nothing updated: either this member already claimed it, or they are
        // not in the group. Read once without the null filter to tell the two
        // apart — a stranger must never be answered with "already opened".
        const existing = await db.query.eventPoolRegistrations.findFirst({
          where: (regs: any, { eq: eqFn, and: andFn }: any) => andFn(
            eqFn(regs.assignedGroupId, groupId),
            eqFn(regs.userId, userId),
          ),
        });

        if (!existing) {
          return res.status(404).json({
            message: "You are not a member of this group",
            code: "NOT_GROUP_MEMBER",
          });
        }

        return res.json({ revealedAt: existing.revealedAt ?? null });
      } catch (error) {
        logger.error("Error claiming pool group reveal:", { error: String(error) });
        res.status(500).json({ message: "Failed to record reveal" });
      }
    });

    // Gathering room (集结房间) state — pre-event page data for matched members.
    // Membership verification is identical to GET /api/pool-groups/:groupId above.
    // Response shape conforms to GatheringRoomStateResponse (@shared/api/gatheringRoom).
    app.get("/api/pool-groups/:groupId/room-state", requireAuth, async (req, res) => {
      try {
        const groupId = req.params.groupId;
        const userId = getAuthenticatedUserId(req);
        if (!userId) {
          return res.status(401).json({ message: "Unauthorized" });
        }

        if (!(await getFeatureFlag("gatheringRoomEnabled", false))) {
          return res.status(503).json({
            message: "集结房间暂未开放",
            code: "GATHERING_ROOM_DISABLED",
          });
        }

        // Get group info
        const group = await db.query.eventPoolGroups.findFirst({
          where: (groups: any, { eq }: any) => eq(groups.id, groupId),
        });

        if (!group) {
          return res.status(404).json({ message: "Group not found" });
        }

        // Get pool info (kept for 404 parity with the group details route)
        const pool = await db.query.eventPools.findFirst({
          where: (pools: any, { eq }: any) => eq(pools.id, group.poolId),
        });

        if (!pool) {
          return res.status(404).json({ message: "Event pool not found" });
        }

        // Check if user is in this group
        const userRegistration = await db.query.eventPoolRegistrations.findFirst({
          where: (regs: any, { eq, and }: any) => and(
            eq(regs.assignedGroupId, groupId),
            eq(regs.userId, userId)
          ),
        });

        if (!userRegistration) {
          return res.status(403).json({ message: "You are not a member of this group" });
        }

        // Resolve group → runtime blind box event. Prefer the group's own
        // blind_box_events link (written at match commit); fall back to the
        // pool-level lookup exactly like confirm-attendance does.
        let blindBoxEventId: string | null = group.blindBoxEventId ?? null;
        if (!blindBoxEventId && group.poolId) {
          const linkedEvent = await db
            .select({ id: blindBoxEvents.id })
            .from(blindBoxEvents)
            .where(eq(blindBoxEvents.poolId, group.poolId))
            .limit(1);
          if (linkedEvent.length > 0) {
            blindBoxEventId = linkedEvent[0].id;
          }
        }

        // Group members come from pool registrations (the group authority),
        // not from blind_box_events.matched_attendees.
        const members = await db
          .select({
            userId: users.id,
            displayName: users.displayName,
            // V4 users + matching-test bots only populate primary_archetype;
            // legacy rows only have archetype (nameCn). Coalesce so both work.
            archetype: sql<string | null>`coalesce(${users.primaryArchetype}, ${users.archetype})`,
            topInterests: users.interestsRankedTop3,
            birthdate: users.birthdate,
            industryNicheLabel: users.industryNicheLabel,
            ageVisible: users.ageVisibility,
            industryVisible: users.workVisibility,
            wechatAvatarUrl: users.wechatAvatarUrl,
            gender: users.gender,
          })
          .from(eventPoolRegistrations)
          .innerJoin(users, eq(eventPoolRegistrations.userId, users.id))
          .where(eq(eventPoolRegistrations.assignedGroupId, groupId));

        // Attendance is keyed off event_attendance per member (not the
        // matched_attendees join) so a member who confirmed always reports
        // 'confirmed'. No event yet → everyone is 'pending'.
        const statusByUserId = new Map<string, string>();
        if (blindBoxEventId) {
          const rows = await attendanceRepo.getAttendanceStatuses(
            blindBoxEventId,
            members.map((m: (typeof members)[number]) => m.userId),
          );
          for (const row of rows) {
            statusByUserId.set(row.userId, row.status);
          }
        }

        // Equipped looks come from the existing avatar/equipment system so the
        // room reuses the same outfits users curate on their profile.
        const equipmentLooks = await equipmentRepository.getEquipmentLooksForUsers(
          members.map((m: (typeof members)[number]) => m.userId),
        );
        const equipmentByUserId = new Map(equipmentLooks.map((look) => [look.userId, look]));

        const memberStates = members.map((member: (typeof members)[number]) => {
          const ageVisible = member.ageVisible !== 'hide_all';
          const industryVisible = member.industryVisible !== 'hide_all';
          const equipment = equipmentByUserId.get(member.userId);
          return {
            userId: member.userId,
            displayName: member.displayName,
            archetype: member.archetype,
            attendanceStatus: statusByUserId.get(member.userId) ?? 'pending',
            topInterests: member.topInterests,
            // Visibility semantics identical to the group details route;
            // ageLabel/industryNicheLabel are populated only when visible
            // (GatheringRoomMember contract).
            ageVisible,
            industryVisible,
            ageLabel: ageVisible ? formatAge(member.birthdate, member.ageVisible ?? 'hide_all') : null,
            industryNicheLabel: industryVisible ? member.industryNicheLabel : null,
            avatarUrl: member.wechatAvatarUrl,
            gender: member.gender,
            outfit: equipment?.outfit ?? null,
            equippedItems: equipment?.equippedItems ?? [],
          };
        });

        const eventStart = group.finalDateTime ?? pool.dateTime ?? null;
        const eventStartMs = eventStart ? eventStart.getTime() : null;
        const eventPhase =
          pool.status === 'completed' ||
          (eventStartMs != null && Date.now() >= eventStartMs + POOL_COMPLETION_BUFFER_MS)
            ? 'ended'
            : eventStartMs != null &&
                Date.now() >= eventStartMs &&
                Date.now() < eventStartMs + POOL_COMPLETION_BUFFER_MS
              ? 'live'
              : 'upcoming';
        const attendanceCounts = countGatheringRoomAttendance(
          memberStates.map((member: (typeof memberStates)[number]) => ({
            status: member.attendanceStatus,
          })),
        );
        const venueStatus = (group.venueAssignmentStatus ?? 'pending') as
          | 'pending'
          | 'assigned'
          | 'unassigned'
          | 'manual_override';
        const venue =
          group.venueName || group.venueAddress
            ? {
                name: group.venueName ?? null,
                address: group.venueAddress ?? null,
                status: venueStatus,
              }
            : null;

        res.json({
          groupId,
          poolId: pool.id,
          blindBoxEventId,
          eventPhase,
          totalParticipants: memberStates.length,
          confirmedCount: attendanceCounts.confirmedCount,
          arrivingLateCount: attendanceCounts.arrivingLateCount,
          eventDateTime: eventStart ? eventStart.toISOString() : null,
          venue,
          members: memberStates,
        });
      } catch (error) {
        logger.error("Error fetching gathering room state:", { error: String(error), groupId: req.params.groupId });
        res.status(500).json({ message: "Failed to fetch room state" });
      }
    });

    // Get AI-generated group analysis for a pool group
    app.get('/api/pool-groups/:groupId/analysis', requireAuth, aiEndpointLimiter, async (req, res) => {
      const { groupId } = req.params;
      const userId = (req.session as any).userId as string;

      try {
        // Load group from DB
        const group = await db.query.eventPoolGroups.findFirst({
          where: eq(eventPoolGroups.id, groupId),
        });
        if (!group) {
          return res.status(404).json({ error: 'Group not found' });
        }

        // Load pool for eventType context
        const pool = await db.query.eventPools.findFirst({
          where: eq(eventPools.id, group.poolId),
        });

        // Check if user is in this group
        const userRegistration = await db.query.eventPoolRegistrations.findFirst({
          where: and(
            eq(eventPoolRegistrations.userId, userId),
            eq(eventPoolRegistrations.assignedGroupId, groupId)
          ),
        });

        if (!userRegistration) {
          return res.status(403).json({ error: 'Not a member of this group' });
        }

        // Load all group registrations to get member IDs
        const groupRegistrations = await db.query.eventPoolRegistrations.findMany({
          where: eq(eventPoolRegistrations.assignedGroupId, groupId),
        });

        const memberIds = groupRegistrations.map((r: any) => r.userId as string);

        if (memberIds.length === 0) {
          return res.status(404).json({ error: 'Group has no members' });
        }

        // Load full user profiles for all members
        const memberProfiles = await db.query.users.findMany({
          where: inArray(users.id, memberIds),
        });

        // Load user interests (with heat levels) for deep interest overlap detection
        const memberInterestsRows = await db.query.userInterests.findMany({
          where: inArray(userInterests.userId, memberIds),
        }) as Array<{
          userId: string;
          selections: Array<{ topicId: string; level?: number | null }> | null;
        }>;
        const interestSignalsByUserId = await loadInterestSignalsByUserIds(memberIds);
        const interestsByUserId = new Map(
          memberInterestsRows.map((row) => [row.userId, row] as const)
        );
        const registrationByUserId = new Map<string, { eventIntent?: string[] | null }>(
          groupRegistrations.map((r: any) => [r.userId as string, r] as const)
        );

        // Build MatchMember[] using the same field mapping as the existing handler
        const members = memberProfiles.map((m: any) => {
          const interestRow = interestsByUserId.get(m.id);
          const interestsWithHeat = interestRow?.selections
            ? interestRow.selections.map(
                (s) => ({ topicId: s.topicId, heatLevel: s.level ?? 1 })
              )
            : null;
          // Prefer interestsRankedTop3; fall back to top heat-sorted selections; then legacy field
          const interestsTop =
            Array.isArray(m.interestsRankedTop3) && m.interestsRankedTop3.length > 0
              ? m.interestsRankedTop3
              : interestsWithHeat
              ? interestsWithHeat
                  .slice()
                  .sort((a: { heatLevel: number }, b: { heatLevel: number }) => b.heatLevel - a.heatLevel)
                  .slice(0, 3)
                  .map((s: { topicId: string }) => s.topicId)
              : m.interestsTop;
          return {
            userId: m.id,
            displayName: m.displayName || '神秘嘉宾',
            archetype: m.archetype,
            secondaryArchetype: m.secondaryArchetype,
            interestsTop,
            industry: m.industryNicheLabel || m.industryCategoryLabel,
            hometown: m.hometownRegionCity,
            socialStyle: m.socialStyle,
            educationLevel: m.educationLevel,
            relationshipStatus: m.relationshipStatus,
            workMode: m.workMode,
            industryCategory: m.industryCategory,
            industryCategoryLabel: m.industryCategoryLabel,
            interestsWithHeat,
            interestSignals: interestSignalsByUserId.get(m.id) ?? null,
            intent: m.intent ?? null,
            eventIntent: registrationByUserId.get(m.id)?.eventIntent ?? null,
          };
        });

        const { generateGroupAnalysis, getPairExplanationForUser } = await import('../../matchExplanationService');

        // Call the existing service with caching enabled
        const analysis = await generateGroupAnalysis(
          groupId,
          members,
          pool?.eventType ?? '饭局',
          true
        );

        // Helper: map an internal PairExplanation to the shared response type
        const mapPe = (pe: {
          pairKey: string;
          explanation: string;
          chemistryScore: number;
          sharedInterests?: string[];
          connectionPoints?: string[];
          sharedHighlights?: string[];
          introAngle?: string;
        }) => ({
          pairKey: pe.pairKey,
          explanation: pe.explanation,
          chemistryScore: pe.chemistryScore,
          sharedInterests: pe.sharedInterests ?? [],
          connectionPoints: pe.connectionPoints ?? [],
          sharedHighlights: pe.sharedHighlights ?? [],
          ...(pe.introAngle ? { introAngle: pe.introAngle } : {}),
        });

        // Map internal GroupAnalysis → GroupAnalysisResponse
        const response: GroupAnalysisResponse = {
          groupId,
          overallChemistry: analysis.overallChemistry as GroupAnalysisResponse['overallChemistry'],
          groupDynamics: analysis.groupDynamics,
          iceBreakers: analysis.iceBreakers,
          pairExplanations: analysis.pairExplanations.map(mapPe),
          fromCache: analysis.fromCache ?? false,
          generatedAt: analysis.generatedAt ?? new Date().toISOString(),
          provider: analysis.provider ?? null,
          fallbackUsed: analysis.fallbackUsed ?? false,
          promptVersion: analysis.promptVersion,
          meta: {
            generatedAt: analysis.generatedAt ?? new Date().toISOString(),
            fromCache: analysis.fromCache ?? false,
            provider: analysis.provider ?? null,
            fallbackUsed: analysis.fallbackUsed ?? false,
            promptVersion: analysis.promptVersion,
          },
          // Convenience field: pairs involving the authenticated viewer
          myPairs: getPairExplanationForUser(analysis, userId).map(mapPe),
          // Post-match theme layer
          groupThemeTags: analysis.groupThemeTags,
          groupThemeCompanion: analysis.groupThemeCompanion,
        };

        return res.json(response);
      } catch (error) {
        logger.error("Error generating group analysis:", { error: String(error), groupId });
        return res.status(500).json({ error: "Failed to generate analysis" });
      }
    });

    // Confirm attendance for a pool group
    app.post("/api/pool-groups/:groupId/confirm-attendance", requireAuth, async (req, res) => {
      const groupId = req.params.groupId;
      const session = req.session as any;
      const userId = session?.userId;

      try {

        if (!userId) {
          return res.status(401).json({ message: "Unauthorized" });
        }

        // Verify the user is a member of this group
        const userRegistration = await db.query.eventPoolRegistrations.findFirst({
          where: (regs: any, { eq, and }: any) =>
            and(eq(regs.assignedGroupId, groupId), eq(regs.userId, userId)),
        });

        if (!userRegistration) {
          return res.status(403).json({ message: "You are not a member of this group" });
        }

        // Look up the event pool to find a linked blind box event
        const group = await db.query.eventPoolGroups.findFirst({
          where: (groups: any, { eq }: any) => eq(groups.id, groupId),
        });

        // Prefer the group's own blind_box_events link (written at match
        // commit) — a pool-level lookup can bind another group's event when a
        // pool formed multiple groups.
        let blindBoxEventId: string | null = group?.blindBoxEventId ?? null;
        if (!blindBoxEventId && group?.poolId) {
          const linkedEvent = await db
            .select({ id: blindBoxEvents.id })
            .from(blindBoxEvents)
            .where(eq(blindBoxEvents.poolId, group.poolId))
            .limit(1);
          if (linkedEvent.length > 0) {
            blindBoxEventId = linkedEvent[0].id;
          }
        }

        if (!blindBoxEventId) {
          return res.status(409).json({
            message: "当前活动暂未开放确认出席，请稍后再试",
            code: "ATTENDANCE_NOT_READY",
          });
        }

        // Idempotency: a confirmed OR late member is already committed.
        // Never let the legacy confirm button downgrade an explicit "late".
        const currentAttendance = await storage.getAttendanceStatus(blindBoxEventId, userId);
        if (currentAttendance?.status === 'confirmed' || currentAttendance?.status === 'late') {
          return res.json({
            success: true,
            blindBoxEventId,
            attendanceStatus: currentAttendance.status,
          });
        }

        await storage.updateAttendanceStatus(blindBoxEventId, userId, 'confirmed');
        // Growth XP (2026-12-02): only the transition pays — the idempotent
        // early-return above already handled repeat confirms.
        void awardEventXpOnce(userId, 'event_checkin', blindBoxEventId);

        const user = await storage.getUser(userId);
        const displayName = getUserDisplayName(user);
        broadcastAttendanceStatusUpdated(blindBoxEventId, userId, displayName, 'confirmed');

        // Broadcast USER_CONFIRMED so the gathering room can celebrate the
        // all-confirmed moment and refresh its attendance header. Counts are
        // computed from the group + event_attendance table (source of truth).
        try {
          const memberRows = await db
            .select({ userId: eventPoolRegistrations.userId })
            .from(eventPoolRegistrations)
            .where(eq(eventPoolRegistrations.assignedGroupId, groupId));
          const attendanceRows = await attendanceRepo.getAttendanceStatuses(
            blindBoxEventId,
            memberRows.map((m: { userId: string }) => m.userId),
          );
          const { confirmedCount } = countGatheringRoomAttendance(attendanceRows);
          const totalParticipants = group.memberCount ?? memberRows.length;

          broadcastUserConfirmed(blindBoxEventId, userId, displayName, confirmedCount, totalParticipants);
        } catch (broadcastErr) {
          logger.error('[ConfirmAttendance] Failed to broadcast USER_CONFIRMED', {
            error: broadcastErr instanceof Error ? broadcastErr.message : String(broadcastErr),
            groupId,
            blindBoxEventId,
            userId,
          });
        }

        res.json({ success: true, blindBoxEventId, attendanceStatus: 'confirmed' });
      } catch (error) {
        logger.error("Error confirming pool group attendance:", { error: String(error), groupId, userId });
        res.status(500).json({ message: "Failed to confirm attendance" });
      }
    });

    // Release attendance (2026-11-11, D-I1B): RSVP must stay reversible until the
    // event starts, otherwise a user rationally avoids confirming at all. Only a
    // self-reported `confirmed` can be released; `late`/`absent` are facts written
    // by an operator and are never downgraded from the client.
    app.post("/api/pool-groups/:groupId/release-attendance", requireAuth, async (req, res) => {
      const groupId = req.params.groupId;
      const session = req.session as any;
      const userId = session?.userId;

      try {
        if (!userId) {
          return res.status(401).json({ message: "Unauthorized" });
        }

        const userRegistration = await db.query.eventPoolRegistrations.findFirst({
          where: (regs: any, { eq, and }: any) =>
            and(eq(regs.assignedGroupId, groupId), eq(regs.userId, userId)),
        });

        if (!userRegistration) {
          return res.status(403).json({ message: "You are not a member of this group" });
        }

        const group = await db.query.eventPoolGroups.findFirst({
          where: (groups: any, { eq }: any) => eq(groups.id, groupId),
        });

        let blindBoxEventId: string | null = group?.blindBoxEventId ?? null;
        if (!blindBoxEventId && group?.poolId) {
          const linkedEvent = await db
            .select({ id: blindBoxEvents.id })
            .from(blindBoxEvents)
            .where(eq(blindBoxEvents.poolId, group.poolId))
            .limit(1);
          if (linkedEvent.length > 0) {
            blindBoxEventId = linkedEvent[0].id;
          }
        }

        if (!blindBoxEventId) {
          return res.status(409).json({
            message: "当前活动暂未开放出席确认，请稍后再试",
            code: "ATTENDANCE_NOT_READY",
          });
        }

        // The RSVP window closes when the event starts; a release afterwards
        // would silently rewrite what the host already planned around.
        if (group?.poolId) {
          const [poolTiming] = await db
            .select({ dateTime: eventPools.dateTime })
            .from(eventPools)
            .where(eq(eventPools.id, group.poolId))
            .limit(1);
          const eventStart = group.finalDateTime ?? poolTiming?.dateTime ?? null;
          if (eventStart && new Date(eventStart).getTime() <= Date.now()) {
            return res.status(409).json({
              message: "活动已开始，无法再更改出席确认",
              code: "ATTENDANCE_WINDOW_CLOSED",
            });
          }
        }

        const currentAttendance = await storage.getAttendanceStatus(blindBoxEventId, userId);
        if (currentAttendance?.status === 'late') {
          return res.status(409).json({
            message: "已记录为晚到，无法撤销",
            code: "ATTENDANCE_NOT_RELEASABLE",
          });
        }

        // Idempotent: nothing to release, still a success for the client.
        if (currentAttendance?.status !== 'confirmed') {
          return res.json({
            success: true,
            blindBoxEventId,
            attendanceStatus: currentAttendance?.status ?? 'pending',
          });
        }

        await storage.updateAttendanceStatus(blindBoxEventId, userId, 'pending');

        const user = await storage.getUser(userId);
        const displayName = getUserDisplayName(user);
        broadcastAttendanceStatusUpdated(blindBoxEventId, userId, displayName, 'pending');

        res.json({ success: true, blindBoxEventId, attendanceStatus: 'pending' });
      } catch (error) {
        logger.error("Error releasing pool group attendance:", { error: String(error), groupId, userId });
        res.status(500).json({ message: "Failed to release attendance" });
      }
    });
    app.get("/api/admin/finance/stats", requireAdmin, async (req, res) => {
      try {
        const stats = await storage.getFinanceStats();
        res.json(stats);
      } catch (error) {
        logger.error("Error fetching finance stats:", { error: String(error) });
        res.status(500).json({ message: "Failed to fetch finance stats" });
      }
    });

    // Finance - Get payments (paged; defaults: limit 50, max 200)
    app.get("/api/admin/finance/payments", requireAdmin, async (req, res) => {
      try {
        const rawLimit = parseInt((req.query.limit as string) ?? "", 10);
        const rawOffset = parseInt((req.query.offset as string) ?? "", 10);
        const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 50;
        const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0;
        const { type, typeGroup } = req.query;

        const paymentTypes = typeGroup === "event"
          ? ["event", "event_bundle", "event_pack"]
          : undefined;
        const paymentType = !paymentTypes && typeof type === "string" && type ? type : undefined;

        const { rows, total } = await storage.getPaymentsPage({
          paymentType,
          paymentTypes,
          limit,
          offset,
        });
        res.json({ payments: rows, total, limit, offset });
      } catch (error) {
        logger.error("Error fetching payments:", { error: String(error) });
        res.status(500).json({ message: "Failed to fetch payments" });
      }
    });

    // Finance - Get venue commissions
    app.get("/api/admin/finance/commissions", requireAdmin, async (req, res) => {
      try {
        const commissions = await storage.getVenueCommissions();
        res.json(commissions);
      } catch (error) {
        logger.error("Error fetching commissions:", { error: String(error) });
        res.status(500).json({ message: "Failed to fetch commissions" });
      }
    });

    // Moderation - Get statistics
    app.get("/api/admin/moderation/stats", requireAdmin, async (req, res) => {
      try {
        const stats = await storage.getModerationStats();
        res.json(stats);
      } catch (error) {
        logger.error("Error fetching moderation stats:", { error: String(error) });
        res.status(500).json({ message: "Failed to fetch moderation stats" });
      }
    });

    // Moderation - Get all reports
    app.get("/api/admin/moderation/reports", requireAdmin, async (req, res) => {
      try {
        const { status } = req.query;
        const reports = status === 'pending'
          ? await storage.getPendingReports()
          : await storage.getAllReports();
        res.json(reports);
      } catch (error) {
        logger.error("Error fetching reports:", { error: String(error) });
        res.status(500).json({ message: "Failed to fetch reports" });
      }
    });

    // Moderation - Update report status
    app.patch("/api/admin/moderation/reports/:id", requireAdmin, requireOperatorOrAbove, async (req, res) => {
      try {
        const { status, adminNotes, admin_notes } = req.body ?? {};
        if (!['pending', 'resolved', 'dismissed'].includes(status)) {
          return res.status(400).json({ code: 'INVALID_REPORT_STATUS', message: '无效的举报状态' });
        }
        // The client still sends `admin_notes`; the column is `resolution`.
        const resolution =
          typeof adminNotes === 'string' ? adminNotes : typeof admin_notes === 'string' ? admin_notes : undefined;
        const session = req.session as any;
        const report = await storage.updateReportStatus(req.params.id, status, resolution, session.userId);
        if (!report) {
          return res.status(404).json({ code: 'REPORT_NOT_FOUND', message: '举报记录不存在' });
        }
        res.json(report);
      } catch (error) {
        logger.error("Error updating report:", { error: String(error) });
        res.status(500).json({ message: "Failed to update report" });
      }
    });

    // Moderation - Create moderation log
    app.post("/api/admin/moderation/logs", requireAdmin, requireOperatorOrAbove, async (req, res) => {
      try {
        const body = req.body ?? {};
        // The client posts snake_case (`target_user_id`); accept both so a
        // naming drift cannot silently write a log with no target.
        const action = body.action;
        const targetUserId = body.targetUserId ?? body.target_user_id ?? null;
        const relatedReportId = body.relatedReportId ?? body.related_report_id ?? null;
        if (!['ban', 'warn', 'unban'].includes(action)) {
          return res.status(400).json({ code: 'INVALID_MODERATION_ACTION', message: '无效的处置动作' });
        }
        if ((action === 'ban' || action === 'warn') && !targetUserId) {
          return res.status(400).json({ code: 'MODERATION_TARGET_REQUIRED', message: '处置动作缺少目标用户' });
        }
        const session = req.session as any;
        const log = await storage.createModerationLog({
          adminId: session.userId,
          action,
          targetUserId,
          relatedReportId,
          reason: body.reason,
          notes: body.notes,
        });
        res.json(log);
      } catch (error) {
        logger.error("Error creating moderation log:", { error: String(error) });
        res.status(500).json({ message: "Failed to create moderation log" });
      }
    });

    // Moderation - Get moderation logs
    app.get("/api/admin/moderation/logs", requireAdmin, async (req, res) => {
      try {
        const logs = await storage.getModerationLogs();
        res.json(logs);
      } catch (error) {
        logger.error("Error fetching moderation logs:", { error: String(error) });
        res.status(500).json({ message: "Failed to fetch moderation logs" });
      }
    });

    // Data Insights - Get analytics data
    app.get("/api/admin/insights", requireAdmin, async (req, res) => {
      try {
        const insights = await storage.getInsightsData();
        res.json(insights);
      } catch (error) {
        logger.error("Error fetching insights:", { error: String(error) });
        res.json(createEmptyInsightsData());
      }
    });
}
