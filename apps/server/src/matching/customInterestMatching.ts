/**
 * Custom-interest matching bridge (Wave C, 2026-12-02).
 *
 * Kept deliberately outside `interestScoring.ts`: `user_interest_signals` may
 * never enter deterministic scoring, and custom topics need a table lookup that
 * flag-off runs must not perform.
 */
import { db } from "../db";
import { customInterestTopics, userInterests } from "@shared/schema";
import { inArray } from "drizzle-orm";
import {
  isCustomInterestTopicId,
  parseCustomInterestTopicId,
} from "@shared/interests";
import type { UserInterestsCache } from "./poolMatchingTypes";

export type CustomInterestStatus =
  | "pending"
  | "approved"
  | "merged"
  | "blacklisted"
  | "missing";

export interface CustomInterestResolution {
  status: CustomInterestStatus;
  /** Canonical topic id to score, or null when this topic must not match. */
  resolvedTopicId: string | null;
}

type TopicRow = typeof customInterestTopics.$inferSelect;

/**
 * Batch-resolve every custom topic referenced by the eligible users.
 * Returns `topicId -> resolution` so the caller can decide whether the flag is
 * on; this helper itself never changes scoring.
 */
export async function preloadCustomInterestTopics(
  userIds: string[],
): Promise<Map<string, CustomInterestResolution>> {
  const resolutions = new Map<string, CustomInterestResolution>();
  if (userIds.length === 0) return resolutions;

  const interestRows = await db
    .select({ selections: userInterests.selections })
    .from(userInterests)
    .where(inArray(userInterests.userId, userIds));

  const slugs = new Set<string>();
  for (const row of interestRows as Array<{ selections: unknown }>) {
    if (!Array.isArray(row.selections)) continue;
    for (const selection of row.selections) {
      const topicId = (selection as { topicId?: unknown })?.topicId;
      if (typeof topicId !== "string" || !isCustomInterestTopicId(topicId)) continue;
      const parsed = parseCustomInterestTopicId(topicId);
      if (parsed) slugs.add(parsed.slug);
    }
  }

  if (slugs.size === 0) return resolutions;

  const rows = (await db
    .select()
    .from(customInterestTopics)
    .where(inArray(customInterestTopics.slug, Array.from(slugs)))) as TopicRow[];
  const bySlug = new Map(rows.map((row) => [row.slug, row]));

  // A merged row points at another row's uuid, not at its slug. Resolve one
  // additional query for those targets (and follow short chains defensively).
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const pendingMergeIds = rows
    .filter((row) => row.status === "merged" && row.mergedIntoTopicId)
    .map((row) => row.mergedIntoTopicId as string);
  if (pendingMergeIds.length > 0) {
    const targets = (await db
      .select()
      .from(customInterestTopics)
      .where(inArray(customInterestTopics.id, pendingMergeIds))) as TopicRow[];
    for (const target of targets) rowById.set(target.id, target);
  }

  const resolveTarget = (row: TopicRow): TopicRow | null => {
    let current = row;
    const seen = new Set<string>();
    for (let depth = 0; depth < 5; depth++) {
      if (current.status !== "merged") return current;
      const nextId = current.mergedIntoTopicId;
      if (!nextId || seen.has(nextId)) return null;
      seen.add(nextId);
      const next = rowById.get(nextId);
      if (!next) return null;
      current = next;
    }
    return null;
  };

  for (const slug of slugs) {
    const row = bySlug.get(slug);
    const topicId = `custom:${slug}`;
    if (!row) {
      resolutions.set(topicId, { status: "missing", resolvedTopicId: null });
      continue;
    }
    if (row.status === "blacklisted") {
      resolutions.set(topicId, { status: "blacklisted", resolvedTopicId: null });
      continue;
    }
    if (row.status === "merged") {
      const target = resolveTarget(row);
      resolutions.set(topicId, {
        status: "merged",
        resolvedTopicId:
          target && target.status !== "blacklisted"
            ? `custom:${target.slug}`
            : null,
      });
      continue;
    }
    resolutions.set(topicId, {
      status: row.status === "approved" ? "approved" : "pending",
      resolvedTopicId: topicId,
    });
  }

  return resolutions;
}

/**
 * Replace each custom topic with its permitted canonical id and mark it as
 * scorable. Non-taxonomy ids without a resolution stay in the cache but are
 * filtered by `calculateInterestScoreForPair`, so flag-off runs cannot score
 * legacy junk or custom topics.
 */
export function applyCustomInterestScoring(
  cache: UserInterestsCache,
  resolutions: Map<string, CustomInterestResolution>,
): UserInterestsCache {
  const next: UserInterestsCache = new Map();

  for (const [userId, entry] of cache) {
    const topics: string[] = [];
    const heatMap: Record<string, number> = {};
    const allowedCustomTopics = new Set<string>();

    for (const topicId of entry.topics) {
      if (!isCustomInterestTopicId(topicId)) {
        topics.push(topicId);
        heatMap[topicId] = entry.heatMap[topicId] ?? 0;
        continue;
      }

      const resolution = resolutions.get(topicId);
      if (!resolution?.resolvedTopicId) continue;
      const resolvedTopicId = resolution.resolvedTopicId;
      topics.push(resolvedTopicId);
      heatMap[resolvedTopicId] = Math.max(
        heatMap[resolvedTopicId] ?? 0,
        entry.heatMap[topicId] ?? 0,
      );
      if (isCustomInterestTopicId(resolvedTopicId)) {
        allowedCustomTopics.add(resolvedTopicId);
      }
    }

    next.set(userId, {
      topics,
      heatMap,
      allowedCustomTopics,
    });
  }

  return next;
}
