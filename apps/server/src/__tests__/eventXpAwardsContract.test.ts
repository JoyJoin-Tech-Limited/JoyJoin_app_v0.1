import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { awardEventXpOnce } from "../lib/eventXpAwards";

const read = (relative: string) =>
  readFileSync(resolve(process.cwd(), relative), "utf8");

/**
 * Wiring contract for the growth-system sprint (2026-12-02).
 *
 * These are source assertions on purpose: the award paths are fire-and-forget
 * side effects inside long request handlers, so the thing that can silently
 * regress is the call itself — or the guard in front of it.
 */
describe("event XP wiring", () => {
  it("no-ops instead of throwing when the event id is missing", async () => {
    await expect(awardEventXpOnce("user-1", "event_checkin", "")).resolves.toBeUndefined();
    await expect(awardEventXpOnce("", "event_register", "pool-1")).resolves.toBeUndefined();
  });

  it("awards check-in XP only after the attendance row is written", () => {
    const source = read("src/routes/domains/userEventPools.ts");
    const writeIndex = source.indexOf("await storage.updateAttendanceStatus(blindBoxEventId, userId, 'confirmed')");
    const awardIndex = source.indexOf("awardEventXpOnce(userId, 'event_checkin', blindBoxEventId)");

    expect(writeIndex).toBeGreaterThan(-1);
    expect(awardIndex).toBeGreaterThan(writeIndex);
  });

  it("awards registration XP once the registration row is committed", () => {
    const source = read("src/routes/domains/userEventPools.ts");
    const commitIndex = source.indexOf("shellCache.invalidateUser(userId)");
    const awardIndex = source.indexOf("awardEventXpOnce(userId, 'event_register', poolId)");

    expect(commitIndex).toBeGreaterThan(-1);
    expect(awardIndex).toBeGreaterThan(commitIndex);
  });

  it("pays completion XP from the sweep, not from the request handler", () => {
    const source = read("src/lib/poolCompletionSweep.ts");
    const awardIndex = source.indexOf("await awardCompletionXpForPools(poolIds)");
    const returnIndex = source.indexOf("return { completedPools: poolIds.length");

    expect(awardIndex).toBeGreaterThan(-1);
    expect(awardIndex).toBeLessThan(returnIndex);
  });

  it("keeps completion XP to attendees and out of test pools", () => {
    const source = read("src/lib/eventXpAwards.ts");

    expect(source).toContain("['confirmed', 'late']");
    expect(source).toContain("eq(eventPools.isTestPool, false)");
  });
});
