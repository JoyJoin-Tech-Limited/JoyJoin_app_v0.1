import type { Express, Request } from "express";
import { z } from "zod";
import {
  type AdminUserDto,
  type AdminProfileCompleteness,
  type AdminUserSegmentFacts,
  getCanonicalDisplayName,
} from "@shared/api/adminUser";
import { db } from "../../db";
import { eq, and, or, inArray, desc, gt, isNotNull, sql } from "drizzle-orm";
import { requireAdmin, requireOperatorOrAbove } from "../../adminAuth";
import { logger } from "../../lib/logger";
import { getActingAdminId } from "../../lib/getActingAdminId";
import { logAdminAudit } from "../../lib/adminAuditLogger";
import { storage } from "../../storage";
import { revokeUserSessions } from "../../lib/revokeUserSessions";
import { clearUserBanCache } from "../../middleware/auth";
import { getMatchingMetricsSnapshot } from "../../matchingMetrics";
import { getStalledOnboardingUsers } from "../../repositories/onboardingTerminalRepo";
import {
  countNewUsers,
  countPendingRefunds,
  countPendingReports,
  countStuckOnboarding,
  getUnderfilledPoolsClosingSoon,
} from "../../lib/adminMetrics";
import { getAuthenticatedUserId } from "../../lib/requestAuth";
import { notifyAdminAction } from "../../lib/wecomNotifications";
import { cascadeDeleteByIds } from "../../lib/fkCascadeDelete";
import { reassignOrTombstoneHostedSessions } from "../../lib/socialIcebreakerStore";
import { resolveEntitlementMode } from "../../lib/entitlement";
import { getAdminUserCommercialSnapshot } from "../../lib/adminMetrics";
import { registerAdminSocialIcebreakerRoutes } from "./adminSocialIcebreaker";
import { assessmentSessions, eventAttendance, eventPoolRegistrations, eventPoolGroups, eventPools, connections, matchHistory, userInterests, poolMatchingLogs, users, events, payments, subscriptions } from "@shared/schema";

/**
 * Account-deletion retention set (memo 2026-10-06, Option B): de-identified
 * financial rows survive deletion of the user. Single source — extend here
 * (children such as `refund_attempts` ride along via the retained parent).
 */
export const RETAINED_USER_TABLES = ["payments"] as const;

const PENDING_REFUND_DELETE_CODE = "PENDING_REFUND_IN_PROGRESS";

type AdminUserInterestSummary = {
  userId: string;
  totalSelections: number | null;
  selections: any[] | null;
  topPriorities: any[] | null;
};

function isProfileFieldFilled(value: any, isArray?: boolean): boolean {
  if (isArray) return Array.isArray(value) && value.length > 0;
  return value !== null && value !== undefined && value !== "";
}

/**
 * Canonical, deterministic profile-completeness score for admin surfaces.
 * Uses only fields actively collected in onboarding/profile and the
 * user_interests join for interest data.
 */
export function calculateAdminProfileCompleteness(input: {
  user: any;
  interests?: { totalSelections?: number | null; selections?: any[] | null; topPriorities?: any[] | null } | null;
}): AdminProfileCompleteness {
  const { user, interests } = input;

  const hasIndustry = !!(
    user.industryRawInput ||
    user.industryCategoryLabel ||
    user.industrySegmentLabel ||
    user.industryNicheLabel
  );

  const hasInterests = !!(
    interests &&
    ((Array.isArray(interests.selections) && interests.selections.length > 0) ||
      (typeof interests.totalSelections === "number" && interests.totalSelections > 0))
  );

  const fields: Array<{
    key?: string;
    label: string;
    weight: number;
    isArray?: boolean;
    check?: () => boolean;
  }> = [
    { key: "displayName", label: "昵称", weight: 1 },
    { key: "gender", label: "性别", weight: 1 },
    { key: "birthdate", label: "生日", weight: 1 },
    { key: "currentCity", label: "城市", weight: 1 },
    { key: "intent", label: "活动意向", weight: 1, isArray: true },
    { label: "社交原型", weight: 1, check: () => !!(user.archetype || user.primaryArchetype) },
    { key: "relationshipStatus", label: "感情状态", weight: 0.5 },
    { key: "educationLevel", label: "学历", weight: 0.5 },
    { key: "lifeStage", label: "人生阶段", weight: 0.5 },
    { label: "职业", weight: 1, check: () => hasIndustry },
    { key: "bio", label: "个人签名", weight: 0.5 },
    { key: "wechatContactId", label: "微信号", weight: 0.5 },
    { key: "dietaryRestrictions", label: "忌口偏好", weight: 0.5, isArray: true },
    { key: "preferredLanguages", label: "语言偏好", weight: 0.5, isArray: true },
    { label: "兴趣", weight: 1, check: () => hasInterests },
  ];

  const totalWeight = fields.reduce((sum, f) => sum + f.weight, 0);
  let filledWeight = 0;
  const missingFields: string[] = [];

  for (const field of fields) {
    const isFilled = field.check
      ? field.check()
      : isProfileFieldFilled(user[field.key!], field.isArray);
    if (isFilled) {
      filledWeight += field.weight;
    } else {
      missingFields.push(field.label);
    }
  }

  const score = totalWeight > 0 ? Math.round((filledWeight / totalWeight) * 100) : 0;
  const starRating =
    score >= 90 ? 5 : score >= 75 ? 4 : score >= 55 ? 3 : score >= 35 ? 2 : 1;

  return { score, starRating, missingFields };
}

function deriveInterestsTop(interests: any): string[] | undefined {
  if (!interests) return undefined;
  if (Array.isArray(interests.topPriorities) && interests.topPriorities.length > 0) {
    return interests.topPriorities.map((p: any) => p.label).filter(Boolean);
  }
  if (Array.isArray(interests.selections) && interests.selections.length > 0) {
    return interests.selections.map((s: any) => s.label).filter(Boolean);
  }
  return undefined;
}

/**
 * Deterministic allow-list DTO for admin user GET endpoints.
 *
 * Deny-list of sensitive/internal columns that must never be added:
 * password, wechatSessionKey, wechatOpenId, wechatId (legacy), dailyTokenUsed,
 * lastTokenResetDate, aiFrozenUntil, interestsTelemetry, vibeVector,
 * inferredTraits, inferenceConfidence, conversationMode, primaryLinguisticStyle,
 * conversationEnergy, negationReliability, insightLedger, personalityTraits,
 * personalityChallenges, idealMatch, energyLevel, placeOfOrigin, longTermBase.
 */
export function toAdminUserDto(
  user: any,
  options: {
    profileCompleteness: AdminProfileCompleteness;
    interests?: { totalSelections?: number | null; selections?: any[] | null; topPriorities?: any[] | null } | null;
    segmentFacts?: AdminUserSegmentFacts | null;
  },
): AdminUserDto {
  const { profileCompleteness, interests } = options;
  return {
    id: user.id,
    email: user.email ?? null,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    displayName: user.displayName ?? null,
    wechatNickname: user.wechatNickname ?? null,
    phoneNumber: user.phoneNumber ?? null,
    profileImageUrl: user.profileImageUrl ?? null,
    birthdate: user.birthdate ?? null,
    ageVisibility: user.ageVisibility ?? null,
    gender: user.gender ?? null,
    pronouns: user.pronouns ?? null,
    relationshipStatus: user.relationshipStatus ?? null,
    lifeStage: user.lifeStage ?? null,
    ageMatchPreference: user.ageMatchPreference ?? null,
    educationLevel: user.educationLevel ?? null,
    educationVisibility: user.educationVisibility ?? null,
    occupationId: user.occupationId ?? null,
    standardizedOccupationId: user.standardizedOccupationId ?? null,
    workMode: user.workMode ?? null,
    workVisibility: user.workVisibility ?? null,
    hometownRegionCity: user.hometownRegionCity ?? null,
    hometownAffinityOptin: user.hometownAffinityOptin ?? null,
    currentCity: user.currentCity ?? null,
    accessibilityNeeds: user.accessibilityNeeds ?? null,
    safetyNoteHost: user.safetyNoteHost ?? null,
    intent: user.intent ?? null,
    hasCompletedRegistration: user.hasCompletedRegistration ?? null,
    hasCompletedInterestsTopics: user.hasCompletedInterestsTopics ?? null,
    hasCompletedPersonalityTest: user.hasCompletedPersonalityTest ?? null,
    hasSeenProfileReview: user.hasSeenProfileReview ?? null,
    hasCompletedInterestsCarousel: user.hasCompletedInterestsCarousel ?? null,
    onboardingCheckpoint: user.onboardingCheckpoint ?? null,
    onboardingCheckpointTimestamp: user.onboardingCheckpointTimestamp ?? null,
    interestsDeep: user.interestsDeep ?? null,
    interestsRankedTop3: user.interestsRankedTop3 ?? null,
    interestFavorite: user.interestFavorite ?? null,
    bio: user.bio ?? null,
    preferredLanguages: user.preferredLanguages ?? null,
    dietaryRestrictions: user.dietaryRestrictions ?? null,
    tableVibePreference: user.tableVibePreference ?? null,
    defaultPreferenceStrictness: user.defaultPreferenceStrictness ?? null,
    defaultPreferredDistricts: user.defaultPreferredDistricts ?? null,
    defaultGenderComposition: user.defaultGenderComposition ?? null,
    defaultAcceptPairs: user.defaultAcceptPairs ?? null,
    defaultKolComfort: user.defaultKolComfort ?? null,
    socialStyle: user.socialStyle ?? null,
    icebreakerRole: user.icebreakerRole ?? null,
    venueStylePreference: user.venueStylePreference ?? null,
    cuisinePreference: user.cuisinePreference ?? null,
    favoriteRestaurant: user.favoriteRestaurant ?? null,
    favoriteRestaurantReason: user.favoriteRestaurantReason ?? null,
    archetype: user.archetype ?? null,
    primaryArchetype: user.primaryArchetype ?? null,
    secondaryArchetype: user.secondaryArchetype ?? null,
    roleSubtype: user.roleSubtype ?? null,
    debateComfort: user.debateComfort ?? null,
    needsPersonalityRetake: user.needsPersonalityRetake ?? null,
    eventsAttended: user.eventsAttended ?? null,
    matchesMade: user.matchesMade ?? null,
    experiencePoints: user.experiencePoints ?? null,
    joyCoins: user.joyCoins ?? null,
    currentLevel: user.currentLevel ?? null,
    activityStreak: user.activityStreak ?? null,
    lastActivityDate: user.lastActivityDate ?? null,
    streakFreezeAvailable: user.streakFreezeAvailable ?? null,
    eventCredits: user.eventCredits ?? null,
    eventCreditsExpiry: user.eventCreditsExpiry ?? null,
    isAdmin: user.isAdmin ?? null,
    isBanned: user.isBanned ?? null,
    isTestBot: user.isTestBot ?? null,
    violationCount: user.violationCount ?? null,
    lastViolationReason: user.lastViolationReason ?? null,
    viewedEventAnimations: user.viewedEventAnimations ?? null,
    registrationMethod: user.registrationMethod ?? null,
    registrationCompletedAt: user.registrationCompletedAt ?? null,
    onboardingRestartCount: user.onboardingRestartCount ?? null,
    industryCategory: user.industryCategory ?? null,
    industryCategoryLabel: user.industryCategoryLabel ?? null,
    industrySegmentNew: user.industrySegmentNew ?? null,
    industrySegmentLabel: user.industrySegmentLabel ?? null,
    industryNiche: user.industryNiche ?? null,
    industryNicheLabel: user.industryNicheLabel ?? null,
    industryRawInput: user.industryRawInput ?? null,
    industryNormalized: user.industryNormalized ?? null,
    industrySource: user.industrySource ?? null,
    industryConfidence: user.industryConfidence ?? null,
    industryClassifiedAt: user.industryClassifiedAt ?? null,
    industryLastVerifiedAt: user.industryLastVerifiedAt ?? null,
    socialTag: user.socialTag ?? null,
    socialTagSelectedAt: user.socialTagSelectedAt ?? null,
    wechatContactId: user.wechatContactId ?? null,
    wechatContactIdSetAt: user.wechatContactIdSetAt ?? null,
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    interestsTop: deriveInterestsTop(interests),
    segmentFacts: options.segmentFacts ?? null,
    profileCompleteness,
  };
}

/**
 * Query contract for the 卡壳用户 support queue. `terminalStep` is restricted to
 * the onboarding steps the repo can actually bucket; `discover` / `welcome-back`
 * are post-onboarding surfaces and never terminal states for this queue.
 */
const stalledUsersQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  terminalStep: z
    .enum([
      "login",
      "personality-test",
      "personality-test-results",
      "essential-data",
      "extended-data",
      "profile-review",
    ])
    .optional(),
});

/**
 * User-management segmentation (2026-12-08).
 *
 * Tabs are population views, not a partition: 复购 is a subset of 参加过活动,
 * so `all ≠ new + tested_no_booking + attended + repeat`. The server owns the
 * definitions below; the client only selects a key.
 *
 * `banned`, `stuck`, and `subscribed` are legacy `filter` values kept for deep
 * links. They are not peer tabs: `stuck` uses a different CTE/denominator and
 * `banned` is an account-status filter.
 */
const ADMIN_USER_SEGMENTS = ["all", "new", "tested_no_booking", "attended", "repeat"] as const;
export type AdminUserSegment = (typeof ADMIN_USER_SEGMENTS)[number];

const ADMIN_USER_SORTS = [
  "created_desc",
  "created_asc",
  "last_attended_desc",
  "events_desc",
  "last_login_desc",
] as const;
export type AdminUserSort = (typeof ADMIN_USER_SORTS)[number];

type AdminUserFilterValue = AdminUserSegment | "banned" | "stuck" | "subscribed";

export function normalizeAdminUserSegment(value: unknown): AdminUserFilterValue {
  const raw = typeof value === "string" ? value : "";
  if ((ADMIN_USER_SEGMENTS as readonly string[]).includes(raw)) return raw as AdminUserSegment;
  if (raw === "banned" || raw === "stuck" || raw === "subscribed") return raw;
  return "all";
}

/**
 * Default order per segment. `null` means "no explicit sort was requested" and
 * the route applies the segment default.
 */
export function normalizeAdminUserSort(value: unknown, segment: AdminUserFilterValue): AdminUserSort {
  const raw = typeof value === "string" ? value : "";
  if ((ADMIN_USER_SORTS as readonly string[]).includes(raw)) return raw as AdminUserSort;
  if (segment === "repeat") return "events_desc";
  if (segment === "attended") return "last_attended_desc";
  return "created_desc";
}

/**
 * Bulk segment facts. One query per fact family avoids the N+1 that a
 * per-user `getAdminUserCommercialSnapshot` call would create. All four
 * queries are bounded by the current page's candidate user ids.
 *
 * 成局 authority = `event_pool_registrations.match_status === 'completed'`
 * written by the pool completion sweep. This is intentionally different from
 * the check-in-based finance snapshot (`attendance_status IN confirmed/late`).
 */
async function loadAdminUserSegmentFacts(
  userIds: string[],
): Promise<Map<string, AdminUserSegmentFacts>> {
  const facts = new Map<string, AdminUserSegmentFacts>();
  if (userIds.length === 0) return facts;

  for (const id of userIds) {
    facts.set(id, {
      completedEventCount: 0,
      lastCompletedEventAt: null,
      hasEventBooking: false,
      personalityTestCompletedAt: null,
    });
  }

  const [completedRows, bookingRows, attendanceRows, testRows] = await Promise.all([
    db
      .select({
        userId: eventPoolRegistrations.userId,
        completedEventCount: sql<number>`count(distinct ${eventPoolRegistrations.poolId})`.as(
          "completed_event_count",
        ),
        lastCompletedEventAt: sql<Date | null>`max(${eventPools.dateTime})`.as(
          "last_completed_event_at",
        ),
      })
      .from(eventPoolRegistrations)
      .innerJoin(eventPools, eq(eventPoolRegistrations.poolId, eventPools.id))
      .where(
        and(
          inArray(eventPoolRegistrations.userId, userIds),
          eq(eventPoolRegistrations.matchStatus, "completed"),
        ),
      )
      .groupBy(eventPoolRegistrations.userId),
    db
      .select({ userId: eventPoolRegistrations.userId })
      .from(eventPoolRegistrations)
      .where(inArray(eventPoolRegistrations.userId, userIds))
      .groupBy(eventPoolRegistrations.userId),
    db
      .select({ userId: eventAttendance.userId })
      .from(eventAttendance)
      .where(inArray(eventAttendance.userId, userIds))
      .groupBy(eventAttendance.userId),
    db
      .select({
        userId: assessmentSessions.userId,
        completedAt: sql<Date | null>`max(${assessmentSessions.completedAt})`.as(
          "personality_test_completed_at",
        ),
      })
      .from(assessmentSessions)
      .where(
        and(
          inArray(assessmentSessions.userId, userIds),
          isNotNull(assessmentSessions.completedAt),
        ),
      )
      .groupBy(assessmentSessions.userId),
  ]);

  for (const row of completedRows) {
    const fact = facts.get(row.userId);
    if (!fact) continue;
    fact.completedEventCount = Number(row.completedEventCount) || 0;
    fact.lastCompletedEventAt = row.lastCompletedEventAt ?? null;
  }
  for (const row of bookingRows) {
    const fact = facts.get(row.userId);
    if (fact) fact.hasEventBooking = true;
  }
  for (const row of attendanceRows) {
    const fact = facts.get(row.userId);
    if (fact) fact.hasEventBooking = true;
  }
  for (const row of testRows) {
    if (!row.userId) continue;
    const fact = facts.get(row.userId);
    if (fact) fact.personalityTestCompletedAt = row.completedAt ?? null;
  }

  return facts;
}

export function compareAdminUserDtos(
  a: AdminUserDto,
  b: AdminUserDto,
  sort: AdminUserSort,
): number {
  const time = (value: unknown): number => {
    if (!value) return 0;
    const parsed = value instanceof Date ? value.getTime() : new Date(String(value)).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const createdA = time(a.createdAt);
  const createdB = time(b.createdAt);
  const lastA = time(a.segmentFacts?.lastCompletedEventAt);
  const lastB = time(b.segmentFacts?.lastCompletedEventAt);
  const loginA = time(a.lastLoginAt);
  const loginB = time(b.lastLoginAt);
  const eventsA = a.segmentFacts?.completedEventCount ?? 0;
  const eventsB = b.segmentFacts?.completedEventCount ?? 0;
  const idCompare = String(a.id).localeCompare(String(b.id));

  switch (sort) {
    case "created_asc":
      return createdA - createdB || idCompare;
    case "last_attended_desc":
      return lastB - lastA || createdB - createdA || idCompare;
    case "events_desc":
      return eventsB - eventsA || lastB - lastA || createdB - createdA || idCompare;
    case "last_login_desc":
      return loginB - loginA || createdB - createdA || idCompare;
    case "created_desc":
    default:
      return createdB - createdA || idCompare;
  }
}

/**
 * Segment counts over the base population (after search/geo/account/completeness
 * filters, before the segment predicate). Exported so the fixture test can lock
 * the one-denominator rule used by tab labels, the result summary, and CSV.
 */
export function computeAdminUserSegmentCounts(
  users: AdminUserDto[],
  newWindowStart: Date,
): Record<AdminUserSegment, number> {
  return {
    all: users.length,
    new: users.filter(
      (u) => u.createdAt && new Date(u.createdAt).getTime() >= newWindowStart.getTime(),
    ).length,
    tested_no_booking: users.filter(
      (u) => u.hasCompletedPersonalityTest === true && u.segmentFacts?.hasEventBooking !== true,
    ).length,
    attended: users.filter((u) => (u.segmentFacts?.completedEventCount ?? 0) >= 1).length,
    repeat: users.filter((u) => (u.segmentFacts?.completedEventCount ?? 0) >= 2).length,
  };
}

export function filterAdminUserDtosBySegment(
  users: AdminUserDto[],
  segment: AdminUserFilterValue,
  newWindowStart: Date,
): AdminUserDto[] {
  switch (segment) {
    case "new":
      return users.filter(
        (u) => u.createdAt && new Date(u.createdAt).getTime() >= newWindowStart.getTime(),
      );
    case "tested_no_booking":
      return users.filter(
        (u) => u.hasCompletedPersonalityTest === true && u.segmentFacts?.hasEventBooking !== true,
      );
    case "attended":
      return users.filter((u) => (u.segmentFacts?.completedEventCount ?? 0) >= 1);
    case "repeat":
      return users.filter((u) => (u.segmentFacts?.completedEventCount ?? 0) >= 2);
    case "all":
    case "banned":
    case "stuck":
    case "subscribed":
    default:
      return users;
  }
}

export function paginateAdminUserDtos(
  users: AdminUserDto[],
  page: number,
  limit: number,
): { items: AdminUserDto[]; page: number; limit: number; total: number; totalPages: number } {
  const total = users.length;
  const offset = (page - 1) * limit;
  return {
    items: users.slice(offset, offset + limit),
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

/**
 * Share of the base population with a last-login timestamp inside 30 days.
 * The client only exposes the 最近登录 sort when this reaches 0.6, so a sparse
 * rollout does not sort most users into a meaningless 未知 bucket.
 */
export function computeLastLoginCoverage30d(users: AdminUserDto[], now: Date = new Date()): number {
  if (users.length === 0) return 0;
  const cutoff = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const covered = users.filter((u) => {
    if (!u.lastLoginAt) return false;
    const parsed = new Date(u.lastLoginAt).getTime();
    return Number.isFinite(parsed) && parsed >= cutoff;
  }).length;
  return covered / users.length;
}

export function registerAdminUserRoutes(app: Express): void {

  // ============ AUTH MIDDLEWARE ============
  
  async function requireAuth(req: Request, res: any, next: any) {
    if (!getAuthenticatedUserId(req)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    next();
  }

  // Dashboard Statistics
  app.get("/api/admin/stats", requireAdmin, async (req, res) => {
    try {
      // D1 (2026-10-22): this endpoint used to load EVERY user into Node memory
      // (`storage.getAllUsers()`) and compute every distribution with
      // Array.reduce. At 100k users that is a multi-hundred-MB spike on a 2g
      // container for a dashboard nobody has opened yet. Each distribution is
      // now a SQL GROUP BY; only profile completeness still needs the per-user
      // scoring function, so it runs over a bounded sample and reports
      // `isSampled` instead of silently truncating.
      const COMPLETENESS_SAMPLE_CAP = 20_000;

      // 新增用户 now delegates to `countNewUsers` (single metric source). The
      // inline pair of `created_at >= NOW() - INTERVAL '7 days'` queries that
      // used to live here counted test bots and staff accounts, so the v1
      // rollback dashboard could disagree with 运营指挥台 by exactly the number
      // of synthetic accounts.
      const now = new Date();
      const thisWeekRange = { from: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), to: now };
      const prevWeekRange = {
        from: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000),
        to: thisWeekRange.from,
      };

      const [
        totalUsersResult,
        subscribedUsersResult,
        newUsersThisWeekResult,
        newUsersPrevWeekResult,
        monthlyRevenueResult,
        eventsThisMonthResult,
        personalityRows,
        archetypeRows,
        cityRows,
        levelRows,
        gamificationResult,
        completenessSample,
        completenessTotalResult,
      ] = await Promise.all([
        db.execute(sql`SELECT COUNT(*)::int as count FROM ${users}`),
        db.execute(sql`SELECT COUNT(*)::int as count FROM ${subscriptions} WHERE status = 'active'`),
        countNewUsers(thisWeekRange),
        countNewUsers(prevWeekRange),
        // TODO(metrics): duplicate of the revenue sums in lib/adminMetrics.ts
        // (`getRevenueSplit`). This is a calendar-month window over an unfiltered
        // `payment_type`, so 单场局票 and 预付 (连局包/月卡) cash are added
        // together. Delegating would change the reported figure — that is a
        // decision, not a mechanical swap.
        db.execute(sql`SELECT COALESCE(SUM(final_amount), 0)::int as total FROM ${payments} WHERE status = 'completed' AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM NOW()) AND EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW())`),
        db.execute(sql`SELECT COUNT(*)::int as count FROM blind_box_events WHERE created_at >= date_trunc('month', NOW())`),
        db
          .select({ key: users.primaryArchetype, count: sql<number>`COUNT(*)::int` })
          .from(users)
          .where(sql`${users.primaryArchetype} IS NOT NULL`)
          .groupBy(users.primaryArchetype),
        db
          .select({ key: users.archetype, count: sql<number>`COUNT(*)::int` })
          .from(users)
          .where(sql`${users.archetype} IS NOT NULL`)
          .groupBy(users.archetype),
        db
          .select({ key: users.currentCity, count: sql<number>`COUNT(*)::int` })
          .from(users)
          .where(sql`${users.currentCity} IS NOT NULL`)
          .groupBy(users.currentCity),
        db
          .select({ key: users.currentLevel, count: sql<number>`COUNT(*)::int` })
          .from(users)
          .groupBy(users.currentLevel),
        db.execute(sql`
          SELECT
            COALESCE(SUM(experience_points), 0)::bigint as total_xp,
            COALESCE(SUM(joy_coins), 0)::bigint as total_coins,
            COUNT(*) FILTER (WHERE activity_streak > 0)::int as active_streak,
            COALESCE(AVG(COALESCE(current_level, 1)), 1)::float as avg_level
          FROM ${users}
        `),
        db.select().from(users).limit(COMPLETENESS_SAMPLE_CAP),
        db.execute(sql`SELECT COUNT(*)::int as count FROM ${users}`),
      ]);

      const totalUsers = Number((totalUsersResult.rows[0] as any).count) || 0;
      const subscribedUsers = Number((subscribedUsersResult.rows[0] as any).count) || 0;
      const newUsersThisWeek = newUsersThisWeekResult.users;
      const newUsersPrevWeek = newUsersPrevWeekResult.users;
      const monthlyRevenue = Number((monthlyRevenueResult.rows[0] as any).total) || 0;
      const eventsThisMonth = Number((eventsThisMonthResult.rows[0] as any).count) || 0;

      // D2 (2026-10-22): this used to be `newUsersThisWeek / totalUsers`, i.e.
      // the new-user SHARE of the base, while the dashboard labelled it
      // 「用户增长 · 相比上周」. It is now a true week-over-week change. When the
      // previous week is empty the rate is undefined — return null and let the
      // UI say 「基线不足」 rather than inventing 0% or +100%.
      const userGrowth =
        newUsersPrevWeek > 0
          ? Math.round(((newUsersThisWeek - newUsersPrevWeek) / newUsersPrevWeek) * 1000) / 10
          : null;
      const userGrowthBaseline = {
        thisWeek: newUsersThisWeek,
        previousWeek: newUsersPrevWeek,
        insufficient: newUsersPrevWeek === 0,
      };

      const toDistribution = (rows: Array<{ key: string | null; count: number }>) =>
        rows.reduce((acc: Record<string, number>, row) => {
          if (row.key) acc[row.key] = Number(row.count) || 0;
          return acc;
        }, {});

      // Personality distribution (archetypes)
      const personalityDistribution = toDistribution(personalityRows);

      // Archetype distribution (12-archetype system)
      const archetypeDistribution = toDistribution(archetypeRows);

      // City distribution
      const cityDistribution = toDistribution(cityRows);

      // Profile completeness — the only metric that still needs the per-user
      // scoring function, so it runs over the bounded sample. The counts are
      // scaled by nothing: when the sample is capped the response says so, and
      // the UI must render it as a sample rather than a census.
      const completenessTotal = Number((completenessTotalResult.rows[0] as any).count) || 0;
      const completenessIsSampled = completenessTotal > COMPLETENESS_SAMPLE_CAP;
      const completenessSampleIds = completenessSample.map((u: any) => u.id);
      const sampleInterests = (
        completenessSampleIds.length > 0
          ? await db
              .select({
                userId: userInterests.userId,
                totalSelections: userInterests.totalSelections,
                selections: userInterests.selections,
                topPriorities: userInterests.topPriorities,
              })
              .from(userInterests)
              .where(inArray(userInterests.userId, completenessSampleIds))
          : []
      ) as Array<AdminUserInterestSummary>;
      const interestsByUser = new Map(sampleInterests.map((row) => [row.userId, row]));

      const completenessStats = {
        star1: 0,
        star2: 0,
        star3: 0,
        star4: 0,
        star5: 0,
        weakUsers: [] as any[],
        isSampled: completenessIsSampled,
        sampleSize: completenessSample.length,
        totalUsers: completenessTotal,
      };
      for (const user of completenessSample) {
        const completeness = calculateAdminProfileCompleteness({
          user,
          interests: interestsByUser.get(user.id),
        });
        if (completeness.starRating === 1) completenessStats.star1++;
        else if (completeness.starRating === 2) completenessStats.star2++;
        else if (completeness.starRating === 3) completenessStats.star3++;
        else if (completeness.starRating === 4) completenessStats.star4++;
        else if (completeness.starRating === 5) completenessStats.star5++;

        // Track weak users (< 50% completeness)
        if (completeness.score < 50 && completenessStats.weakUsers.length < 10) {
          completenessStats.weakUsers.push({
            id: user.id,
            displayName: getCanonicalDisplayName(user),
            score: completeness.score,
            starRating: completeness.starRating,
            missingFields: completeness.missingFields.slice(0, 5),
          });
        }
      }

      // Gamification aggregates — computed in SQL so the vanity metrics stop
      // costing a full table scan in Node.
      const levelDistribution = levelRows.reduce((acc: Record<string, number>, row: { key: number | null; count: number }) => {
        const level = row.key || 1;
        acc[`Lv.${level}`] = (acc[`Lv.${level}`] || 0) + (Number(row.count) || 0);
        return acc;
      }, {});

      const gamificationRow = gamificationResult.rows[0] as any;
      const totalXP = Number(gamificationRow?.total_xp) || 0;
      const totalJoyCoins = Number(gamificationRow?.total_coins) || 0;
      const activeStreakUsers = Number(gamificationRow?.active_streak) || 0;

      const gamificationStats = {
        levelDistribution,
        totalXP,
        totalJoyCoins,
        activeStreakUsers,
        avgLevel: Math.round((Number(gamificationRow?.avg_level) || 1) * 10) / 10,
      };

      // Calculate weekly matching satisfaction and low-scoring matches
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      let weeklyMatchingSatisfaction = 70; // Default value
      let lowScoringMatches = 0;
      
      try {
        // Get recent pool matching logs from past 7 days
        const recentLogs = await db
          .select()
          .from(poolMatchingLogs)
          .where(gt(poolMatchingLogs.createdAt, sevenDaysAgo));
        
        if (recentLogs.length > 0) {
          // Calculate average satisfaction from matchScores (assuming > 70 is satisfied)
          const totalScore = recentLogs.reduce((sum: number, log: any) => {
            const score = typeof log.matchScore === 'number' ? log.matchScore : 0;
            return sum + score;
          }, 0);
          weeklyMatchingSatisfaction = Math.round(totalScore / recentLogs.length);
          
          // Count low-scoring matches (< 50)
          lowScoringMatches = recentLogs.filter((log: any) => {
            const score = typeof log.matchScore === 'number' ? log.matchScore : 0;
            return score < 50;
          }).length;
        }
      } catch (err) {
        logger.warn("Error calculating matching metrics", { data: err });
        // Use defaults if calculation fails
      }

      res.json({
        totalUsers,
        subscribedUsers,
        eventsThisMonth,
        monthlyRevenue,
        newUsersThisWeek,
        userGrowth,
        userGrowthBaseline,
        personalityDistribution,
        archetypeDistribution,
        completenessStats,
        cityDistribution,
        weeklyMatchingSatisfaction,
        lowScoringMatches,
        gamificationStats,
        matchingMetrics: getMatchingMetricsSnapshot(),
      });
    } catch (error) {
      logger.error("Error fetching admin stats", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Operational Dashboard — Today's Events + Alerts
  app.get("/api/admin/ops-dashboard", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      // Today's events. blindBoxEventId is resolved via the pool-group
      // back-link (event_pool_groups.event_id → events.id,
      // event_pool_groups.blind_box_event_id → blind_box_events.id) — the
      // reverse of the resolveCanonicalEventId blind-box branch — so ops
      // can hand the id straight to the blind-box attendance endpoints
      // (/api/admin/events/:eventId/attendance-summary reads
      // blind_box_events.matched_attendees, not events.id).
      const todayEventsResult = await db.execute(sql`
        SELECT
          e.id,
          e.title,
          e.date_time as "dateTime",
          e.location,
          e.status,
          e.max_attendees as "maxAttendees",
          MAX(pg.blind_box_event_id) as "blindBoxEventId",
          COUNT(CASE WHEN ea.status != 'cancelled' THEN 1 END) as "registeredCount",
          COUNT(CASE WHEN ea.status = 'attended' THEN 1 END) as "checkedInCount"
        FROM events e
        LEFT JOIN event_attendance ea ON e.id = ea.event_id
        LEFT JOIN event_pool_groups pg ON pg.event_id = e.id
        WHERE e.date_time >= ${todayStart} AND e.date_time <= ${todayEnd}
        GROUP BY e.id, e.title, e.date_time, e.location, e.status, e.max_attendees
        ORDER BY e.date_time ASC
      `);

      const todayEvents = (todayEventsResult.rows as any[]).map((row) => ({
        id: row.id,
        blindBoxEventId: row.blindBoxEventId ?? null,
        title: row.title,
        dateTime: row.dateTime,
        location: row.location,
        status: row.status,
        maxAttendees: row.maxAttendees,
        registeredCount: Number(row.registeredCount) || 0,
        checkedInCount: Number(row.checkedInCount) || 0,
        noShowCount: Math.max(0, (Number(row.registeredCount) || 0) - (Number(row.checkedInCount) || 0)),
      }));

      // Alerts — every number below comes from lib/adminMetrics.ts, which is the
      // single source for these counts (see its header rule: one concept, one
      // SQL implementation). Do not re-derive them inline here: this handler
      // used to carry its own copies of all four predicates, and the fill test
      // for `underfilledPoolsClosingSoon` had already drifted from the console's
      // definition (D3, 2026-10-22). The response shape is unchanged so
      // AdminWarRoomPage keeps working.
      const [
        pendingReports,
        underfilledPoolsClosingSoon,
        refundsPending,
        usersStuckInOnboarding,
      ] = await Promise.all([
        countPendingReports(),
        getUnderfilledPoolsClosingSoon(24).then((pools) => pools.length),
        countPendingRefunds(),
        countStuckOnboarding(),
      ]);

      res.json({
        todayEvents,
        alerts: {
          pendingReports,
          underfilledPoolsClosingSoon,
          refundsPending,
          usersStuckInOnboarding,
        },
      });
    } catch (error) {
      logger.error("Error fetching ops dashboard", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch ops dashboard" });
    }
  });

  // User Management - Get all users with filters and pagination
  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const {
        search,
        filter,
        status,
        accountStatus,
        sort,
        city,
        archetype,
        intent,
        interest,
        minCompleteness,
        maxCompleteness,
        within,
      } = req.query;
      const page = Math.max(parseInt(req.query.page as string) || 1, 1);
      const limit = Math.max(parseInt(req.query.limit as string) || 50, 1);
      /**
       * 用户管理 hides test bots / staff by default. Admin tools that need the
       * full roster (匹配实验室 selects test users deliberately) opt back in
       * explicitly instead of relying on the old implicit behavior.
       */
      const includeTestBots =
        req.query.includeTestBots === "1" || req.query.includeTestBots === "true";
      const includeAdmins =
        req.query.includeAdmins === "1" || req.query.includeAdmins === "true";

      /**
       * `filter` is the legacy key; `status` is the 2026-12-08 tab contract.
       * Both are accepted so existing `?filter=stuck` / `?filter=banned`
       * deep links keep working. `banned` is an account-status filter, not a
       * peer segment tab.
       */
      const rawFilterValue = typeof filter === "string" ? filter : status;
      const segment = normalizeAdminUserSegment(rawFilterValue);
      const effectiveAccountStatus =
        typeof accountStatus === "string"
          ? accountStatus
          : filter === "banned" || status === "banned"
            ? "banned"
            : "all";
      const bannedOnly = effectiveAccountStatus === "banned";
      const isStuckView = segment === "stuck";
      const withinDays = Math.min(
        Math.max(Number.parseInt(String(within ?? ""), 10) || 30, 1),
        365,
      );
      const newWindowStart = new Date(Date.now() - withinDays * 24 * 60 * 60 * 1000);
      const sortOption = normalizeAdminUserSort(sort, segment);

      // `subscribed` is a known-empty filter (subscription state is not
      // projected here) — short-circuit before touching the DB.
      if (segment === "subscribed") {
        return res.json({
          users: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          meta: {
            segment,
            sort: sortOption,
            segmentCounts: { all: 0, new: 0, tested_no_booking: 0, attended: 0, repeat: 0 },
            hiddenTestBots: 0,
            hiddenAdmins: 0,
          },
        });
      }

      // Search / banned / city / archetype are pushed into SQL. Test-bot and
      // staff exclusion happens in memory so the response can disclose how
      // many rows were hidden instead of silently shrinking the denominator.
      const rawUsers = await storage.getAllUsers({
        search: typeof search === "string" ? search : undefined,
        banned: bannedOnly,
        city: typeof city === "string" ? city : undefined,
        archetype: typeof archetype === "string" ? archetype : undefined,
      });

      const hiddenTestBots = includeTestBots
        ? 0
        : rawUsers.filter((user: any) => user.isTestBot === true).length;
      const hiddenAdmins = includeAdmins
        ? 0
        : rawUsers.filter((user: any) => user.isAdmin === true).length;
      let users = rawUsers.filter(
        (user: any) =>
          (includeTestBots || user.isTestBot !== true) &&
          (includeAdmins || user.isAdmin !== true),
      );

      const userIds = users.map((user: any) => user.id);
      let allUserInterests: Array<AdminUserInterestSummary> = [];
      if (userIds.length > 0) {
        allUserInterests = await db
          .select({
            userId: userInterests.userId,
            totalSelections: userInterests.totalSelections,
            selections: userInterests.selections,
            topPriorities: userInterests.topPriorities,
          })
          .from(userInterests)
          .where(inArray(userInterests.userId, userIds)) as Array<AdminUserInterestSummary>;
      }
      const interestsByUser = new Map(allUserInterests.map((row) => [row.userId, row]));

      if (isStuckView) {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        users = users.filter((user: any) => {
          const checkpoint = user.onboardingCheckpoint;
          const checkpointTime = user.onboardingCheckpointTimestamp
            ? new Date(user.onboardingCheckpointTimestamp)
            : null;
          const createdAt = user.createdAt ? new Date(user.createdAt) : null;
          if (checkpoint === "profile-review") return false;
          return Boolean(
            (checkpointTime && checkpointTime < sevenDaysAgo) ||
              (createdAt && createdAt < sevenDaysAgo),
          );
        });
      }

      if (intent && typeof intent === "string") {
        users = users.filter(
          (user: any) => Array.isArray(user.intent) && user.intent.includes(intent),
        );
      }

      const segmentFactsByUser = await loadAdminUserSegmentFacts(
        users.map((user: any) => user.id),
      );

      let userDtos = users.map((user: any) => {
        const interests = interestsByUser.get(user.id);
        const profileCompleteness = calculateAdminProfileCompleteness({ user, interests });
        return toAdminUserDto(user, {
          profileCompleteness,
          interests,
          segmentFacts: segmentFactsByUser.get(user.id) ?? null,
        });
      });

      // Apply interest filter (deprecated interestsTop is derived from user_interests)
      if (interest && typeof interest === "string") {
        const interestLower = interest.toLowerCase();
        userDtos = userDtos.filter((user) =>
          Array.isArray(user.interestsTop) && user.interestsTop.some((i: string) =>
            i.toLowerCase().includes(interestLower)
          )
        );
      }

      // Apply completeness filters
      if (minCompleteness) {
        const minVal = parseInt(minCompleteness as string);
        userDtos = userDtos.filter((u) => u.profileCompleteness.score >= minVal);
      }
      if (maxCompleteness) {
        const maxVal = parseInt(maxCompleteness as string);
        userDtos = userDtos.filter((u) => u.profileCompleteness.score <= maxVal);
      }

      // Counts describe the base population AFTER search / geo / account-status
      // / completeness filters but BEFORE the segment predicate. This keeps the
      // tab labels stable while a tab is selected, and it is the one denominator
      // shared by the tab count, the result summary, and CSV export.
      const segmentCounts = computeAdminUserSegmentCounts(userDtos, newWindowStart);

      // Server-enforced coverage gate: until at least 60% of the visible
      // population has a last-login timestamp inside 30 days, "最近登录" is not
      // an honest ordering (it would sort almost everyone as null). Fall back
      // to the segment default and report the sort actually applied.
      const lastLoginCoverage30d = computeLastLoginCoverage30d(userDtos);
      const effectiveSortOption: AdminUserSort =
        sortOption === "last_login_desc" && lastLoginCoverage30d < 0.6
          ? normalizeAdminUserSort(undefined, segment)
          : sortOption;

      const filteredUsers = filterAdminUserDtosBySegment(userDtos, segment, newWindowStart).sort(
        (a, b) => compareAdminUserDtos(a, b, effectiveSortOption),
      );
      const pagination = paginateAdminUserDtos(filteredUsers, page, limit);

      res.json({
        users: pagination.items,
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total: pagination.total,
          totalPages: pagination.totalPages,
        },
        meta: {
          segment,
          sort: effectiveSortOption,
          segmentCounts,
          hiddenTestBots,
          hiddenAdmins,
          lastLoginCoverage30d,
        },
      });
    } catch (error) {
      logger.error("Error fetching users", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  /**
   * GET /api/admin/users/stalled?days=30&page=1&limit=20&terminalStep=extended-data
   *
   * The support queue behind the terminal-step distribution: users whose last
   * onboarding event in the window was a step they never completed. Only
   * sessions that resolve to a users row appear here — an anonymous session has
   * no openid, so there is nobody to call.
   *
   * Registered before `/api/admin/users/:id` on purpose: Express matches in
   * registration order, and `stalled` would otherwise be read as a user id.
   */
  app.get("/api/admin/users/stalled", requireAdmin, async (req, res) => {
    try {
      const parsed = stalledUsersQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid query parameters" });
      }

      const { days, page, limit, terminalStep } = parsed.data;
      const stalled = await getStalledOnboardingUsers({
        days,
        page,
        limit,
        ...(terminalStep ? { terminalStep } : {}),
      });
      res.json(stalled);
    } catch (error) {
      logger.error("Error fetching stalled onboarding users", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch stalled onboarding users" });
    }
  });

  // User Management - Get user details with profile completeness
  app.get("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Get user's events
      const events = await storage.getUserBlindBoxEvents(req.params.id);

      // Fetch interests and build deterministic DTO
      const [interests] = await db
        .select({
          totalSelections: userInterests.totalSelections,
          selections: userInterests.selections,
          topPriorities: userInterests.topPriorities,
        })
        .from(userInterests)
        .where(eq(userInterests.userId, req.params.id))
        .limit(1) as AdminUserInterestSummary[];

      const profileCompleteness = calculateAdminProfileCompleteness({ user, interests });
      const userDto = toAdminUserDto(user, { profileCompleteness, interests });

      res.json({
        ...userDto,
        events,
      });
    } catch (error) {
      logger.error("Error fetching user details", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch user details" });
    }
  });

  // User Management - Get comprehensive user detail for admin portal
  app.get("/api/admin/users/:id/detail", requireAdmin, async (req, res) => {
    try {
      const userId = req.params.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Onboarding lifecycle — mirrors /api/auth/user logic including onboardingCheckpoint override
      type OnboardingStep = 'onboarding' | 'personality-test' | 'essential-data' | 'extended-data' | 'profile-review' | 'discover';
      const profileEssentialComplete = !!(user.displayName && user.gender && user.currentCity);
      let nextStep: OnboardingStep;
      // Keep consistent with /api/auth/user: gate on hasCompletedPersonalityTest rather than
      // hasCompletedRegistration so post-WeChat-auth users advance correctly.
      if (!user.hasCompletedPersonalityTest && !user.hasCompletedRegistration) nextStep = 'onboarding';
      else if (!user.hasCompletedPersonalityTest) nextStep = 'personality-test';
      else if (!profileEssentialComplete) nextStep = 'essential-data';
      else if (!user.hasCompletedInterestsCarousel) nextStep = 'extended-data';
      else if (!user.hasSeenProfileReview) nextStep = 'profile-review';
      else nextStep = 'discover';

      const stepOrder: OnboardingStep[] = ['onboarding', 'personality-test', 'essential-data', 'extended-data', 'profile-review', 'discover'];
      const baseIndex = stepOrder.indexOf(nextStep);
      const checkpointValue = user.onboardingCheckpoint as OnboardingStep | null;
      const checkpointIndex = checkpointValue ? stepOrder.indexOf(checkpointValue) : -1;
      if (checkpointValue && checkpointIndex !== -1 && baseIndex !== -1 && checkpointIndex > baseIndex && checkpointIndex < stepOrder.indexOf('discover')) {
        const nextStepIndex = Math.min(checkpointIndex + 1, stepOrder.indexOf('discover'));
        nextStep = stepOrder[nextStepIndex];
      }

      // Fetch all independent data in parallel
      const [
        assessmentSessionResult,
        joinedEvents,
        poolRegistrations,
        userConnections,
        userMatchHistory,
        interestsResult,
        entitlement,
        commercialSnapshot,
      ] = await Promise.all([
        db
          .select()
          .from(assessmentSessions)
          .where(and(eq(assessmentSessions.userId, userId), eq(assessmentSessions.phase, 'completed')))
          .orderBy(desc(assessmentSessions.completedAt))
          .limit(1),
        storage.getUserJoinedEvents(userId),
        db
          .select()
          .from(eventPoolRegistrations)
          .where(eq(eventPoolRegistrations.userId, userId))
          .orderBy(desc(eventPoolRegistrations.registeredAt))
          .limit(20),
        db
          .select()
          .from(connections)
          .where(and(
            or(eq(connections.userAId, userId), eq(connections.userBId, userId)),
            eq(connections.status, 'mutual')
          ))
          .orderBy(desc(connections.createdAt))
          .limit(20),
        db
          .select({
            id: matchHistory.id,
            user1Id: matchHistory.user1Id,
            user2Id: matchHistory.user2Id,
            eventId: matchHistory.eventId,
            matchedAt: matchHistory.matchedAt,
            connectionQuality: matchHistory.connectionQuality,
            wouldMeetAgain: matchHistory.wouldMeetAgain,
            connectionPointTypes: matchHistory.connectionPointTypes,
            // `users.display_name` is not guaranteed: older accounts only carry
            // the WeChat nickname, and a drawer row must still name the person.
            partnerName: sql<string | null>`COALESCE(${users.displayName}, ${users.wechatNickname})`,
            partnerArchetype: users.archetype,
            eventTitle: events.title,
            eventDateTime: events.dateTime,
          })
          .from(matchHistory)
          .leftJoin(users, or(
            and(eq(matchHistory.user1Id, userId), eq(matchHistory.user2Id, users.id)),
            and(eq(matchHistory.user2Id, userId), eq(matchHistory.user1Id, users.id))
          ))
          .leftJoin(events, eq(matchHistory.eventId, events.id))
          .where(or(eq(matchHistory.user1Id, userId), eq(matchHistory.user2Id, userId)))
          .orderBy(desc(matchHistory.matchedAt))
          .limit(20),
        db
          .select()
          .from(userInterests)
          .where(eq(userInterests.userId, userId))
          .limit(1) as AdminUserInterestSummary[],
        // Same resolver as the registration gate — the drawer must never
        // re-derive entitlement from `users.event_credits`.
        resolveEntitlementMode(userId),
        getAdminUserCommercialSnapshot(userId),
      ]);

      const assessmentSession = assessmentSessionResult[0] || null;
      const interests = interestsResult[0] || null;

      // Enrich rows with the labels an operator needs to identify what they are
      // looking at. The raw rows only carry UUIDs, which are not actionable in a
      // profile drawer: an operator cannot tell one 场次 from another, or one
      // 连接对象 from another, without joining to pools/groups/users/events.
      // `poolRegistrations` / `userConnections` come out of the mixed Promise.all
      // tuple as `any` (the interests element is cast to a row array), so pin the
      // row types here before enriching.
      const registrationsTyped = poolRegistrations as Array<typeof eventPoolRegistrations.$inferSelect>;
      const connectionsTyped = userConnections as Array<typeof connections.$inferSelect>;

      const poolIds = Array.from(new Set(registrationsTyped.map((reg) => reg.poolId).filter(Boolean)));
      const groupIds = Array.from(
        new Set(registrationsTyped.map((reg) => reg.assignedGroupId).filter((id): id is string => !!id)),
      );
      const connectionEventIds = Array.from(new Set(connectionsTyped.map((conn) => conn.eventId).filter(Boolean)));
      const connectionPartnerIds = Array.from(
        new Set(
          connectionsTyped
            .map((conn) => (conn.userAId === userId ? conn.userBId : conn.userAId))
            .filter(Boolean),
        ),
      );

      const poolRows: Array<{
        id: string;
        title: string;
        eventType: string;
        dateTime: Date;
        city: string;
        district: string | null;
        status: string | null;
      }> = poolIds.length
        ? await db
            .select({
              id: eventPools.id,
              title: eventPools.title,
              eventType: eventPools.eventType,
              dateTime: eventPools.dateTime,
              city: eventPools.city,
              district: eventPools.district,
              status: eventPools.status,
            })
            .from(eventPools)
            .where(inArray(eventPools.id, poolIds))
        : [];

      const groupRows: Array<{ id: string; groupNumber: number }> = groupIds.length
        ? await db
            .select({ id: eventPoolGroups.id, groupNumber: eventPoolGroups.groupNumber })
            .from(eventPoolGroups)
            .where(inArray(eventPoolGroups.id, groupIds))
        : [];

      const connectionEventRows: Array<{ id: string; title: string; dateTime: Date }> =
        connectionEventIds.length
          ? await db
              .select({ id: events.id, title: events.title, dateTime: events.dateTime })
              .from(events)
              .where(inArray(events.id, connectionEventIds))
          : [];

      const connectionPartnerRows: Array<{
        id: string;
        displayName: string | null;
        wechatNickname: string | null;
        archetype: string | null;
      }> = connectionPartnerIds.length
        ? await db
            .select({
              id: users.id,
              displayName: users.displayName,
              wechatNickname: users.wechatNickname,
              archetype: users.archetype,
            })
            .from(users)
            .where(inArray(users.id, connectionPartnerIds))
        : [];

      const poolById = new Map(poolRows.map((pool) => [pool.id, pool]));
      const groupNumberById = new Map(groupRows.map((group) => [group.id, group.groupNumber]));
      const connectionEventById = new Map(connectionEventRows.map((event) => [event.id, event]));
      const connectionPartnerById = new Map(connectionPartnerRows.map((partner) => [partner.id, partner]));

      const enrichedPoolRegistrations = registrationsTyped.map((reg) => {
        const pool = poolById.get(reg.poolId);
        return {
          ...reg,
          poolTitle: pool?.title ?? null,
          poolEventType: pool?.eventType ?? null,
          poolDateTime: pool?.dateTime ?? null,
          poolCity: pool?.city ?? null,
          poolDistrict: pool?.district ?? null,
          poolStatus: pool?.status ?? null,
          groupNumber: reg.assignedGroupId ? groupNumberById.get(reg.assignedGroupId) ?? null : null,
        };
      });

      const enrichedConnections = connectionsTyped.map((conn) => {
        const partnerId = conn.userAId === userId ? conn.userBId : conn.userAId;
        const partner = connectionPartnerById.get(partnerId);
        const event = connectionEventById.get(conn.eventId);
        return {
          ...conn,
          partnerName: partner?.displayName ?? partner?.wechatNickname ?? null,
          partnerArchetype: partner?.archetype ?? null,
          eventTitle: event?.title ?? null,
          eventDateTime: event?.dateTime ?? null,
        };
      });

      const profileCompleteness = calculateAdminProfileCompleteness({ user, interests });

      // Deterministic allow-list DTO; sensitive columns are stripped by the mapper
      const userDto = toAdminUserDto(user, { profileCompleteness, interests });

      logAdminAudit({
        action: 'USER_DETAIL_VIEWED',
        adminId: getActingAdminId(req),
        adminRole: (req as any).adminRole,
        targetEntityType: 'user',
        targetEntityId: userId,
        context: {
          viewedFields: ['fullProfile', 'contact'],
          profileCompletenessScore: profileCompleteness.score,
        },
      });

      // Matching readiness
      const blockers: string[] = [];
      if (!user.hasCompletedPersonalityTest) blockers.push('人格测试未完成');
      if (!(user.archetype || user.primaryArchetype)) blockers.push('原型未确定');
      if (!profileEssentialComplete) blockers.push('基本资料不完整');
      if (!user.hasCompletedInterestsCarousel) blockers.push('兴趣数据未完成');
      if (user.isBanned) blockers.push('用户已被封禁');
      const matchingReadiness = { isReady: blockers.length === 0, blockers };

      res.json({
        user: userDto,
        onboarding: {
          nextStep,
          profileEssentialComplete,
          hasCompletedRegistration: user.hasCompletedRegistration,
          hasCompletedPersonalityTest: user.hasCompletedPersonalityTest,
          hasCompletedInterestsCarousel: user.hasCompletedInterestsCarousel,
          hasSeenProfileReview: user.hasSeenProfileReview,
        },
        assessmentSession: assessmentSession || null,
        joinedEvents,
        poolRegistrations: enrichedPoolRegistrations,
        connections: enrichedConnections,
        matchHistory: userMatchHistory,
        interests: interests || null,
        matchingReadiness,
        entitlement,
        commercial: commercialSnapshot,
      });
    } catch (error) {
      logger.error("Error fetching user detail", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch user detail" });
    }
  });

  // Icebreaker Session Monitor — Read-only view of active sessions
  app.get("/api/admin/icebreaker-sessions", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const sessionsResult = await db.execute(sql`
        SELECT
          s.id,
          s.current_phase as "currentPhase",
          s.phase_started_at as "phaseStartedAt",
          s.expected_attendees as "expectedAttendees",
          s.checked_in_count as "checkedInCount",
          s.host_user_id as "hostUserId",
          s.started_at as "startedAt",
          s.created_at as "createdAt",
          s.event_id as "eventId",
          e.title as "eventTitle",
          u.first_name as "hostFirstName",
          u.last_name as "hostLastName"
        FROM icebreaker_sessions s
        LEFT JOIN events e ON s.event_id = e.id
        LEFT JOIN users u ON s.host_user_id = u.id
        WHERE s.ended_at IS NULL
        ORDER BY s.created_at DESC
      `);

      const sessions = (sessionsResult.rows as any[]).map((row) => {
        const phaseStarted = row.phaseStartedAt ? new Date(row.phaseStartedAt) : null;
        const now = new Date();
        const phaseDurationMinutes = phaseStarted
          ? Math.floor((now.getTime() - phaseStarted.getTime()) / 60000)
          : null;

        return {
          id: row.id,
          eventId: row.eventId ?? null,
          currentPhase: row.currentPhase || "waiting",
          phaseStartedAt: row.phaseStartedAt,
          phaseDurationMinutes,
          expectedAttendees: Number(row.expectedAttendees) || 0,
          checkedInCount: Number(row.checkedInCount) || 0,
          hostUserId: row.hostUserId,
          hostName: row.hostFirstName || row.hostLastName
            ? `${row.hostFirstName || ""} ${row.hostLastName || ""}`.trim()
            : null,
          eventTitle: row.eventTitle || "未关联活动",
          startedAt: row.startedAt,
        };
      });

      res.json({ sessions });
    } catch (error) {
      logger.error("Error fetching icebreaker sessions", { error: String(error) });
      res.status(500).json({ message: "Failed to fetch icebreaker sessions" });
    }
  });

  // User Management - Ban user
  app.patch("/api/admin/users/:id/ban", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const { reason } = req.body;
      if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
        return res.status(400).json({ message: "封禁原因必填，至少5个字符" });
      }

      // Host resilience (W1): a banned user must not keep a live room frozen.
      // Move hosted sessions to a remaining participant or tombstone them
      // BEFORE applying the ban, so a recovery failure aborts the whole action
      // (fail closed) instead of silently leaving a banned host owning a live
      // room — matching the delete path, which also rolls back on failure.
      let bannedHostRecovery: {
        reassigned: Array<{ sessionId: string; newHostUserId: string }>;
        tombstoned: string[];
      } = { reassigned: [], tombstoned: [] };
      try {
        bannedHostRecovery = await db.transaction((tx: any) =>
          reassignOrTombstoneHostedSessions(tx, req.params.id),
        );
      } catch (recoveryErr) {
        logger.error("Failed to recover hosted icebreaker sessions on ban — aborted ban", {
          userId: req.params.id,
          error: String(recoveryErr),
        });
        return res.status(500).json({
          message: "封禁失败：主持中的破冰房间恢复失败，请稍后重试",
          code: "HOST_RECOVERY_FAILED",
        });
      }

      const updatedUser = await storage.updateUser(req.params.id, { isBanned: true });

      try {
        await revokeUserSessions(req.params.id);
      } catch (revokeErr) {
        logger.warn("Failed to revoke banned user sessions", {
          userId: req.params.id,
          error: String(revokeErr),
        });
      }
      clearUserBanCache(req.params.id);

      logAdminAudit({
        action: 'USER_BANNED',
        adminId: getActingAdminId(req),
        adminRole: (req as any).adminRole,
        targetEntityType: 'user',
        targetEntityId: req.params.id,
        before: { isBanned: user.isBanned },
        after: { isBanned: true, reason: reason.trim() },
        context: {
          reason: reason.trim(),
          hostSessionsReassigned: bannedHostRecovery.reassigned.length,
          hostSessionsTombstoned: bannedHostRecovery.tombstoned.length,
        },
      });

      // WeCom notification for ban
      void (async () => {
        try {
          const adminId = getActingAdminId(req);
          const [adminRecord] = await db.select({ displayName: users.displayName }).from(users).where(eq(users.id, adminId));
          await notifyAdminAction({
            adminName: adminRecord?.displayName || adminId,
            adminRole: (req as any).adminRole || "operator",
            actionType: "ban",
            actionTypeLabel: "用户封禁",
            targetUserDisplayName: user.displayName || "未知用户",
            targetUserId: user.id,
            reason: reason.trim(),
            changeSummary: `用户状态: ${user.isBanned ? "已封禁" : "正常"} → 封禁`,
            auditLogId: req.params.id,
          });
        } catch (notifyErr) {
          logger.warn("Failed to send ban WeCom notification", { error: String(notifyErr) });
        }
      })();

      res.json(updatedUser);
    } catch (error) {
      logger.error("Error banning user", { error: String(error) });
      res.status(500).json({ message: "Failed to ban user" });
    }
  });

  // User Management - Unban user
  app.patch("/api/admin/users/:id/unban", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const updatedUser = await storage.updateUser(req.params.id, { isBanned: false });
      clearUserBanCache(req.params.id);

      logAdminAudit({
        action: 'USER_UNBANNED',
        adminId: getActingAdminId(req),
        adminRole: (req as any).adminRole,
        targetEntityType: 'user',
        targetEntityId: req.params.id,
        before: { isBanned: user.isBanned },
        after: { isBanned: false },
      });

      res.json(updatedUser);
    } catch (error) {
      logger.error("Error unbanning user", { error: String(error) });
      res.status(500).json({ message: "Failed to unban user" });
    }
  });

  // User Management - Delete all user data
  app.delete("/api/admin/users/:id/data", requireAdmin, requireOperatorOrAbove, async (req, res) => {
    try {
      const userId = req.params.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Admin accounts own audit and operational records. Deleting those rows
      // through the generic cascade would destroy the audit trail, so account
      // administration must continue to use its dedicated super-admin flow.
      if (user.isAdmin) {
        return res.status(400).json({ message: "Admin accounts cannot be deleted from user management" });
      }

      let hostSessionRecovery: {
        reassigned: Array<{ sessionId: string; newHostUserId: string }>;
        tombstoned: string[];
      } = { reassigned: [], tombstoned: [] };
      let paymentsDetached = 0;

      await db.transaction(async (tx: any) => {
        await revokeUserSessions(userId, tx);

        // Host resilience (W1): a departing user's live sessions must never be
        // hard-deleted. Reassign the host role to a remaining participant, or
        // tombstone the row (end it in place) when the host was alone. This
        // runs BEFORE the participant rows are removed so a replacement can be
        // discovered.
        hostSessionRecovery = await reassignOrTombstoneHostedSessions(tx, userId);

        // Account-deletion retention (Option B, 2026-10-09): fail closed while
        // a refund is in flight — detaching mid-refund would split the money
        // fact from its user link. Ops retries once the attempt resolves.
        const pendingRefundResult = (await tx.execute(sql`
          SELECT 1 AS pending
          FROM refund_attempts ra
          JOIN payments p ON p.id = ra.payment_id
          WHERE p.user_id = ${userId} AND ra.status = 'pending'
          LIMIT 1
        `)) as { rows?: unknown[] };
        if ((pendingRefundResult.rows ?? []).length > 0) {
          const blocked = new Error(
            "Pending refund in progress; account data cannot be deleted yet",
          ) as Error & { code: string };
          blocked.code = PENDING_REFUND_DELETE_CODE;
          throw blocked;
        }

        // Retained financial rows: de-identify (detach + scrub the
        // user-preference payload; `related_id` keeps the pool id for the
        // auto-refund pipeline, which needs only id/wechatOrderId).
        const detachResult = (await tx.execute(sql`
          UPDATE payments
             SET user_id = NULL, event_registration_payload = NULL
           WHERE user_id = ${userId}
        `)) as { rowCount?: number | null };
        paymentsDetached = detachResult.rowCount ?? 0;

        // These identifiers intentionally have no FK in the current schema, so
        // pg_constraint discovery cannot see them. Keep this list limited to
        // non-FK privacy records; FK-backed tables belong to the cascade below.
        await tx.execute(sql`DELETE FROM social_icebreaker_participants WHERE user_id = ${userId}`);
        await tx.execute(sql`DELETE FROM social_icebreaker_lie_truths WHERE user_id = ${userId}`);
        await tx.execute(sql`DELETE FROM industry_ai_logs WHERE user_id = ${userId}`);

        // Discover the live FK graph from PostgreSQL and delete transitive
        // dependents deepest-first. This keeps the endpoint aligned as new
        // user-owned tables are added and leaves ON DELETE CASCADE relations to
        // the database itself. `payments` (and therefore `refund_attempts`) is
        // retained via the retention config.
        await cascadeDeleteByIds(tx, "users", "id", [userId], {
          retain: RETAINED_USER_TABLES,
        });
      });

      logAdminAudit({
        action: 'USER_DATA_DELETED',
        adminId: getActingAdminId(req),
        adminRole: (req as any).adminRole,
        targetEntityType: 'user',
        targetEntityId: userId,
        before: { displayName: user.displayName, phoneNumber: user.phoneNumber },
        after: null as any,
        context: {
          action: 'delete_all_user_data' as string,
          hostSessionsReassigned: hostSessionRecovery.reassigned.length,
          hostSessionsTombstoned: hostSessionRecovery.tombstoned.length,
          retainedTables: RETAINED_USER_TABLES,
          paymentsDetached,
        },
      });

      res.json({ message: "User data deleted successfully" });
    } catch (error) {
      if ((error as { code?: string })?.code === PENDING_REFUND_DELETE_CODE) {
        return res.status(409).json({
          message: "该用户存在处理中的退款，请等待退款完成后再删除账号数据",
          code: PENDING_REFUND_DELETE_CODE,
        });
      }
      logger.error("Error deleting user data", { error: String(error) });
      res.status(500).json({ message: "Failed to delete user data. See server logs for details." });
    }
  });

  // Host-resilience admin controls (Sprint W1). Registered here so the
  // existing admin-user entry point owns the whole admin session surface
  // without touching the central route composition root.
  registerAdminSocialIcebreakerRoutes(app);
}
