import { describe, expect, it } from "vitest";
import {
  buildCustomInterestShadowExperiment,
  computeMembershipDelta,
  CUSTOM_INTEREST_SHADOW_MODEL_VERSION,
} from "../matching/customInterestShadow";
import type { MatchGroup } from "../matching/poolMatchingTypes";

function member(userId: string) {
  return { userId } as MatchGroup["members"][number];
}

function group(userIds: string[], overallScore = 80): MatchGroup {
  return {
    members: userIds.map(member),
    avgPairScore: overallScore,
    avgChemistryScore: overallScore,
    diversityScore: overallScore,
    communicationBalance: overallScore,
    overallScore,
    temperatureLevel: "warm",
    explanation: "shadow fixture",
  };
}

describe("custom interest shadow", () => {
  it("computes the symmetric difference of group memberships", () => {
    const base = [group(["u1", "u2", "u3", "u4"]), group(["u5", "u6", "u7", "u8"])];
    const shadow = [group(["u1", "u2", "u3", "u5"]), group(["u4", "u6", "u7", "u8"])];
    // Both four-person tables changed membership: two base-only + two shadow-only.
    expect(computeMembershipDelta(base, shadow)).toBe(4);
  });

  it("returns zero for an unchanged partition regardless of group order", () => {
    const base = [group(["u1", "u2"]), group(["u3", "u4"])];
    const shadow = [group(["u3", "u4"]), group(["u2", "u1"])];
    expect(computeMembershipDelta(base, shadow)).toBe(0);
  });

  it("locks the positive-control fixture: deliberate divergence cannot pass as zero", () => {
    const base = [group(["u1", "u2", "u3", "u4"])];
    const divergent = [group(["u1", "u2", "u5", "u6"]), group(["u3", "u4"])];
    expect(computeMembershipDelta(base, divergent)).toBeGreaterThan(0);
  });

  it("stores both partitions and the evidence summary", () => {
    const experiment = buildCustomInterestShadowExperiment({
      baseGroups: [group(["u1", "u2", "u3", "u4"], 82)],
      shadowGroups: [group(["u1", "u2", "u3", "u5"], 76)],
      liveMode: "taxonomy",
      shadowMode: "custom",
      customSelectionCount: 2,
    });

    expect(experiment.mode).toBe("custom_interest");
    expect(experiment.modelVersion).toBe(CUSTOM_INTEREST_SHADOW_MODEL_VERSION);
    expect(experiment.results.map((result) => result.partition)).toEqual([
      "base",
      "shadow",
    ]);
    expect(experiment.summary.customInterestShadow).toMatchObject({
      liveMode: "taxonomy",
      shadowMode: "custom",
      baseGroupCount: 1,
      shadowGroupCount: 1,
      membershipDelta: 2,
      customSelectionCount: 2,
      positiveControl: false,
    });
    expect(experiment.summary.liveRankingProtected).toBe(true);
  });
});
