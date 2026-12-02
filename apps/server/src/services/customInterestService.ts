/**
 * Custom-interest write authority (Wave C, 2026-12-02).
 *
 * The client proposes a label + category; this service owns identity,
 * validation, content safety, review status lookup, and the persisted
 * structured payload. `user_interests.selections` keeps the denormalised
 * display fields, so reads never need to join `custom_interest_topics`.
 */
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { eq, inArray, sql } from "drizzle-orm";
import * as schema from "@shared/schema";
import {
  customInterestTopics,
  userInterests,
  users,
} from "@shared/schema";
import type { ErrorCode } from "@shared/copy/errorBaselines";
import {
  buildCustomInterestSlug,
  buildCustomInterestTopicId,
  findInterestByLabel,
  getInterestById,
  isCustomInterestTopicId,
  isMacroCategory,
  isValidCustomInterestLabel,
  normalizeInterestLabel,
  parseCustomInterestTopicId,
  type InterestLevel,
  type MacroCategory,
} from "@shared/interests";
import {
  buildStructuredInterestsPayload,
  type InterestSelectionDraft,
  type StructuredInterestsPayload,
} from "@shared/api/profile";
import { db } from "../db";
import { logger } from "../lib/logger";
import {
  validateContentSafeAsync,
  type ContentSafetyResult,
} from "../lib/contentSafety";
import { recordViolation } from "../abuseDetection";

type DbTransaction = NodePgDatabase<typeof schema>;

export class CustomInterestWriteError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "CustomInterestWriteError";
  }
}

export class CustomInterestContentError extends Error {
  constructor(
    public readonly violation: NonNullable<ContentSafetyResult["violation"]>,
  ) {
    super(violation.message);
    this.name = "CustomInterestContentError";
  }
}

interface IncomingSelection {
  topicId: string;
  label?: string;
  categoryId?: string;
  level?: number;
}

export type ResolvedSelection =
  | {
      kind: "taxonomy";
      topicId: string;
      level: InterestLevel;
    }
  | {
      kind: "custom";
      topicId: string;
      slug: string;
      label: string;
      category: MacroCategory;
      level: InterestLevel;
    };

export interface SaveUserInterestsResult {
  payload: StructuredInterestsPayload;
  interestId: string;
}

function normalizeLevel(level: unknown): InterestLevel {
  return level === 2 || level === 3 ? level : 1;
}

function isMissingCustomTable(error: unknown): boolean {
  const value = error as { code?: string; message?: string } | null;
  const message = value?.message ?? "";
  return (
    value?.code === "42P01" ||
    (/custom_interest_topics/i.test(message) &&
      (/does not exist/i.test(message) || /undefined table/i.test(message)))
  );
}

function parseStoredSelections(value: unknown): Array<{ topicId?: unknown }> {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is { topicId?: unknown } =>
      typeof item === "object" && item !== null,
  );
}

export function resolveInterestSelectionsForValidation(
  selections: IncomingSelection[],
): ResolvedSelection[] {
  return resolveSelections(selections);
}

function resolveSelections(selections: IncomingSelection[]): ResolvedSelection[] {
  const resolved = new Map<string, ResolvedSelection>();

  for (const selection of selections) {
    const rawTopicId = typeof selection.topicId === "string" ? selection.topicId.trim() : "";
    if (!rawTopicId) {
      throw new CustomInterestWriteError(
        "INVALID_INTERESTS_PAYLOAD",
        "兴趣数据没带全，再试一次",
      );
    }

    const level = normalizeLevel(selection.level);
    let next: ResolvedSelection;

    if (isCustomInterestTopicId(rawTopicId)) {
      const parsed = parseCustomInterestTopicId(rawTopicId);
      if (!parsed) {
        throw new CustomInterestWriteError(
          "CUSTOM_INTEREST_TOPIC_INVALID",
          "这个自定义兴趣无法识别",
        );
      }

      const proposedLabel = normalizeInterestLabel(selection.label ?? parsed.label);
      const taxonomyMatch = findInterestByLabel(proposedLabel);
      if (taxonomyMatch && taxonomyMatch.active) {
        // Taxonomy always wins. A typed 「火锅」 becomes the existing 火锅
        // option instead of creating a second identity for the same thing.
        next = { kind: "taxonomy", topicId: taxonomyMatch.id, level };
      } else {
        if (!isValidCustomInterestLabel(proposedLabel)) {
          throw new CustomInterestWriteError(
            "CUSTOM_INTEREST_LABEL_INVALID",
            "自定义兴趣要 1–8 个字",
          );
        }
        if (!isMacroCategory(selection.categoryId)) {
          throw new CustomInterestWriteError(
            "CUSTOM_INTEREST_CATEGORY_INVALID",
            "这个兴趣的分类不对",
          );
        }

        const slug = buildCustomInterestSlug(proposedLabel);
        if (!slug || buildCustomInterestTopicId(proposedLabel) !== rawTopicId) {
          throw new CustomInterestWriteError(
            "CUSTOM_INTEREST_TOPIC_INVALID",
            "这个自定义兴趣无法识别",
          );
        }

        next = {
          kind: "custom",
          topicId: rawTopicId,
          slug,
          label: normalizeInterestLabel(proposedLabel),
          category: selection.categoryId,
          level,
        };
      }
    } else {
      const definition = getInterestById(rawTopicId);
      if (!definition || !definition.active) {
        throw new CustomInterestWriteError(
          "CUSTOM_INTEREST_NOT_TAXONOMY",
          "这个兴趣不在可选范围内",
        );
      }
      next = { kind: "taxonomy", topicId: rawTopicId, level };
    }

    const previous = resolved.get(next.topicId);
    if (!previous || next.level > previous.level) {
      resolved.set(next.topicId, next);
    }
  }

  return Array.from(resolved.values());
}

export function assertCustomCategoryLimit(resolved: ResolvedSelection[]): void {
  const counts = new Map<MacroCategory, number>();
  for (const selection of resolved) {
    if (selection.kind !== "custom") continue;
    const count = (counts.get(selection.category) ?? 0) + 1;
    counts.set(selection.category, count);
    if (count > 3) {
      throw new CustomInterestWriteError(
        "CUSTOM_INTEREST_LIMIT_EXCEEDED",
        "每个分类最多加 3 个自定义兴趣",
      );
    }
  }
}

async function resolveCustomRows(
  tx: DbTransaction,
  customSelections: Array<Extract<ResolvedSelection, { kind: "custom" }>>,
) {
  const rows = new Map<string, typeof customInterestTopics.$inferSelect>();
  if (customSelections.length === 0) return rows;

  const slugs = customSelections.map((selection) => selection.slug);
  const existing = await tx
    .select()
    .from(customInterestTopics)
    .where(inArray(customInterestTopics.slug, slugs));
  for (const row of existing) rows.set(row.slug, row);

  // SCALE-02: one batched insert + one batched re-read for every new slug,
  // instead of a select/insert pair per custom interest.
  const missing = customSelections.filter((selection) => !rows.has(selection.slug));
  if (missing.length > 0) {
    await tx
      .insert(customInterestTopics)
      .values(
        missing.map((selection) => ({
          slug: selection.slug,
          label: selection.label,
          category: selection.category,
          status: "pending",
        })),
      )
      .onConflictDoNothing({ target: customInterestTopics.slug });

    const created = await tx
      .select()
      .from(customInterestTopics)
      .where(inArray(customInterestTopics.slug, missing.map((selection) => selection.slug)));
    for (const row of created) rows.set(row.slug, row);
  }

  for (const selection of customSelections) {
    if (!rows.has(selection.slug)) {
      throw new CustomInterestWriteError(
        "CUSTOM_INTEREST_UNAVAILABLE",
        "自定义兴趣暂时不可用，稍后再试",
        503,
      );
    }
  }

  return rows;
}

function buildPersistedPayload(
  resolved: ResolvedSelection[],
  rows: Map<string, typeof customInterestTopics.$inferSelect>,
): StructuredInterestsPayload {
  const drafts: InterestSelectionDraft[] = resolved.map((selection) => {
    if (selection.kind === "taxonomy") {
      return { topicId: selection.topicId, level: selection.level };
    }

    const row = rows.get(selection.slug);
    if (!row) {
      throw new CustomInterestWriteError(
        "CUSTOM_INTEREST_UNAVAILABLE",
        "自定义兴趣暂时不可用，稍后再试",
        503,
      );
    }

    return {
      topicId: selection.topicId,
      level: selection.level,
      customLabel: row.label,
      customCategoryId: row.category as MacroCategory,
    };
  });

  return buildStructuredInterestsPayload(drafts);
}

async function hydrateMissingCustomFields(
  selections: IncomingSelection[],
): Promise<IncomingSelection[]> {
  const needsLookup = selections.filter((selection) => {
    if (!isCustomInterestTopicId(selection.topicId)) return false;
    return !selection.label || !isMacroCategory(selection.categoryId);
  });
  if (needsLookup.length === 0) return selections;

  const slugs = needsLookup
    .map((selection) => parseCustomInterestTopicId(selection.topicId)?.slug)
    .filter((slug): slug is string => Boolean(slug));
  if (slugs.length === 0) return selections;

  const rows: Array<typeof customInterestTopics.$inferSelect> = await db
    .select()
    .from(customInterestTopics)
    .where(inArray(customInterestTopics.slug, Array.from(new Set(slugs))));
  const bySlug = new Map(rows.map((row) => [row.slug, row]));

  return selections.map((selection) => {
    if (!isCustomInterestTopicId(selection.topicId)) return selection;
    const parsed = parseCustomInterestTopicId(selection.topicId);
    if (!parsed) return selection;
    const row = bySlug.get(parsed.slug);
    if (!row) return selection;
    return {
      ...selection,
      label: selection.label ?? row.label,
      categoryId: isMacroCategory(selection.categoryId)
        ? selection.categoryId
        : row.category,
    };
  });
}

export async function saveUserInterests(
  userId: string,
  selections: IncomingSelection[],
): Promise<SaveUserInterestsResult> {
  try {
    const hydratedSelections = await hydrateMissingCustomFields(selections);
    const resolved = resolveSelections(hydratedSelections);
    if (resolved.length < 3) {
      throw new CustomInterestWriteError(
        "MINIMUM_INTERESTS_REQUIRED",
        "至少选 3 个兴趣",
      );
    }
    assertCustomCategoryLimit(resolved);

    const customSelections = resolved.filter(
      (selection): selection is Extract<ResolvedSelection, { kind: "custom" }> =>
        selection.kind === "custom",
    );

    // Check only labels that do not already have a row. Re-saving an existing
    // custom interest must not re-run a moderation call on unchanged text.
    if (customSelections.length > 0) {
      const existing = await db
        .select({ slug: customInterestTopics.slug })
        .from(customInterestTopics)
        .where(
          inArray(
            customInterestTopics.slug,
            customSelections.map((selection) => selection.slug),
          ),
        );
      const existingSlugs = new Set(existing.map((row: { slug: string }) => row.slug));

      for (const selection of customSelections) {
        if (existingSlugs.has(selection.slug)) continue;
        const safety = await validateContentSafeAsync(selection.label, "customInterest", {
          userId,
        });
        if (!safety.safe) {
          const violation = safety.violation;
          if (violation) {
            await recordViolation(userId, violation.type, violation.severity);
            throw new CustomInterestContentError(violation);
          }
          throw new CustomInterestWriteError(
            "CUSTOM_INTEREST_LABEL_INVALID",
            "这个自定义兴趣不能使用",
          );
        }
      }
    }

    return await db.transaction(async (tx: DbTransaction) => {
      const [existingInterests] = await tx
        .select()
        .from(userInterests)
        .where(eq(userInterests.userId, userId))
        .limit(1)
        .for("update");

      const previousCustomIds = new Set<string>();
      for (const stored of parseStoredSelections(existingInterests?.selections)) {
        if (typeof stored.topicId === "string" && isCustomInterestTopicId(stored.topicId)) {
          previousCustomIds.add(stored.topicId);
        }
      }

      const rows = await resolveCustomRows(tx, customSelections);
      const payload = buildPersistedPayload(resolved, rows);

      const nextCustomIds = new Set(
        resolved
          .filter((selection) => selection.kind === "custom")
          .map((selection) => selection.topicId),
      );

      for (const topicId of nextCustomIds) {
        if (previousCustomIds.has(topicId)) continue;
        const parsed = parseCustomInterestTopicId(topicId);
        if (!parsed) continue;
        await tx
          .update(customInterestTopics)
          .set({
            useCount: sql`${customInterestTopics.useCount} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(customInterestTopics.slug, parsed.slug));
      }

      for (const topicId of previousCustomIds) {
        if (nextCustomIds.has(topicId)) continue;
        const parsed = parseCustomInterestTopicId(topicId);
        if (!parsed) continue;
        await tx
          .update(customInterestTopics)
          .set({
            useCount: sql`GREATEST(${customInterestTopics.useCount} - 1, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(customInterestTopics.slug, parsed.slug));
      }

      let interestId = existingInterests?.id;
      if (existingInterests) {
        await tx
          .update(userInterests)
          .set({
            totalHeat: payload.totalHeat,
            totalSelections: payload.totalSelections,
            categoryHeat: payload.categoryHeat,
            selections: payload.selections,
            topPriorities: payload.topPriorities ?? [],
            updatedAt: new Date(),
          })
          .where(eq(userInterests.userId, userId));
      } else {
        const [inserted] = await tx
          .insert(userInterests)
          .values({
            userId,
            totalHeat: payload.totalHeat,
            totalSelections: payload.totalSelections,
            categoryHeat: payload.categoryHeat,
            selections: payload.selections,
            topPriorities: payload.topPriorities ?? [],
          })
          .returning({ id: userInterests.id });
        interestId = inserted?.id;
      }

      await tx
        .update(users)
        .set({ hasCompletedInterestsCarousel: true })
        .where(eq(users.id, userId));

      if (!interestId) {
        throw new CustomInterestWriteError(
          "CUSTOM_INTERESTS_SAVE_FAILED",
          "兴趣没保存成功，再试一次",
          500,
        );
      }

      return { payload, interestId };
    });
  } catch (error) {
    if (
      error instanceof CustomInterestWriteError ||
      error instanceof CustomInterestContentError
    ) {
      throw error;
    }
    if (isMissingCustomTable(error)) {
      logger.error("[customInterests] custom_interest_topics is missing", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw new CustomInterestWriteError(
        "CUSTOM_INTEREST_UNAVAILABLE",
        "自定义兴趣暂时不可用，稍后再试",
        503,
      );
    }
    throw error;
  }
}

/** Used by the admin user card and matching path to resolve display labels. */
export async function getCustomInterestTopicsByIds(ids: string[]) {
  const numericSafeIds = Array.from(new Set(ids.filter((id) => typeof id === "string" && id.length > 0)));
  if (numericSafeIds.length === 0) return [];
  return db
    .select()
    .from(customInterestTopics)
    .where(inArray(customInterestTopics.id, numericSafeIds));
}

/** Kept for the matching shadow pass to prove no non-taxonomy rows leak. */
export async function getCustomInterestTopicBySlugs(slugs: string[]) {
  const unique = Array.from(new Set(slugs.filter(Boolean)));
  if (unique.length === 0) return [];
  return db
    .select()
    .from(customInterestTopics)
    .where(inArray(customInterestTopics.slug, unique));
}

export interface CustomInterestReviewState {
  /** Max `updated_at` across custom topics referenced by this user. */
  version: string | null;
  /** Only approved topics may enter the semantic profile. */
  approvedTopicIds: Set<string>;
  topicIds: Set<string>;
}

/**
 * Read the user's custom-topic review state for semantic-profile versioning.
 * Fails open: a missing table during deploy-before-migration must not break
 * profile recomputation or taxonomy interests.
 */
export async function getCustomInterestReviewState(
  userId: string,
): Promise<CustomInterestReviewState> {
  const empty: CustomInterestReviewState = {
    version: null,
    approvedTopicIds: new Set(),
    topicIds: new Set(),
  };
  try {
    const [row] = await db
      .select({ selections: userInterests.selections })
      .from(userInterests)
      .where(eq(userInterests.userId, userId))
      .limit(1);
    const customIds = parseStoredSelections(row?.selections)
      .map((item) => item.topicId)
      .filter((topicId): topicId is string => typeof topicId === "string" && isCustomInterestTopicId(topicId));
    if (customIds.length === 0) return empty;

    const slugs = customIds
      .map((topicId) => parseCustomInterestTopicId(topicId)?.slug)
      .filter((slug): slug is string => Boolean(slug));
    if (slugs.length === 0) return empty;

    const topics: Array<typeof customInterestTopics.$inferSelect> = await db
      .select()
      .from(customInterestTopics)
      .where(inArray(customInterestTopics.slug, Array.from(new Set(slugs))));
    const bySlug = new Map(topics.map((topic) => [topic.slug, topic]));
    let version: string | null = null;
    const approvedTopicIds = new Set<string>();
    const topicIds = new Set<string>();
    for (const topicId of customIds) {
      const parsed = parseCustomInterestTopicId(topicId);
      if (!parsed) continue;
      const topic = bySlug.get(parsed.slug);
      if (!topic) continue;
      topicIds.add(topicId);
      if (topic.status === "approved") approvedTopicIds.add(topicId);
      const updatedAt = topic.updatedAt instanceof Date
        ? topic.updatedAt.toISOString()
        : topic.updatedAt;
      if (updatedAt && (!version || updatedAt > version)) version = updatedAt;
    }
    return { version, approvedTopicIds, topicIds };
  } catch (error) {
    if (isMissingCustomTable(error)) return empty;
    throw error;
  }
}

/** A single user's current custom topic ids, used when reconciling use_count. */
export async function getUserCustomInterestCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ selections: userInterests.selections })
    .from(userInterests)
    .where(eq(userInterests.userId, userId))
    .limit(1);
  return parseStoredSelections(row?.selections).filter(
    (item) => typeof item.topicId === "string" && isCustomInterestTopicId(item.topicId),
  ).length;
}
