import { describe, expect, it } from "vitest";
import {
  applyCustomInterestScoring,
  type CustomInterestResolution,
} from "../matching/customInterestMatching";
import { calculateInterestScoreForPair } from "../matching/interestScoring";
import type { UserInterestsCache } from "../matching/poolMatchingTypes";

function resolution(
  status: CustomInterestResolution["status"],
  resolvedTopicId: string | null,
): CustomInterestResolution {
  return { status, resolvedTopicId };
}

function cacheFor(
  userId: string,
  topics: string[],
  heatMap: Record<string, number> = {},
): UserInterestsCache {
  return new Map([[userId, { topics, heatMap }]]);
}

describe("custom interest matching", () => {
  it("flag-off ignores custom topics and legacy junk ids", () => {
    const interests = {
      topics: ["custom:private-club", "legacy-junk"],
      heatMap: { "custom:private-club": 25, "legacy-junk": 25 },
    };
    expect(calculateInterestScoreForPair(interests, interests)).toEqual({
      score: 50,
      available: false,
    });
  });

  it("flag-off still scores the same taxonomy overlap as before", () => {
    const left = { topics: ["hotpot", "hiking"], heatMap: { hotpot: 25, hiking: 3 } };
    const right = { topics: ["hotpot", "cinema"], heatMap: { hotpot: 25, cinema: 10 } };
    // overlap coefficient 1/2 -> 58, plus 15 for the shared level-3 topic.
    expect(calculateInterestScoreForPair(left, right)).toEqual({
      score: 73,
      available: true,
    });
  });

  it("pending custom topics match on the exact normalized slug", () => {
    const cache = cacheFor("u1", ["hotpot", "custom:private-club"], {
      hotpot: 25,
      "custom:private-club": 25,
    });
    const applied = applyCustomInterestScoring(
      cache,
      new Map([["custom:private-club", resolution("pending", "custom:private-club")]]),
    );
    const left = applied.get("u1")!;
    expect(left.allowedCustomTopics?.has("custom:private-club")).toBe(true);
    expect(calculateInterestScoreForPair(left, left)).toEqual({
      score: 100,
      available: true,
    });
  });

  it("approved custom topics score with the normal overlap and heat weights", () => {
    const cache = new Map([
      [
        "u1",
        {
          topics: ["custom:private-club"],
          heatMap: { "custom:private-club": 25 },
        },
      ],
      [
        "u2",
        {
          topics: ["custom:private-club"],
          heatMap: { "custom:private-club": 25 },
        },
      ],
    ]) satisfies UserInterestsCache;

    const applied = applyCustomInterestScoring(
      cache,
      new Map([["custom:private-club", resolution("approved", "custom:private-club")]]),
    );
    expect(
      calculateInterestScoreForPair(applied.get("u1")!, applied.get("u2")!),
    ).toEqual({ score: 100, available: true });
  });

  it("merged topics redirect both sides to the surviving topic", () => {
    const cache: UserInterestsCache = new Map([
      [
        "u1",
        {
          topics: ["custom:old-club"],
          heatMap: { "custom:old-club": 25 } as Record<string, number>,
        },
      ],
      [
        "u2",
        {
          topics: ["custom:club"],
          heatMap: { "custom:club": 25 } as Record<string, number>,
        },
      ],
    ]);

    const applied = applyCustomInterestScoring(
      cache,
      new Map([
        ["custom:old-club", resolution("merged", "custom:club")],
        ["custom:club", resolution("approved", "custom:club")],
      ]),
    );

    expect(applied.get("u1")?.topics).toEqual(["custom:club"]);
    expect(applied.get("u2")?.topics).toEqual(["custom:club"]);
    expect(
      calculateInterestScoreForPair(applied.get("u1")!, applied.get("u2")!),
    ).toEqual({ score: 100, available: true });
  });

  it("blacklisted and missing topics never match", () => {
    const cache = cacheFor("u1", ["custom:blacklisted", "custom:missing"], {
      "custom:blacklisted": 25,
      "custom:missing": 25,
    });
    const applied = applyCustomInterestScoring(
      cache,
      new Map([
        ["custom:blacklisted", resolution("blacklisted", null)],
        ["custom:missing", resolution("missing", null)],
      ]),
    );

    expect(applied.get("u1")?.topics).toEqual([]);
    expect(calculateInterestScoreForPair(applied.get("u1")!, applied.get("u1")!)).toEqual({
      score: 50,
      available: false,
    });
  });

  it("does not mutate the base cache used by the deterministic pass", () => {
    const cache = cacheFor("u1", ["custom:club"], { "custom:club": 25 });
    applyCustomInterestScoring(
      cache,
      new Map([["custom:club", resolution("blacklisted", null)]]),
    );
    expect(cache.get("u1")?.topics).toEqual(["custom:club"]);
  });
});
