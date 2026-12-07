import type { Express, Request } from "express";
import { z } from "zod";
import { db } from "../../db";
import {
  eventPools,
  eventPoolRegistrations,
  users,
  adminAccounts,
  insertEventPoolSchema,
} from "@shared/schema";
import { eq, and, desc, inArray, sql } from "drizzle-orm";
import { requireAdmin, requireOperatorOrAbove } from "../../adminAuth";
import { logger } from "../../lib/logger";
import { getActingAdminId } from "../../lib/getActingAdminId";
import { logAdminAudit } from "../../lib/adminAuditLogger";
import {
  assertValidTransition as assertValidEventPoolTransition,
  InvalidTransitionError as InvalidPoolTransitionError,
} from "../../lib/stateTransitions";
import { matchEventPool, saveMatchResults } from "../../poolMatchingService";
import { addMemberToPoolGroup } from "../../lib/poolGroupAdmin";
import { notifyPoolCancelled } from "../../lib/wecomNotifications";
import { shellCache } from "../../lib/shellCache";
import { validatePoolScheduleForVenuePromise } from "../../lib/poolScheduleRules";
import { assertVenueSupply } from "../../lib/venueSupplyGate";
import { describePoolBindingChange, isPoolGuaranteeChangeLocked, resolvePoolDealBinding } from "../../lib/venueDealBinding";

const updateEventPoolSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  eventType: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  dateTime: z.string().datetime().optional(),
  registrationDeadline: z.string().datetime().optional(),
  genderRestriction: z.enum(["女性", "男性"]).optional(),
  industryRestrictions: z.array(z.string()).optional(),
  seniorityRestrictions: z.array(z.string()).optional(),
  educationLevelRestrictions: z.array(z.string()).optional(),
  ageRangeMin: z.number().int().optional(),
  ageRangeMax: z.number().int().optional(),
  minGroupSize: z.number().int().optional(),
  maxGroupSize: z.number().int().optional(),
  targetGroups: z.number().int().optional(),
  status: z.string().optional(),
  isTestPool: z.boolean().optional(),
  predictiveRerankEnabledOverride: z.boolean().optional(),
  // Gender-balance controls (Sprint 2026-07-14 — gender ratio enforcement, SEC-02)
  genderBalanceMode: z.enum(["none", "soft", "hard"]).optional(),
  genderBalanceBonusPoints: z.number().int().min(0).max(100).optional(),
  minFemaleCount: z.number().int().min(0).max(20).optional(),
  minMaleCount: z.number().int().min(0).max(20).optional(),
  // S1 池级保底（方案 B）：两者同时为空或同时非空，业务校验见 lib/venueDealBinding.ts
  guaranteedVenueId: z.string().min(1).nullish(),
  guaranteedDealId: z.string().min(1).nullish(),
});

const GENDER_BALANCE_FIELDS = [
  "genderBalanceMode",
  "genderBalanceBonusPoints",
  "minFemaleCount",
  "minMaleCount",
] as const;

// The live admin-client button sends { registrationId }; the documented
// contract also accepts { userId }. At least one is required.
const addMemberBodySchema = z
  .object({
    userId: z.string().min(1).optional(),
    registrationId: z.string().min(1).optional(),
  })
  .refine((v) => Boolean(v.userId) || Boolean(v.registrationId), {
    message: "Provide userId or registrationId",
  });

async function findExistingUserId(candidateId: string | null | undefined): Promise<string | null> {
  if (!candidateId) return null;

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, candidateId))
    .limit(1);

  return user?.id ?? null;
}

async function resolveEventPoolCreatedBy(req: Request): Promise<string | null> {
  const sessionUserId = await findExistingUserId(req.session?.userId);
  if (sessionUserId) return sessionUserId;

  const adminAccountUserId = await findExistingUserId(req.adminAccount?.id);
  if (adminAccountUserId) return adminAccountUserId;

  const [legacyAdminUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.isAdmin, true))
    .limit(1);

  if (legacyAdminUser?.id) return legacyAdminUser.id;

  const [fallbackUser] = await db
    .select({ id: users.id })
    .from(users)
    .limit(1);

  return fallbackUser?.id ?? null;
}

export function registerAdminEventPoolRoutes(app: Express): void {
  // Event Pools - Get all event pools (admin view)
  app.get("/api/admin/event-pools", requireAdmin, async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 100, 200);
      const offset = parseInt(req.query.offset as string) || 0;

      /**
       * 新增报名 drill-down (`?registeredFrom=ISO`).
       *
       * The KPI card links here with the window start, so this list must apply
       * the same window in SQL. It cannot be a client-side filter: the response
       * is capped at 200 pools, so filtering after the fact would report "no
       * pools" when the matching pool simply fell past the cap.
       */
      const registeredFromRaw =
        typeof req.query.registeredFrom === "string" ? req.query.registeredFrom : "";
      const registeredFromParsed = registeredFromRaw ? new Date(registeredFromRaw) : null;
      const registeredFrom =
        registeredFromParsed && !Number.isNaN(registeredFromParsed.getTime())
          ? registeredFromParsed
          : null;

      const pools = await db
        .select({
          id: eventPools.id,
          title: eventPools.title,
          description: eventPools.description,
          eventType: eventPools.eventType,
          city: eventPools.city,
          district: eventPools.district,
          dateTime: eventPools.dateTime,
          registrationDeadline: eventPools.registrationDeadline,
          genderRestriction: eventPools.genderRestriction,
          industryRestrictions: eventPools.industryRestrictions,
          seniorityRestrictions: eventPools.seniorityRestrictions,
          educationLevelRestrictions: eventPools.educationLevelRestrictions,
          ageRangeMin: eventPools.ageRangeMin,
          ageRangeMax: eventPools.ageRangeMax,
          minGroupSize: eventPools.minGroupSize,
          maxGroupSize: eventPools.maxGroupSize,
          targetGroups: eventPools.targetGroups,
          status: eventPools.status,
          isTestPool: eventPools.isTestPool,
          totalRegistrations: eventPools.totalRegistrations,
          successfulMatches: eventPools.successfulMatches,
          predictiveRerankEnabledOverride: eventPools.predictiveRerankEnabledOverride,
          genderBalanceMode: eventPools.genderBalanceMode,
          genderBalanceBonusPoints: eventPools.genderBalanceBonusPoints,
          minFemaleCount: eventPools.minFemaleCount,
          minMaleCount: eventPools.minMaleCount,
          createdBy: eventPools.createdBy,
          createdAt: eventPools.createdAt,
          updatedAt: eventPools.updatedAt,
          matchedAt: eventPools.matchedAt,
          guaranteedVenueId: eventPools.guaranteedVenueId,
          guaranteedDealId: eventPools.guaranteedDealId,
        })
        .from(eventPools)
        .where(
          registeredFrom
            ? sql`EXISTS (
                SELECT 1 FROM event_pool_registrations r
                WHERE r.pool_id = ${eventPools.id}
                  AND r.registered_at >= ${registeredFrom.toISOString()}
              )`
            : undefined,
        )
        .orderBy(desc(eventPools.createdAt))
        .limit(limit)
        .offset(offset);

      logger.info("[Admin] fetched raw eventPools", { data: { count: pools.length } });

      // Batch-fetch registration stats for all pools in one query
      const poolIds = pools.map((p: typeof eventPools.$inferSelect) => p.id);
      let registrationStats: Record<string, { registrationCount: number; matchedCount: number; pendingCount: number }> = {};

      if (poolIds.length > 0) {
        const registrations = await db
          .select({ poolId: eventPoolRegistrations.poolId, matchStatus: eventPoolRegistrations.matchStatus })
          .from(eventPoolRegistrations)
          .where(inArray(eventPoolRegistrations.poolId, poolIds));

        registrationStats = registrations.reduce((acc: typeof registrationStats, reg: typeof registrations[number]) => {
          const poolId = reg.poolId;
          if (!acc[poolId]) {
            acc[poolId] = { registrationCount: 0, matchedCount: 0, pendingCount: 0 };
          }
          acc[poolId].registrationCount += 1;
          if (reg.matchStatus === "matched") acc[poolId].matchedCount += 1;
          if (reg.matchStatus === "pending") acc[poolId].pendingCount += 1;
          return acc;
        }, {} as typeof registrationStats);
      }

      const poolsWithStats = pools.map((pool: typeof eventPools.$inferSelect) => ({
        ...pool,
        registrationCount: registrationStats[pool.id]?.registrationCount ?? 0,
        matchedCount: registrationStats[pool.id]?.matchedCount ?? 0,
        pendingCount: registrationStats[pool.id]?.pendingCount ?? 0,
      }));

      res.json(poolsWithStats);
    } catch (error) {
      logger.error("Error fetching event pools", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch event pools" });
    }
  });

  // Event Pools - Create new event pool
  app.post("/api/admin/event-pools", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const createdBy = await resolveEventPoolCreatedBy(req);

      if (!createdBy) {
        logger.error(
          "[EventPools] Missing users.id creator fallback when creating event pool. Headers:",
          req.headers,
        );
        return res.status(401).json({
          message: "Unauthorized: no valid user record is available as event pool creator",
        });
      }

      const validatedData = insertEventPoolSchema.parse({
        ...req.body,
        createdBy,
        dateTime: new Date(req.body.dateTime),
        registrationDeadline: new Date(req.body.registrationDeadline),
      });

      const scheduleError = validatePoolScheduleForVenuePromise(
        validatedData.dateTime,
        validatedData.registrationDeadline,
      );
      if (scheduleError) {
        return res.status(400).json({
          message: scheduleError,
          code: "REGISTRATION_DEADLINE_TOO_LATE",
        });
      }

      // D5 (2026-11-11): do not list a pool the venue catalog cannot serve.
      // Shipping a pool that matches and then cancels at T-24h costs a refund
      // and the user's evening; refusing it here costs operations one BD call.
      const supply = await assertVenueSupply({
        city: validatedData.city,
        district: validatedData.district,
        eventType: validatedData.eventType,
        dateTime: validatedData.dateTime,
        maxGroupSize: validatedData.maxGroupSize,
        targetGroups: validatedData.targetGroups,
      });
      if (!supply.allowed) {
        return res.status(400).json({
          message: supply.reason ?? "该时段没有足够可承接的场地，暂不能上架",
          code: "VENUE_SUPPLY_INSUFFICIENT",
        });
      }

      // S1：创建即绑定保底场地/权益，必须在同一次 POST 内完成校验
      const binding = await resolvePoolDealBinding({
        guaranteedVenueId: validatedData.guaranteedVenueId,
        guaranteedDealId: validatedData.guaranteedDealId,
        city: validatedData.city,
        district: validatedData.district,
        eventType: validatedData.eventType,
      });
      if (!binding.ok) {
        return res.status(400).json({ message: binding.message, code: binding.code });
      }
      validatedData.guaranteedVenueId = binding.venueId;
      validatedData.guaranteedDealId = binding.dealId;

      const [pool] = await db
        .insert(eventPools)
        .values(validatedData)
        .returning();

      logger.info("[EventPools] created pool", {
        data: {
          poolId: pool.id,
          createdBy,
          actingAdminId: getActingAdminId(req),
        },
      });
      shellCache.invalidateDiscover();

      logAdminAudit({
        action: "EVENT_POOL_CREATED",
        adminId: getActingAdminId(req),
        adminRole: (req as any).adminRole,
        targetEntityType: "event_pool",
        targetEntityId: pool.id,
        after: {
          title: pool.title,
          city: pool.city,
          dateTime: pool.dateTime?.toISOString?.() ?? pool.dateTime,
          isTestPool: pool.isTestPool,
          genderBalanceMode: pool.genderBalanceMode,
          genderBalanceBonusPoints: pool.genderBalanceBonusPoints,
          minFemaleCount: pool.minFemaleCount,
          minMaleCount: pool.minMaleCount,
        },
      });

      if (binding.venueId && binding.dealId) {
        logAdminAudit({
          action: "EVENT_POOL_DEAL_BOUND",
          adminId: getActingAdminId(req),
          adminRole: (req as any).adminRole,
          targetEntityType: "event_pool",
          targetEntityId: pool.id,
          after: { guaranteedVenueId: binding.venueId, guaranteedDealId: binding.dealId },
        });
      }

      const { generateAndSavePoolCardCopy } = await import("../../ai/workers/poolCardCopyWorker");      generateAndSavePoolCardCopy(pool.id).catch((err: any) => {
        logger.error(`[poolCardCopyWorker] Failed to generate copy for new pool ${pool.id}:`, err);
      });

      res.json(pool);
    } catch (error: any) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error("Error creating event pool", {
        error: errorMessage,
        stack: errorStack,
        body: req.body,
        createdBy: req.adminAccount?.id ?? req.session?.userId ?? null,
      });

      // Distinguish validation errors from DB/runtime errors
      if (error?.name === "ZodError") {
        return res.status(400).json({
          message: "活动池信息格式不正确",
          error: error.issues?.map((i: any) => `${i.path.join('.')}: ${i.message}`).join("; ") || errorMessage,
        });
      }

      // Postgres FK / constraint / type errors
      if (errorMessage?.includes("violates foreign key constraint")) {
        return res.status(500).json({
          message: "数据库外键约束冲突：创建者ID无效。请联系技术团队。",
          error: errorMessage,
        });
      }

      res.status(500).json({
        message: "创建活动池失败，请稍后重试",
        error: errorMessage,
      });
    }
  });

  // Event Pools - Update event pool
  app.patch("/api/admin/event-pools/:id", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const parsed = updateEventPoolSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Invalid update payload",
          errors: parsed.error.issues,
        });
      }

      const updates: any = { ...parsed.data };

      if (updates.dateTime) {
        updates.dateTime = new Date(updates.dateTime);
      }
      if (updates.registrationDeadline) {
        updates.registrationDeadline = new Date(updates.registrationDeadline);
      }

      updates.updatedAt = new Date();

      // Partial updates may touch only one side of the schedule, so validate
      // the merged pair. The 24h venue promise is unreachable when registration
      // closes later than event − 26h.
      if (
        updates.dateTime ||
        updates.registrationDeadline ||
        updates.city ||
        updates.district ||
        updates.targetGroups ||
        updates.maxGroupSize
      ) {
        const [currentSchedule] = await db
          .select({
            dateTime: eventPools.dateTime,
            registrationDeadline: eventPools.registrationDeadline,
            city: eventPools.city,
            district: eventPools.district,
            eventType: eventPools.eventType,
            maxGroupSize: eventPools.maxGroupSize,
            targetGroups: eventPools.targetGroups,
          })
          .from(eventPools)
          .where(eq(eventPools.id, req.params.id));

        if (currentSchedule) {
          const nextDateTime = updates.dateTime ?? new Date(currentSchedule.dateTime);
          const nextDeadline =
            updates.registrationDeadline ?? new Date(currentSchedule.registrationDeadline);
          const scheduleError = validatePoolScheduleForVenuePromise(nextDateTime, nextDeadline);
          if (scheduleError) {
            return res.status(400).json({
              message: scheduleError,
              code: "REGISTRATION_DEADLINE_TOO_LATE",
            });
          }

          // D5: an edit can move a pool into a district or a table count the
          // catalog cannot serve, so the gate runs on the merged values too.
          const supply = await assertVenueSupply({
            city: updates.city ?? currentSchedule.city,
            district: updates.district ?? currentSchedule.district,
            eventType: currentSchedule.eventType,
            dateTime: nextDateTime,
            maxGroupSize: updates.maxGroupSize ?? currentSchedule.maxGroupSize,
            targetGroups: updates.targetGroups ?? currentSchedule.targetGroups,
          });
          if (!supply.allowed) {
            return res.status(400).json({
              message: supply.reason ?? "该时段没有足够可承接的场地，暂不能上架",
              code: "VENUE_SUPPLY_INSUFFICIENT",
            });
          }
        }
      }

      let oldStatus: string | undefined;
      if (updates.status) {
        const [currentPool] = await db
          .select({ status: eventPools.status })
          .from(eventPools)
          .where(eq(eventPools.id, req.params.id));

        if (!currentPool) {
          return res.status(404).json({ message: "Event pool not found" });
        }

        oldStatus = currentPool.status ?? undefined;

        try {
          assertValidEventPoolTransition("event_pool", oldStatus, updates.status);
        } catch (transitionErr) {
          if (transitionErr instanceof InvalidPoolTransitionError) {
            return res.status(409).json({
              message: transitionErr.message,
              code: "INVALID_TRANSITION",
              from: oldStatus,
              to: updates.status,
            });
          }
          throw transitionErr;
        }
      }

      // AC-09: capture before-state when gender-balance fields are being mutated
      // so the audit record carries changed-field detail.
      const touchedGenderBalance = GENDER_BALANCE_FIELDS.some((f) => updates[f] !== undefined);
      let genderBalanceBefore: Record<string, unknown> | undefined;
      if (touchedGenderBalance) {
        const [currentPoolGender] = await db
          .select({
            genderBalanceMode: eventPools.genderBalanceMode,
            genderBalanceBonusPoints: eventPools.genderBalanceBonusPoints,
            minFemaleCount: eventPools.minFemaleCount,
            minMaleCount: eventPools.minMaleCount,
          })
          .from(eventPools)
          .where(eq(eventPools.id, req.params.id));

        if (!currentPoolGender) {
          return res.status(404).json({ message: "Event pool not found" });
        }
        genderBalanceBefore = currentPoolGender;
      }

      // S1：保底绑定在 PATCH 也必须合并既有池再校验——仅修改城市/区域/活动类型同样可能让绑定失效
      const bindingFieldsTouched =
        updates.guaranteedVenueId !== undefined || updates.guaranteedDealId !== undefined;
      const bindingTouched =
        bindingFieldsTouched ||
        updates.city !== undefined ||
        updates.district !== undefined ||
        updates.eventType !== undefined;
      let bindingAudit: ReturnType<typeof describePoolBindingChange> | undefined;
      if (bindingTouched) {
        const [currentBinding] = await db
          .select({
            city: eventPools.city,
            district: eventPools.district,
            eventType: eventPools.eventType,
            matchedAt: eventPools.matchedAt,
            guaranteedVenueId: eventPools.guaranteedVenueId,
            guaranteedDealId: eventPools.guaranteedDealId,
          })
          .from(eventPools)
          .where(eq(eventPools.id, req.params.id));

        if (!currentBinding) {
          return res.status(404).json({ message: "Event pool not found" });
        }

        const nextGuarantee = {
          guaranteedVenueId:
            updates.guaranteedVenueId !== undefined
              ? updates.guaranteedVenueId
              : currentBinding.guaranteedVenueId,
          guaranteedDealId:
            updates.guaranteedDealId !== undefined
              ? updates.guaranteedDealId
              : currentBinding.guaranteedDealId,
        };
        const change = describePoolBindingChange(currentBinding, nextGuarantee);
        // 成局后的保底是用户承诺的一部分，不允许改写/抹掉；确需变更必须另走运营补偿流程。
        if (isPoolGuaranteeChangeLocked(currentBinding, change.type)) {
          return res.status(409).json({
            code: "POOL_GUARANTEE_LOCKED_AFTER_MATCHING",
            message: "该活动池已成局，保底场地与权益不能再换绑或解绑",
          });
        }

        const binding = await resolvePoolDealBinding({
          ...nextGuarantee,
          city: updates.city ?? currentBinding.city,
          district: updates.district ?? currentBinding.district,
          eventType: updates.eventType ?? currentBinding.eventType,
        });
        if (!binding.ok) {
          return res.status(400).json({ message: binding.message, code: binding.code });
        }

        updates.guaranteedVenueId = binding.venueId;
        updates.guaranteedDealId = binding.dealId;

        // 字段被显式提交但值未变时不写审计，避免噪音
        bindingAudit = change.type === "none" ? undefined : change;
      }

      const whereClause = updates.status && oldStatus
        ? and(
            eq(eventPools.id, req.params.id),
            eq(eventPools.status, oldStatus),
          )
        : eq(eventPools.id, req.params.id);

      const [pool] = await db
        .update(eventPools)
        .set(updates)
        .where(whereClause)
        .returning();

      if (!pool) {
        if (updates.status && oldStatus) {
          const [latestPool] = await db
            .select({ id: eventPools.id, status: eventPools.status })
            .from(eventPools)
            .where(eq(eventPools.id, req.params.id));

          if (!latestPool) {
            return res.status(404).json({ message: "Event pool not found" });
          }

          return res.status(409).json({
            message: "Event pool status changed during update. Please retry.",
            code: "STALE_STATUS",
            from: oldStatus,
            current: latestPool.status,
            to: updates.status,
          });
        }

        return res.status(404).json({ message: "Event pool not found" });
      }

      shellCache.invalidateDiscover();

      if (bindingAudit) {
        logAdminAudit({
          action: "EVENT_POOL_DEAL_BOUND",
          adminId: getActingAdminId(req),
          adminRole: (req as any).adminRole,
          targetEntityType: "event_pool",
          targetEntityId: pool.id,
          before: bindingAudit.before,
          after: {
            ...bindingAudit.after,
            unbound: bindingAudit.type === "unbind",
          },
          context: { changeType: bindingAudit.type },
        });
      }

      if (touchedGenderBalance) {
        logAdminAudit({
          action: "EVENT_POOL_UPDATED",
          adminId: getActingAdminId(req),
          adminRole: (req as any).adminRole,
          targetEntityType: "event_pool",
          targetEntityId: pool.id,
          before: genderBalanceBefore,
          after: {
            genderBalanceMode: pool.genderBalanceMode,
            genderBalanceBonusPoints: pool.genderBalanceBonusPoints,
            minFemaleCount: pool.minFemaleCount,
            minMaleCount: pool.minMaleCount,
          },
        });
      }

      if (updates.status && updates.status !== oldStatus) {
        logAdminAudit({
          action: "EVENT_POOL_STATUS_CHANGED",
          adminId: getActingAdminId(req),
          adminRole: (req as any).adminRole,
          targetEntityType: "event_pool",
          targetEntityId: pool.id,
          before: { status: oldStatus },
          after: { status: pool.status },
        });

        // WeCom notification when pool is cancelled
        if (pool.status === "cancelled") {
          // Connection-selection invalidation (G0 P0 hardening, 2026-11-10):
          // an admin cancel must close the 24h 互选 window and void every
          // non-mutual selection for the pool's tables IMMEDIATELY, before the
          // reveal sweep could turn a cancelled event into a delivered
          // connection. Awaited (not fire-and-forget) so the window is already
          // closed when this response lands; a failure is logged rather than
          // 500-ing the cancel — the reveal eligibility predicate in
          // `connectionSelectionRepo` is the fail-closed layer.
          try {
            const { invalidateConnectionSelections } = await import(
              "../../lib/connectionSelectionLifecycle"
            );
            await invalidateConnectionSelections({
              poolId: pool.id,
              reason: "pool_cancelled",
            });
          } catch (invalidateError) {
            logger.error("Failed to invalidate connection selections on pool cancel", {
              poolId: pool.id,
              error: String(invalidateError),
            });
          }

          void (async () => {
            try {
              const adminId = getActingAdminId(req);
              const [adminUserRecord] = await db.select({ displayName: users.displayName }).from(users).where(eq(users.id, adminId));
              const [adminAccountRecord] = await db.select({ displayName: adminAccounts.displayName }).from(adminAccounts).where(eq(adminAccounts.id, adminId));
              const adminName = adminUserRecord?.displayName || adminAccountRecord?.displayName || adminId;
              const totalReg = pool.totalRegistrations || 0;
              // Resolve the flag first so the cancel alert reports the real
              // refund state (2026-08-05 review NIT-10).
              const { getFeatureFlag } = await import("../../lib/featureFlags");
              const autoRefundEnabled = await getFeatureFlag("autoRefundEnabled", true);
              await notifyPoolCancelled({
                poolTitle: pool.title,
                poolDate: pool.dateTime ? new Date(pool.dateTime).toLocaleString("zh-CN") : "待定",
                poolCity: pool.city,
                poolDistrict: pool.district || undefined,
                poolId: pool.id,
                registeredUserCount: totalReg,
                matchedGroupCount: pool.successfulMatches || 0,
                revenueImpact: (pool.price || 0) * totalReg * 100,
                cancellationReason: "管理后台操作",
                adminName: adminName,
                autoRefund: autoRefundEnabled,
                usersNotified: autoRefundEnabled,
              });

              // Auto-refund pipeline (2026-08-05): refund every paid
              // registration; results land in a separate WeCom summary.
              const { refundPoolCancellation } = await import("../../services/autoRefundService");
              await refundPoolCancellation(pool.id, pool.title);
            } catch (notifyErr) {
              logger.warn("Failed to send pool cancellation WeCom notification", { error: String(notifyErr) });
            }
          })();
        }
      }

      res.json(pool);
    } catch (error) {
      logger.error("Error updating event pool", { poolId: req.params.id, error: String(error) });
      res.status(500).json({ message: "Failed to update event pool" });
    }
  });

  // Event Pools - Get registrations for a pool
  app.get("/api/admin/event-pools/:id/registrations", requireAdmin, async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 500, 1000);
      const offset = parseInt(req.query.offset as string) || 0;

      const registrations = await db
        .select({
          id: eventPoolRegistrations.id,
          poolId: eventPoolRegistrations.poolId,
          userId: eventPoolRegistrations.userId,
          budgetRange: eventPoolRegistrations.budgetRange,
          preferredLanguages: eventPoolRegistrations.preferredLanguages,
          eventIntent: eventPoolRegistrations.eventIntent,
          cuisinePreferences: eventPoolRegistrations.cuisinePreferences,
          dietaryRestrictions: eventPoolRegistrations.dietaryRestrictions,
          tasteIntensity: eventPoolRegistrations.tasteIntensity,
          matchStatus: eventPoolRegistrations.matchStatus,
          assignedGroupId: eventPoolRegistrations.assignedGroupId,
          matchScore: eventPoolRegistrations.matchScore,
          registeredAt: eventPoolRegistrations.registeredAt,
          userName: users.displayName,
          userFirstName: users.firstName,
          userLastName: users.lastName,
          userEmail: users.email,
          userGender: users.gender,
          userBirthdate: users.birthdate,
          userIndustryNiche: users.industryNicheLabel,
          userIndustryCategory: users.industryCategoryLabel,
          userArchetype: users.archetype,
        })
        .from(eventPoolRegistrations)
        .innerJoin(users, eq(eventPoolRegistrations.userId, users.id))
        .where(eq(eventPoolRegistrations.poolId, req.params.id))
        .limit(limit)
        .offset(offset);

      res.json(registrations);
    } catch (error) {
      logger.error("Error fetching registrations", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch registrations" });
    }
  });

  // Event Pools - Get groups for a pool
  app.get("/api/admin/event-pools/:id/groups", requireAdmin, async (req, res) => {
    try {
      const groups = await db.query.eventPoolGroups.findMany({
        where: (groups: any, { eq }: any) => eq(groups.poolId, req.params.id),
        orderBy: (groups: any, { asc }: any) => [asc(groups.groupNumber)],
      });

      const groupsWithMembers = await Promise.all(groups.map(async (group: any) => {
        const members = await db
          .select({
            registrationId: eventPoolRegistrations.id,
            userId: eventPoolRegistrations.userId,
            userName: users.displayName,
            userFirstName: users.firstName,
            userLastName: users.lastName,
            userGender: users.gender,
            userArchetype: users.archetype,
            userIndustryNiche: users.industryNicheLabel,
            userIndustryCategory: users.industryCategoryLabel,
            matchScore: eventPoolRegistrations.matchScore,
          })
          .from(eventPoolRegistrations)
          .innerJoin(users, eq(eventPoolRegistrations.userId, users.id))
          .where(eq(eventPoolRegistrations.assignedGroupId, group.id));

        return {
          ...group,
          members,
        };
      }));

      res.json(groupsWithMembers);
    } catch (error) {
      logger.error("Error fetching groups", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch groups" });
    }
  });

  // Event Pools - Manually add a registered user to an existing group
  // (admin seat assignment; no matching logic — see lib/poolGroupAdmin.ts).
  // Body accepts { registrationId } (current admin-client button) or { userId }.
  app.post("/api/admin/event-pools/:id/groups/:groupId/add-member", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const parsed = addMemberBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Invalid add-member payload",
          errors: parsed.error.issues,
        });
      }

      const result = await addMemberToPoolGroup({
        poolId: req.params.id,
        groupId: req.params.groupId,
        userId: parsed.data.userId,
        registrationId: parsed.data.registrationId,
      });

      if (!result.ok) {
        return res.status(result.status).json({ message: result.message });
      }

      if (result.memberAdded) {
        logAdminAudit({
          action: "POOL_GROUP_MEMBER_ADDED",
          adminId: getActingAdminId(req),
          adminRole: (req as any).adminRole,
          targetEntityType: "event_pool_group",
          targetEntityId: result.groupId,
          context: {
            poolId: result.poolId,
            registrationId: result.registrationId,
            userId: result.userId,
            memberCount: result.memberCount,
          },
        });
      }

      return res.json(result);
    } catch (error) {
      logger.error("[AdminEventPools] add-member failed", { error: String(error) });
      return res.status(500).json({ message: "Failed to add member to group" });
    }
  });

  // Event Pools - Trigger matching algorithm
  app.post("/api/admin/event-pools/:id/match", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const poolId = req.params.id;

      const pool = await db.query.eventPools.findFirst({
        where: (pools: any, { eq }: any) => eq(pools.id, poolId),
      });

      if (!pool) {
        return res.status(404).json({ message: "Event pool not found" });
      }

      if (pool.status !== "active") {
        return res.status(400).json({ message: "Pool is not in active status" });
      }

      const groups = await matchEventPool(poolId);
      await saveMatchResults(poolId, groups);

      const matchAdminId = getActingAdminId(req);
      logAdminAudit({
        action: "EVENT_POOL_MATCHED",
        adminId: matchAdminId,
        adminRole: (req as any).adminRole,
        targetEntityType: "event_pool",
        targetEntityId: poolId,
        after: { groupCount: groups.length, totalMatched: groups.reduce((sum, g) => sum + g.members.length, 0) },
      });

      res.json({
        message: "Matching completed successfully",
        groupCount: groups.length,
        totalMatched: groups.reduce((sum, g) => sum + g.members.length, 0),
        groups: groups.map(g => ({
          memberCount: g.members.length,
          avgChemistryScore: g.avgChemistryScore,
          diversityScore: g.diversityScore,
          overallScore: g.overallScore,
        })),
      });
    } catch (error: any) {
      logger.error("Error matching event pool", { error: String(error) });
      res.status(500).json({
        message: "Failed to match event pool",
        error: error.message,
      });
    }
  });

  // Event Pools - Get pair-scores matrix for a pool
  app.get("/api/admin/event-pools/:id/pair-scores", requireAdmin, async (req, res) => {
    try {
      const groups = await db.query.eventPoolGroups.findMany({
        where: (groups: any, { eq }: any) => eq(groups.poolId, req.params.id),
        orderBy: (groups: any, { asc }: any) => [asc(groups.groupNumber)],
      });

      const pairScores = groups.map((group: any) => ({
        groupId: group.id,
        groupNumber: group.groupNumber,
        memberCount: group.memberCount,
        avgChemistryScore: group.avgChemistryScore,
        diversityScore: group.diversityScore,
        communicationBalance: group.communicationBalance,
        genderBalanceScore: group.genderBalanceScore,
        overallScore: group.overallScore,
        temperatureLevel: group.temperatureLevel,
      }));

      res.json(pairScores);
    } catch (error) {
      logger.error("Error fetching pair scores", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch pair scores" });
    }
  });
}
