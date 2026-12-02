import type { User, UserInterests, UserSemanticProfile } from '@shared/schema';
import { embeddingClient } from './embeddingClient';
import { logger } from './lib/logger';
import {
  getSemanticProfileGenerationInput,
  getUserSemanticProfileByUserId,
  upsertUserSemanticProfile,
} from './repositories/userSemanticProfilesRepo';
import { getCustomInterestReviewState } from './services/customInterestService';
import { isCustomInterestTopicId } from '@shared/interests';

export const SEMANTIC_PROFILE_GENERATOR_VERSION = 'semantic-profile-v1';

export interface SemanticProfileVersionVector {
  profileUpdatedAt: string | null;
  interestsUpdatedAt: string | null;
  generatorVersion: string;
  /** Max updated_at of the user's custom topics; review changes bump this. */
  customTopicVersion?: string | null;
}

function toIsoString(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? null : value.toISOString();
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function buildSemanticProfileVersionVector(
  user: Pick<User, 'updatedAt'>,
  interests: Pick<UserInterests, 'updatedAt'> | null,
  customTopicVersion: string | null = null,
): SemanticProfileVersionVector {
  return {
    profileUpdatedAt: toIsoString(user.updatedAt),
    interestsUpdatedAt: toIsoString(interests?.updatedAt),
    generatorVersion: SEMANTIC_PROFILE_GENERATOR_VERSION,
    customTopicVersion,
  };
}

export function isVersionVectorCurrent(
  existing: Pick<UserSemanticProfile, 'versionVector' | 'status'> | null,
  next: SemanticProfileVersionVector,
): boolean {
  if (!existing || existing.status !== 'ready') {
    return false;
  }

  const current = (existing.versionVector ?? {}) as Partial<SemanticProfileVersionVector>;

  return current.profileUpdatedAt === next.profileUpdatedAt
    && current.interestsUpdatedAt === next.interestsUpdatedAt
    && current.generatorVersion === next.generatorVersion
    && (current.customTopicVersion ?? null) === (next.customTopicVersion ?? null);
}

function uniqueValues(values: Array<string | null | undefined>): string[] {
  return Array.from(new Set(values.map((value) => value?.trim()).filter(Boolean) as string[]));
}

export function buildSemanticProfileDocument(
  user: Partial<User>,
  interests: Partial<UserInterests> | null,
  approvedCustomTopicIds: Set<string> = new Set(),
): string {
  const selections = Array.isArray(interests?.selections)
    ? (interests.selections as Array<{ label?: string; fullName?: string; topicId?: string; heat?: number }>)
    : [];

  // Custom topics enter the semantic profile only after admin approval. The
  // deterministic 6D path is intentionally independent of this review state.
  const eligibleSelections = selections.filter((selection) => {
    const topicId = selection.topicId ?? '';
    return !isCustomInterestTopicId(topicId) || approvedCustomTopicIds.has(topicId);
  });

  const topInterestLabels = eligibleSelections
    .slice()
    .sort((left, right) => (Number(right.heat) || 0) - (Number(left.heat) || 0))
    .slice(0, 8)
    .map((selection) => selection.fullName ?? selection.label ?? selection.topicId ?? '')
    .filter(Boolean);

  const deepInterests = Array.isArray(user.interestsDeep) ? user.interestsDeep : [];

  // Only include fields NOT already scored by the 6D matching dimensions.
  // bio, socialTag, and favoriteRestaurantReason are unique free-text signals.
  // All other profile fields (archetype, city, education, industry, workMode,
  // hometown, languages, intent, tableVibe) are already measured with higher
  // precision by chemistry / interest / socialAffinity / backgroundDiversity /
  // preference / language dimensions.
  const profileLines = uniqueValues([
    user.bio ?? null,
    user.socialTag ? `Social tag: ${user.socialTag}` : null,
    user.favoriteRestaurantReason ? `Favorite reason: ${user.favoriteRestaurantReason}` : null,
    topInterestLabels.length > 0 ? `Top interests: ${topInterestLabels.join(', ')}` : null,
    deepInterests.length > 0 ? `Deep interests: ${deepInterests.join(', ')}` : null,
  ]);

  if (profileLines.length === 0) {
    return 'Semantic profile unavailable: add a bio, interests, or social tag to enable semantic matching enrichment.';
  }

  return profileLines.join('\n');
}

export class UserSemanticProfileService {
  // Best-effort coalescing is process-local only. If this pipeline needs
  // cross-instance dedupe in the future, move this to a shared queue/lock.
  private pendingRecomputes = new Map<string, Promise<void>>();
  private queuedReasons = new Map<string, string>();

  queueRecompute(userId: string, reason: string): void {
    if (this.pendingRecomputes.has(userId)) {
      this.queuedReasons.set(userId, reason);
      return;
    }

    const pending = Promise.resolve()
      .then(async () => {
        await this.recomputeNow(userId, reason);
      })
      .catch((error) => {
        logger.warn('Semantic profile recompute failed softly', {
          userId,
          reason,
          error: error instanceof Error ? error.message : 'unknown_error',
        });
      })
      .finally(() => {
        this.pendingRecomputes.delete(userId);
        const queuedReason = this.queuedReasons.get(userId);
        if (queuedReason) {
          this.queuedReasons.delete(userId);
          this.queueRecompute(userId, queuedReason);
        }
      });

    this.pendingRecomputes.set(userId, pending);
  }

  async recomputeNow(userId: string, reason: string): Promise<void> {
    const input = await getSemanticProfileGenerationInput(userId);
    if (!input) {
      return;
    }

    const customState = await getCustomInterestReviewState(userId);
    const versionVector = buildSemanticProfileVersionVector(
      input.user,
      input.interests,
      customState.version,
    );
    const existing = await getUserSemanticProfileByUserId(userId);
    if (isVersionVectorCurrent(existing, versionVector)) {
      return;
    }

    const profileDocument = buildSemanticProfileDocument(
      input.user,
      input.interests,
      customState.approvedTopicIds,
    );
    const embedding = await embeddingClient.embed(profileDocument);

    await upsertUserSemanticProfile({
      userId,
      status: embedding ? 'ready' : 'degraded',
      profileDocument,
      versionVector,
      generatorVersion: SEMANTIC_PROFILE_GENERATOR_VERSION,
      embedding: embedding?.vector ?? null,
      embeddingModel: embedding?.model ?? null,
      embeddingDimension: embedding?.dimensions ?? null,
      lastError: embedding ? null : `embedding_unavailable:${reason}`,
      lastComputedAt: new Date(),
    });
  }

  async waitForIdle(userId: string): Promise<void> {
    let pending = this.pendingRecomputes.get(userId);
    while (pending) {
      await pending;
      pending = this.pendingRecomputes.get(userId);
    }
  }
}

export const userSemanticProfileService = new UserSemanticProfileService();

export function queueSemanticProfileRecompute(userId: string, reason: string): void {
  userSemanticProfileService.queueRecompute(userId, reason);
}
