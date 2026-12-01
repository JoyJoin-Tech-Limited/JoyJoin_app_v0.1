/**
 * Tests for repositories/onboardingTerminalRepo.ts (2026-12-01).
 *
 * `db.execute` is mocked with a queue of row sets matching each public
 * function's query order, same pattern as onboardingFunnelRepo.test.ts.
 *
 * These lock the three promises the approved spec makes to the console:
 * funnel order (not volume order), a reconcileable partition
 * (reachable + unreachable + inProgress === total), and a denominator that
 * cannot drift from the buckets.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

const mockExecute = vi.fn();

vi.mock("../db", () => ({
  db: { execute: mockExecute },
}));

const { getOnboardingTerminalStepStats, getStalledOnboardingUsers } =
  await import("../repositories/onboardingTerminalRepo");

function queueResults(...results: unknown[][]) {
  mockExecute.mockReset();
  for (const rows of results) {
    mockExecute.mockResolvedValueOnce({ rows });
  }
}

describe("getOnboardingTerminalStepStats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns every onboarding step in funnel order and drops post-onboarding steps", async () => {
    queueResults(
      [
        {
          step: "extended-data",
          reachable: 30,
          unreachable: 10,
          in_progress: 2,
          total: 42,
        },
        {
          step: "login",
          reachable: "5",
          unreachable: "0",
          in_progress: "1",
          total: "6",
        },
        // A finished user poking around Discover must never be labelled churn.
        {
          step: "discover",
          reachable: 99,
          unreachable: 0,
          in_progress: 0,
          total: 99,
        },
      ],
      [{ entered_sessions: "120", completed_sessions: "60" }],
      [{ anonymous: "100", stitched: "92" }]
    );

    const stats = await getOnboardingTerminalStepStats(30);

    expect(stats.steps.map((step) => step.step)).toEqual([
      "login",
      "personality-test",
      "personality-test-results",
      "essential-data",
      "extended-data",
      "profile-review",
    ]);
    expect(stats.steps.find((step) => step.step === "login")).toMatchObject({
      reachable: 5,
      unreachable: 0,
      inProgress: 1,
      total: 6,
    });
    expect(stats.steps.find((step) => step.step === "extended-data")).toMatchObject({
      reachable: 30,
      unreachable: 10,
      inProgress: 2,
      total: 42,
    });
    // 6 + 42 stalled sessions, counted once each.
    expect(stats.totalSessions).toBe(48);
    expect(stats.completedSessions).toBe(60);
    expect(stats.enteredSessions).toBe(120);
    expect(stats.betweenStepsSessions).toBe(12);
    expect(stats.stitch.stitchRate).toBeCloseTo(0.92);
  });

  it("keeps the three buckets partitionable for every step", async () => {
    queueResults(
      [
        { step: "login", reachable: 11, unreachable: 4, in_progress: 3, total: 18 },
        { step: "profile-review", reachable: 7, unreachable: 0, in_progress: 1, total: 8 },
      ],
      [{ entered_sessions: "26", completed_sessions: "0" }],
      [{ anonymous: "0", stitched: "0" }]
    );

    const stats = await getOnboardingTerminalStepStats(7);

    for (const bucket of stats.steps) {
      expect(bucket.reachable + bucket.unreachable + bucket.inProgress).toBe(
        bucket.total
      );
    }
    // No anonymous sessions in the window is a real state, not a divide-by-zero.
    expect(stats.stitch.stitchRate).toBe(0);
    expect(stats.totalSessions).toBe(26);
    expect(stats.betweenStepsSessions).toBe(0);
  });

  it("clamps the between-step remainder when a session restarts after finishing", async () => {
    queueResults(
      [
        { step: "login", reachable: 2, unreachable: 1, in_progress: 0, total: 3 },
        { step: "extended-data", reachable: 3, unreachable: 2, in_progress: 0, total: 5 },
      ],
      [{ entered_sessions: "10", completed_sessions: "5" }],
      [{ anonymous: "8", stitched: "0" }]
    );

    const stats = await getOnboardingTerminalStepStats(30);

    // 10 entered − 8 stalled − 5 completed = −3; a negative slice would print
    // as "−3 between steps", so the counter floors at zero instead.
    expect(stats.betweenStepsSessions).toBe(0);
  });
});

describe("getStalledOnboardingUsers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps rows to the work-queue shape with pagination and over-window count", async () => {
    const lastEnter = new Date(Date.now() - (12 * 86400000 + 3600000)).toISOString();

    queueResults(
      [
        {
          id: "user-1",
          display_name: null,
          phone_number: "13800000000",
          step: "extended-data",
          last_enter: lastEnter,
          has_paid: true,
        },
        {
          id: "user-2",
          display_name: "陈小满",
          phone_number: null,
          step: "profile-review",
          last_enter: lastEnter,
          has_paid: false,
        },
      ],
      [{ total: "45" }],
      [{ total: "87" }]
    );

    const result = await getStalledOnboardingUsers({ days: 30, page: 2, limit: 20 });

    expect(result.users).toHaveLength(2);
    expect(result.users[0]).toMatchObject({
      id: "user-1",
      displayName: null,
      phone: "13800000000",
      terminalStep: "extended-data",
      missingFields: ["兴趣选择"],
      hasPaid: true,
    });
    expect(result.users[0].stalledDays).toBe(12);
    expect(result.users[1]).toMatchObject({
      displayName: "陈小满",
      terminalStep: "profile-review",
      missingFields: ["资料确认"],
      hasPaid: false,
    });
    expect(result.pagination).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 });
    // Stalled longer than the window: counted, never listed.
    expect(result.overWindowCount).toBe(87);
    expect(result.windowDays).toBe(30);
  });

  it("falls back to an empty checklist for a step the repo does not know", async () => {
    queueResults(
      [
        {
          id: "user-3",
          display_name: "阿岚",
          phone_number: null,
          step: "mystery-step",
          last_enter: new Date().toISOString(),
          has_paid: false,
        },
      ],
      [{ total: "1" }],
      [{ total: "0" }]
    );

    const result = await getStalledOnboardingUsers({ days: 30, page: 1, limit: 20 });

    expect(result.users[0].missingFields).toEqual([]);
    // A session that entered moments ago reads as 0 days, never negative.
    expect(result.users[0].stalledDays).toBe(0);
    expect(result.pagination.totalPages).toBe(1);
  });
});
