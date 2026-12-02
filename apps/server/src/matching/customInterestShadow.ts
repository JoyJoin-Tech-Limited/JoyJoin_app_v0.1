/**
 * Custom-interest partition shadow (Wave C, 2026-12-02).
 *
 * Runs only for `is_test_pool` matches. The live partition is never mutated;
 * this module receives the already-computed live groups and the alternate
 * partition, compares memberships, and records evidence in the existing
 * `matching_shadow_experiments` table under mode `custom_interest`.
 */
import type { MatchGroup } from "./poolMatchingTypes";
import type {
  MatchingShadowComparison,
  MatchingShadowSummary,
} from "@shared/schema";
import { createMatchingShadowExperiment } from "../repositories/matchingShadowExperimentsRepo";

export const CUSTOM_INTEREST_SHADOW_MODEL_VERSION = "custom-interests-shadow-v1";

export type CustomInterestShadowMode = "taxonomy" | "custom";

function averageOverallScore(groups: MatchGroup[]): number {
  if (groups.length === 0) return 0;
  return Math.round(
    groups.reduce((sum, group) => sum + (group.overallScore ?? 0), 0) / groups.length,
  );
}

function membershipSignature(group: MatchGroup): string {
  return group.members
    .map((member) => member.userId)
    .sort()
    .join("|");
}

function partitionSignatures(groups: MatchGroup[]): Set<string> {
  return new Set(groups.map(membershipSignature));
}

/**
 * Symmetric difference of the two partitions. A group that moved one member
 * counts as one base-only group plus one shadow-only group (delta 2), which is
 * the honest reading: both tables differ from the live result.
 */
export function computeMembershipDelta(
  baseGroups: MatchGroup[],
  shadowGroups: MatchGroup[],
): number {
  const base = partitionSignatures(baseGroups);
  const shadow = partitionSignatures(shadowGroups);
  let delta = 0;
  for (const signature of base) {
    if (!shadow.has(signature)) delta += 1;
  }
  for (const signature of shadow) {
    if (!base.has(signature)) delta += 1;
  }
  return delta;
}

function toComparison(
  group: MatchGroup,
  index: number,
  partition: "base" | "shadow",
): MatchingShadowComparison {
  const score = group.overallScore ?? 0;
  return {
    groupKey: `${partition}-${index + 1}`,
    memberUserIds: group.members.map((member) => member.userId),
    memberCount: group.members.length,
    deterministicScore: score,
    deterministicRank: index + 1,
    predictedScore: score,
    predictedRank: index + 1,
    scoreDelta: 0,
    rankDelta: 0,
    confidence: 0.5,
    predictedOutcomeRate: 0.5,
    avgChemistryScore: group.avgChemistryScore ?? 0,
    diversityScore: group.diversityScore ?? 0,
    communicationBalance: group.communicationBalance ?? 0,
    temperatureLevel: group.temperatureLevel ?? "neutral",
    partition,
    membershipSignature: membershipSignature(group),
  };
}

export interface CustomInterestShadowExperiment {
  mode: "custom_interest";
  modelVersion: string;
  deterministicGroupCount: number;
  deterministicAverageScore: number;
  results: MatchingShadowComparison[];
  summary: MatchingShadowSummary;
}

export function buildCustomInterestShadowExperiment(params: {
  baseGroups: MatchGroup[];
  shadowGroups: MatchGroup[];
  liveMode: CustomInterestShadowMode;
  shadowMode: CustomInterestShadowMode;
  customSelectionCount: number;
  positiveControl?: boolean;
}): CustomInterestShadowExperiment {
  const {
    baseGroups,
    shadowGroups,
    liveMode,
    shadowMode,
    customSelectionCount,
    positiveControl = false,
  } = params;

  const membershipDelta = computeMembershipDelta(baseGroups, shadowGroups);
  const results = [
    ...baseGroups.map((group, index) => toComparison(group, index, "base")),
    ...shadowGroups.map((group, index) => toComparison(group, index, "shadow")),
  ];

  return {
    mode: "custom_interest",
    modelVersion: CUSTOM_INTEREST_SHADOW_MODEL_VERSION,
    deterministicGroupCount: baseGroups.length,
    deterministicAverageScore: averageOverallScore(baseGroups),
    results,
    summary: {
      modelVersion: CUSTOM_INTEREST_SHADOW_MODEL_VERSION,
      liveRankingProtected: true,
      deterministicGroupCount: baseGroups.length,
      deterministicAverageScore: averageOverallScore(baseGroups),
      averageConfidence: 0.5,
      averageScoreDelta: 0,
      rankAgreementRate: membershipDelta === 0 ? 1 : 0,
      topRankChanged: false,
      outcomeValidation: {
        sampleCount: 0,
        positiveRate: 0,
        avgAtmosphereScore: null,
      },
      customInterestShadow: {
        liveMode,
        shadowMode,
        baseGroupCount: baseGroups.length,
        shadowGroupCount: shadowGroups.length,
        membershipDelta,
        customSelectionCount,
        positiveControl,
      },
    },
  };
}

/** Fail-open persistence: a shadow insert must never block or undo a live match. */
export async function recordCustomInterestShadowExperiment(
  poolId: string,
  experiment: CustomInterestShadowExperiment,
  createdBy: string | null = "system:matchEventPool",
): Promise<void> {
  await createMatchingShadowExperiment({
    poolId,
    mode: experiment.mode,
    modelVersion: experiment.modelVersion,
    deterministicGroupCount: experiment.summary.deterministicGroupCount,
    deterministicAverageScore: experiment.summary.deterministicAverageScore,
    outcomeSampleCount: 0,
    outcomePositiveRate: "0.0000",
    averageConfidence: "0.5000",
    rankAgreementRate: experiment.summary.rankAgreementRate.toFixed(4),
    averageScoreDelta: 0,
    results: experiment.results,
    summary: experiment.summary,
    createdBy,
  });
}
