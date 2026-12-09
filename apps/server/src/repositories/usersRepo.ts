import {
  type User,
  type UpsertUser,
  type UpdateProfile,
  type UpdateFullProfile,
  type UpdatePersonality,
  type RegisterUser,
  type InterestsTopics,
  users,
  testResponses,
  roleResults,
  userInterests,
  userSocialTagGenerations,
  userSemanticProfiles,
  assessmentSessions,
  assessmentAnswers,
} from "@shared/schema";
import { db } from "../db";
import { and, eq, ilike, inArray, like, or, sql } from "drizzle-orm";
import { INDUSTRY_SOURCE } from "@shared/industrySource";
import { computeOnboardingNextStep } from "../lib/computeOnboardingNextStep";

/**
 * 行业/职业字段的“用户归属”守卫名单 (2026-12-01 Q7「纠错即终态」)。
 *
 * 语义：`industry_source = 'user'` 表示这组判断是用户自己确认过的
 * （阶梯「换一个」或事后纠正），自动分类不得覆盖。
 *
 * 为什么按 `industry_source` 而不是按字段来源逐列判断：一组成套的
 * category/segment/niche/label 必须整体保留，混写会造出
 * “用户选的类别 + AI 猜的细分”这种自相矛盾的组合寄存器。
 */
const INDUSTRY_GUARDED_KEYS = [
  "industryCategory",
  "industryCategoryLabel",
  "industrySegmentNew",
  "industrySegmentLabel",
  "industryNiche",
  "industryNicheLabel",
  "industryRawInput",
  "industrySource",
  "industryConfidence",
  "industryClassifiedAt",
  "industryLastVerifiedAt",
] as const satisfies readonly (keyof typeof users)[];

/**
 * 构造 `updateFullProfile` 的 set 载荷。
 *
 * 入参 `industrySource === 'user'` 表示这次写入本身就是用户动作（重新选择/纠正），
 * 直接放行；否则在 SQL 里逐列做 CAS —— 行上已经是 `'user'` 就保留原值，
 * 不进应用层、不额外查一次、也不存在读改写竞态。
 */
export function buildFullProfileUpdate(
  profile: UpdateFullProfile,
): Record<string, unknown> {
  const values: Record<string, unknown> = { ...profile, updatedAt: new Date() };
  if (profile.industrySource === INDUSTRY_SOURCE.user) return values;

  for (const key of INDUSTRY_GUARDED_KEYS) {
    const nextValue = (profile as Record<string, unknown>)[key];
    if (nextValue === undefined) continue;
    values[key] = sql`case when ${users.industrySource} = ${INDUSTRY_SOURCE.user} then ${users[key]} else ${nextValue} end`;
  }
  return values;
}

export interface AdminUserFilters {
  search?: string;
  banned?: boolean;
  city?: string;
  archetype?: string;
  /** Only accounts created at/after this instant — the 新增注册用户 drill-down. */
  createdAfter?: Date;
  /**
   * Drop matching-test fixtures. The 新增注册用户 KPI excludes `is_test_bot`,
   * so its drill-down must apply the same filter or the list total disagrees
   * with the number that linked to it.
   */
  excludeTestBots?: boolean;
  /** Drop staff accounts — `countNewUsers` treats them as non-demand too. */
  excludeAdmins?: boolean;
}

export interface UsersRepository {
  getUser(id: string): Promise<User | undefined>;
  getUserById(id: string): Promise<User | undefined>;
  getAllUsers(filters?: AdminUserFilters): Promise<User[]>;
  getUserByPhone(phoneNumber: string): Promise<User[]>;
  createUserWithPhone(data: { phoneNumber: string; email: string; firstName: string; lastName: string }): Promise<User>;
  getUserByWechatOpenId(openId: string): Promise<User | undefined>;
  createUserWithWechat(data: { wechatOpenId: string; wechatSessionKey?: string; wechatNickname?: string; wechatAvatarUrl?: string }): Promise<User>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateProfile(id: string, profile: UpdateProfile): Promise<User>;
  updateFullProfile(id: string, profile: UpdateFullProfile): Promise<User>;
  updatePersonality(id: string, personality: UpdatePersonality): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User>;
  markProfileSetupComplete(id: string): Promise<void>;
  markVoiceQuizComplete(id: string): Promise<void>;
  registerUser(id: string, data: RegisterUser): Promise<User>;
  markRegistrationComplete(id: string): Promise<void>;
  markPersonalityTestComplete(id: string): Promise<void>;
  /** Records a successful authentication. Deliberately does not touch updatedAt. */
  recordUserLastLogin(id: string): Promise<void>;
  updateUserProfile(id: string, profileData: Partial<User>): Promise<User>;
  updateInterestsTopics(id: string, data: InterestsTopics): Promise<User>;
  restartOnboarding(id: string): Promise<{ user: User; action: 'restarted' | 'idempotent' | 'already_complete' }>;
}

export const usersRepo: UsersRepository = {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async getUserById(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async getAllUsers(filters?: AdminUserFilters): Promise<User[]> {
    // Use Drizzle's query builder so column names are mapped from snake_case
    // DB columns to camelCase TypeScript keys. Raw `db.execute(sql`SELECT *`)`
    // returns snake_case keys, which breaks callers that expect camelCase.
    if (!filters) {
      return db.select().from(users);
    }

    const conditions = [];
    if (filters.search) {
      const escaped = filters.search.replace(/[\\%_]/g, (m) => `\\${m}`);
      const pattern = `%${escaped}%`;
      conditions.push(
        or(
          ilike(users.firstName, pattern),
          ilike(users.lastName, pattern),
          ilike(users.displayName, pattern),
          ilike(users.wechatNickname, pattern),
          ilike(users.email, pattern),
          like(users.phoneNumber, pattern),
        ),
      );
    }
    if (filters.banned) {
      conditions.push(eq(users.isBanned, true));
    }
    if (filters.city) {
      conditions.push(eq(users.currentCity, filters.city));
    }
    if (filters.archetype) {
      conditions.push(eq(users.archetype, filters.archetype));
    }
    if (filters.createdAfter) {
      conditions.push(sql`${users.createdAt} >= ${filters.createdAfter.toISOString()}`);
    }
    // `IS NOT TRUE`, not `= false`: both columns are nullable and a NULL must
    // read as "not a test row" / "not staff" here, exactly as it does in
    // `adminMetrics` (where the same predicate guards the KPI).
    if (filters.excludeTestBots) {
      conditions.push(sql`${users.isTestBot} IS NOT TRUE`);
    }
    if (filters.excludeAdmins) {
      conditions.push(sql`${users.isAdmin} IS NOT TRUE`);
    }

    if (conditions.length === 0) {
      return db.select().from(users);
    }
    return db.select().from(users).where(and(...conditions));
  },

  async getUserByPhone(phoneNumber: string): Promise<User[]> {
    const results = await db.select().from(users).where(eq(users.phoneNumber, phoneNumber));
    if (results.length > 0 || phoneNumber.startsWith('+')) return results;
    if (/^1\d{10}$/.test(phoneNumber)) {
      const withPrefix = await db.select().from(users).where(eq(users.phoneNumber, `+86${phoneNumber}`));
      if (withPrefix.length > 0) return withPrefix;
    }
    return results;
  },

  async createUserWithPhone(data: { phoneNumber: string; email: string; firstName: string; lastName: string }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        phoneNumber: data.phoneNumber,
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        hasCompletedRegistration: false,
        hasCompletedInterestsTopics: false,
        hasCompletedPersonalityTest: false,
        hasCompletedProfileSetup: false,
        hasCompletedVoiceQuiz: false,
      })
      .returning();
    return user;
  },

  async getUserByWechatOpenId(openId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.wechatOpenId, openId));
    return user;
  },

  async createUserWithWechat(data: { wechatOpenId: string; wechatSessionKey?: string; wechatNickname?: string; wechatAvatarUrl?: string }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        wechatOpenId: data.wechatOpenId,
        wechatSessionKey: data.wechatSessionKey,
        wechatNickname: data.wechatNickname,
        wechatAvatarUrl: data.wechatAvatarUrl,
        hasCompletedRegistration: false,
        hasCompletedInterestsTopics: false,
        hasCompletedPersonalityTest: false,
        hasCompletedProfileSetup: false,
        hasCompletedVoiceQuiz: false,
      })
      .returning();
    return user;
  },

  async upsertUser(userData: UpsertUser): Promise<User> {
    const existingById = userData.id ? await db.select().from(users).where(eq(users.id, userData.id)) : [];
    const existingByEmail = userData.email
      ? await db.select().from(users).where(eq(users.email, userData.email))
      : [];

    if (existingById.length > 0) {
      const [user] = await db
        .update(users)
        .set({
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userData.id!))
        .returning();
      return user;
    }

    if (existingByEmail.length > 0) {
      const [user] = await db
        .update(users)
        .set({
          id: userData.id,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.email, userData.email!))
        .returning();
      return user;
    }

    const [user] = await db.insert(users).values(userData).returning();
    return user;
  },

  async updateProfile(id: string, profile: UpdateProfile): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...profile, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  },

  async updateFullProfile(id: string, profile: UpdateFullProfile): Promise<User> {
    const [user] = await db
      .update(users)
      .set(buildFullProfileUpdate(profile))
      .where(eq(users.id, id))
      .returning();
    return user;
  },

  async updatePersonality(id: string, personality: UpdatePersonality): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...personality, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  },

  async updateUser(id: string, updates: Partial<User>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  },

  async markProfileSetupComplete(id: string): Promise<void> {
    await db
      .update(users)
      .set({ hasCompletedProfileSetup: true, updatedAt: new Date() })
      .where(eq(users.id, id));
  },

  async markVoiceQuizComplete(id: string): Promise<void> {
    await db
      .update(users)
      .set({ hasCompletedVoiceQuiz: true, updatedAt: new Date() })
      .where(eq(users.id, id));
  },

  async registerUser(id: string, data: RegisterUser): Promise<User> {
    console.log("[Storage] Updating user registration:", { id, data });

    const [user] = await db
      .update(users)
      .set({
        displayName: data.displayName,
        birthdate: data.birthdate,
        ageVisibility: data.ageVisibility,
        gender: data.gender,
        pronouns: data.pronouns,
        relationshipStatus: data.relationshipStatus,
        educationLevel: data.educationLevel,
        educationVisibility: data.educationVisibility,
        industry: data.industry,
        roleTitleShort: data.roleTitleShort,
        seniority: data.seniority,
        workVisibility: data.workVisibility,
        hometownRegionCity: data.hometownRegionCity,
        hometownAffinityOptin: data.hometownAffinityOptin,
        accessibilityNeeds: data.accessibilityNeeds,
        safetyNoteHost: data.safetyNoteHost,
        wechatId: data.wechatId,
        hasCompletedRegistration: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();

    console.log("[Storage] User updated result:", { id: user.id, displayName: user.displayName, gender: user.gender, birthdate: user.birthdate });
    return user;
  },

  async markRegistrationComplete(id: string): Promise<void> {
    await db
      .update(users)
      .set({ hasCompletedRegistration: true, updatedAt: new Date() })
      .where(eq(users.id, id));
  },

  async markPersonalityTestComplete(id: string): Promise<void> {
    await db
      .update(users)
      .set({
        hasCompletedPersonalityTest: true,
        hasCompletedProfileSetup: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id));
  },

  async recordUserLastLogin(id: string): Promise<void> {
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, id));
  },

  async updateUserProfile(id: string, profileData: Partial<User>): Promise<User> {
    const { id: _ignoredId, createdAt: _createdAt, updatedAt: _updatedAt, ...updateData } = profileData as any;

    const [user] = await db
      .update(users)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    return user;
  },

  async updateInterestsTopics(id: string, data: InterestsTopics): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        interestsTop: data.interestsTop,
        primaryInterests: data.primaryInterests,
        topicAvoidances: data.topicAvoidances,
        interestFavorite: data.primaryInterests?.[0] || data.interestFavorite,
        topicsHappy: data.topicsHappy,
        topicsAvoid: data.topicsAvoid,
        hasCompletedInterestsTopics: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    return user;
  },

  async restartOnboarding(id: string): Promise<{ user: User; action: 'restarted' | 'idempotent' | 'already_complete' }> {
    return db.transaction(async (tx: typeof db) => {
      const [user] = await tx.select().from(users).where(eq(users.id, id));
      if (!user) {
        throw new Error('USER_NOT_FOUND');
      }

      // Idempotency: already in fresh state
      if (user.hasCompletedPersonalityTest === false && user.onboardingCheckpoint === null) {
        return { user, action: 'idempotent' };
      }

      const nextStep = computeOnboardingNextStep(user);

      if (nextStep === 'discover') {
        return { user, action: 'already_complete' };
      }

      const currentCount = user.onboardingRestartCount ?? 0;
      const newCount = Math.min(currentCount + 1, 5);

      const updateData: Partial<User> = {
        displayName: null,
        gender: null,
        currentCity: null,
        birthdate: null,
        relationshipStatus: null,
        educationLevel: null,
        occupationId: null,
        lifeStage: null,
        workMode: null,
        hometownRegionCity: null,
        intent: null,
        bio: null,
        preferredLanguages: null,
        dietaryRestrictions: null,
        tableVibePreference: null,
        hasCompletedProfileSetup: false,
        hasCompletedInterestsTopics: false,
        hasCompletedPersonalityTest: false,
        hasCompletedInterestsCarousel: false,
        hasSeenProfileReview: false,
        onboardingCheckpoint: null,
        onboardingCheckpointTimestamp: null,
        primaryArchetype: null,
        secondaryArchetype: null,
        archetype: null,
        vibeVector: null,
        roleSubtype: null,
        personalityTraits: null,
        interestsDeep: null,
        interestsTelemetry: null,
        socialTag: null,
        wechatContactId: null,
        industryCategory: null,
        industryCategoryLabel: null,
        industrySegmentNew: null,
        industrySegmentLabel: null,
        industryNiche: null,
        industryNicheLabel: null,
        industryRawInput: null,
        industryNormalized: null,
        industrySource: null,
        industryConfidence: null,
        industryClassifiedAt: null,
        industryLastVerifiedAt: null,
        conversationMode: null,
        primaryLinguisticStyle: null,
        conversationEnergy: null,
        negationReliability: null,
        inferredTraits: null,
        inferenceConfidence: null,
        insightLedger: null,
        structuredOccupation: null,
        industrySegment: null,
        profileImageUrl: null,
        hasCompletedRegistration: true,
        onboardingRestartCount: newCount,
        updatedAt: new Date(),
      };

      const [updatedUser] = await tx
        .update(users)
        .set(updateData)
        .where(eq(users.id, id))
        .returning();

      await tx.delete(testResponses).where(eq(testResponses.userId, id));
      await tx.delete(roleResults).where(eq(roleResults.userId, id));
      await tx.delete(userInterests).where(eq(userInterests.userId, id));
      await tx.delete(userSocialTagGenerations).where(eq(userSocialTagGenerations.userId, id));
      await tx.delete(userSemanticProfiles).where(eq(userSemanticProfiles.userId, id));

      // Clear V4 assessment data so the user gets a completely fresh test
      const sessionsToClear = await tx
        .select({ id: assessmentSessions.id })
        .from(assessmentSessions)
        .where(eq(assessmentSessions.userId, id));
      if (sessionsToClear.length > 0) {
        const sessionIds = sessionsToClear.map((s: { id: string }) => s.id);
        await tx.delete(assessmentAnswers).where(inArray(assessmentAnswers.sessionId, sessionIds));
        await tx.delete(assessmentSessions).where(inArray(assessmentSessions.id, sessionIds));
      }

      return { user: updatedUser, action: 'restarted' };
    });
  },
};
