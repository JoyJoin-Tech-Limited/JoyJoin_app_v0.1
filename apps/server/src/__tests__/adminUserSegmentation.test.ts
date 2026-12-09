import { describe, expect, it } from "vitest";
import type { AdminUserDto } from "@shared/api/adminUser";
import {
  compareAdminUserDtos,
  computeAdminUserSegmentCounts,
  computeLastLoginCoverage30d,
  filterAdminUserDtosBySegment,
  paginateAdminUserDtos,
  type AdminUserSegment,
  type AdminUserSort,
} from "../routes/domains/adminUsers";

const DAY_MS = 86_400_000;
const NOW = new Date("2026-12-08T00:00:00.000Z");
const NEW_WINDOW_START = new Date(NOW.getTime() - 20 * DAY_MS);
const BASE = new Date("2026-10-01T00:00:00.000Z").getTime();

function makeUser(index: number): AdminUserDto {
  const createdAt = new Date(BASE + index * DAY_MS).toISOString();
  const completedEventCount = index % 4 === 0 ? 2 : index % 4 === 1 ? 1 : 0;
  const hasEventBooking = completedEventCount > 0 || index % 7 === 0;
  const hasCompletedPersonalityTest = index % 3 !== 0;
  const lastLoginAt =
    index % 5 === 0 ? new Date(NOW.getTime() - index * 2 * DAY_MS).toISOString() : null;

  return {
    id: `user-${String(index).padStart(3, "0")}`,
    createdAt,
    updatedAt: null,
    lastLoginAt,
    hasCompletedPersonalityTest,
    hasCompletedRegistration: true,
    isAdmin: false,
    isBanned: false,
    isTestBot: false,
    segmentFacts: {
      completedEventCount,
      lastCompletedEventAt:
        completedEventCount > 0
          ? new Date(BASE + index * DAY_MS + 3 * DAY_MS).toISOString()
          : null,
      hasEventBooking,
      personalityTestCompletedAt: hasCompletedPersonalityTest
        ? new Date(BASE + index * DAY_MS + DAY_MS).toISOString()
        : null,
    },
    profileCompleteness: { score: 50, starRating: 3, missingFields: [] },
  } as unknown as AdminUserDto;
}

const USERS = Array.from({ length: 45 }, (_, index) => makeUser(index));
const SEGMENTS: AdminUserSegment[] = [
  "all",
  "new",
  "tested_no_booking",
  "attended",
  "repeat",
];

describe("admin user segmentation helpers", () => {
  it("keeps tab counts and filtered populations on the same predicate", () => {
    const counts = computeAdminUserSegmentCounts(USERS, NEW_WINDOW_START);

    for (const segment of SEGMENTS) {
      const filtered = filterAdminUserDtosBySegment(USERS, segment, NEW_WINDOW_START);
      expect(filtered).toHaveLength(counts[segment]);
    }

    expect(counts.all).toBe(USERS.length);
    expect(counts.repeat).toBeLessThanOrEqual(counts.attended);
    expect(counts.tested_no_booking).toBeLessThanOrEqual(counts.all);
  });

  it("does not classify a booked user as 测完未报名", () => {
    const filtered = filterAdminUserDtosBySegment(
      USERS,
      "tested_no_booking",
      NEW_WINDOW_START,
    );
    expect(filtered.length).toBeGreaterThan(0);
    for (const user of filtered) {
      expect(user.hasCompletedPersonalityTest).toBe(true);
      expect(user.segmentFacts?.hasEventBooking).not.toBe(true);
    }
  });

  it("never duplicates or drops a row across pages", () => {
    const pageSize = 10;
    const pagination = paginateAdminUserDtos(USERS, 1, pageSize);
    const seen: string[] = [];

    for (let page = 1; page <= pagination.totalPages; page += 1) {
      const result = paginateAdminUserDtos(USERS, page, pageSize);
      expect(result.total).toBe(USERS.length);
      seen.push(...result.items.map((user) => user.id));
    }

    expect(seen).toHaveLength(USERS.length);
    expect(new Set(seen).size).toBe(USERS.length);
    expect(pagination.totalPages).toBe(Math.ceil(USERS.length / pageSize));
    expect(paginateAdminUserDtos(USERS, 99, pageSize).items).toHaveLength(0);
  });

  it("sorts deterministically with stable tie-breakers", () => {
    const sorts: AdminUserSort[] = [
      "created_desc",
      "created_asc",
      "last_attended_desc",
      "events_desc",
      "last_login_desc",
    ];

    for (const sort of sorts) {
      const first = [...USERS].sort((a, b) => compareAdminUserDtos(a, b, sort));
      const second = [...USERS].sort((a, b) => compareAdminUserDtos(a, b, sort));
      expect(first.map((user) => user.id)).toEqual(second.map((user) => user.id));
    }

    const loginSorted = [...USERS].sort((a, b) =>
      compareAdminUserDtos(a, b, "last_login_desc"),
    );
    const firstNullIndex = loginSorted.findIndex((user) => !user.lastLoginAt);
    expect(firstNullIndex).toBeGreaterThan(0);
    expect(
      loginSorted.slice(firstNullIndex).every((user) => !user.lastLoginAt),
    ).toBe(true);
  });

  it("computes 30-day last-login coverage over the base population", () => {
    const expected =
      USERS.filter((user) => {
        if (!user.lastLoginAt) return false;
        return new Date(user.lastLoginAt).getTime() >= NOW.getTime() - 30 * DAY_MS;
      }).length / USERS.length;

    expect(computeLastLoginCoverage30d(USERS, NOW)).toBeCloseTo(expected, 10);
    expect(computeLastLoginCoverage30d([], NOW)).toBe(0);
  });

  it("paginates the segment-filtered population, not the unfiltered one", () => {
    const segment: AdminUserSegment = "repeat";
    const filtered = filterAdminUserDtosBySegment(USERS, segment, NEW_WINDOW_START);
    const result = paginateAdminUserDtos(filtered, 1, 5);
    expect(result.total).toBe(filtered.length);
    expect(result.items).toHaveLength(Math.min(5, filtered.length));
  });
});
