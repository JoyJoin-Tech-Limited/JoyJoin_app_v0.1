/**
 * Admin review operations for custom-interest topics (Wave C AC-13/AC-15).
 *
 * Merge is deliberately a read-time redirect: `user_interests.selections` is
 * never rewritten. The merged source row keeps pointing at the target, and the
 * next semantic-profile recompute sees the source topic's updated_at bump.
 */
import { and, desc, eq, sql } from "drizzle-orm";
import { customInterestTopics, userInterests } from "@shared/schema";
import { db } from "../db";
import { queueSemanticProfileRecompute } from "../userSemanticProfileService";

export type CustomInterestTopicStatus =
  | "pending"
  | "approved"
  | "merged"
  | "blacklisted";

export async function listCustomInterestTopics(options: {
  status?: CustomInterestTopicStatus;
  limit?: number;
  offset?: number;
} = {}) {
  const limit = Math.max(1, Math.min(options.limit ?? 50, 200));
  const offset = Math.max(0, options.offset ?? 0);
  return db
    .select()
    .from(customInterestTopics)
    .where(
      options.status
        ? and(eq(customInterestTopics.status, options.status))
        : undefined,
    )
    .orderBy(desc(customInterestTopics.updatedAt))
    .limit(limit)
    .offset(offset);
}

async function findAffectedUserIds(topicId: string): Promise<string[]> {
  const rows: Array<{ userId: string }> = await db
    .select({ userId: userInterests.userId })
    .from(userInterests)
    .where(
      sql`${userInterests.selections} @> ${JSON.stringify([{ topicId }])}::jsonb`,
    );
  return rows.map((row) => row.userId);
}

function queueAffectedUsers(userIds: string[], reason: string): void {
  for (const userId of userIds) {
    queueSemanticProfileRecompute(userId, reason);
  }
}

async function getTopic(id: string) {
  const [topic] = await db
    .select()
    .from(customInterestTopics)
    .where(eq(customInterestTopics.id, id))
    .limit(1);
  return topic ?? null;
}

export async function approveCustomInterestTopic(id: string) {
  const topic = await getTopic(id);
  if (!topic) return null;
  if (topic.status === "blacklisted") {
    throw new Error("CUSTOM_INTEREST_TOPIC_BLACKLISTED");
  }
  if (topic.status === "merged") {
    throw new Error("CUSTOM_INTEREST_TOPIC_MERGED");
  }
  if (topic.status !== "approved") {
    await db
      .update(customInterestTopics)
      .set({ status: "approved", updatedAt: new Date() })
      .where(eq(customInterestTopics.id, id));
    queueAffectedUsers(await findAffectedUserIds(`custom:${topic.slug}`), "custom_interest_approved");
  }
  return getTopic(id);
}

export async function mergeCustomInterestTopic(id: string, targetId: string) {
  if (id === targetId) throw new Error("CUSTOM_INTEREST_MERGE_SELF");
  const [topic, target] = await Promise.all([getTopic(id), getTopic(targetId)]);
  if (!topic || !target) return { topic: null, target: null };
  if (target.status === "blacklisted") {
    throw new Error("CUSTOM_INTEREST_TARGET_BLACKLISTED");
  }
  if (target.status === "merged") {
    throw new Error("CUSTOM_INTEREST_TARGET_MERGED");
  }
  if (topic.status !== "merged" || topic.mergedIntoTopicId !== target.id) {
    await db
      .update(customInterestTopics)
      .set({
        status: "merged",
        mergedIntoTopicId: target.id,
        updatedAt: new Date(),
      })
      .where(eq(customInterestTopics.id, id));
    queueAffectedUsers(await findAffectedUserIds(`custom:${topic.slug}`), "custom_interest_merged");
  }
  return { topic: await getTopic(id), target };
}

export async function blacklistCustomInterestTopic(id: string) {
  const topic = await getTopic(id);
  if (!topic) return null;
  if (topic.status !== "blacklisted") {
    await db
      .update(customInterestTopics)
      .set({ status: "blacklisted", updatedAt: new Date() })
      .where(eq(customInterestTopics.id, id));
    queueAffectedUsers(await findAffectedUserIds(`custom:${topic.slug}`), "custom_interest_blacklisted");
  }
  return getTopic(id);
}
