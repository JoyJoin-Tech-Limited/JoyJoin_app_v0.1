import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Contract invariant: every event the mini-program's profile analytics can emit
 * must also exist in the server's PROFILE_EVENT_TYPES allowlist.
 *
 * The failure mode is silent by construction. `POST /api/analytics/profile`
 * answers HTTP 200 with `{ success: false }` and writes nothing for an unlisted
 * type, so a client-only event looks like a healthy request in the network tab
 * and leaves no row behind. That is exactly how `profile_edit_save` went
 * unrecorded from the day the edit page shipped (2026-12-08), and how the
 * 2026-12-07 hero art window lost its impression / static-fallback / asset-error
 * telemetry — the surface we most needed to observe on device had no data at all.
 *
 * The assertion is deliberately ONE-DIRECTIONAL (client ⊆ server). The server
 * legitimately lists events the client cannot emit — see
 * SERVER_ONLY_PROFILE_EVENTS below. Do not "fix" that asymmetry.
 */
const CLIENT_SOURCE = resolve(
  __dirname,
  "../../../mini-program/src/lib/analytics/profileAnalytics.ts",
);
const SERVER_SOURCE = resolve(__dirname, "../routes/domains/analytics.ts");

/**
 * Listed in PROFILE_EVENT_TYPES but not emitted by the mini-program. Documented
 * here so the one-directional assertion reads as intentional rather than as a
 * missing client event:
 * - `profile_milestone_tap` / `profile_next_event_tap` /
 *   `profile_streak_capsule_tap` / `profile_poster_glow_tap` were registered
 *   ahead of the interaction surfaces that will emit them (Full-marks Wave A,
 *   2026-10-23). They may be retired, but not to satisfy a parity test.
 */
const SERVER_ONLY_PROFILE_EVENTS = [
  "profile_milestone_tap",
  "profile_next_event_tap",
  "profile_streak_capsule_tap",
  "profile_poster_glow_tap",
] as const;

/**
 * The events this contract was written for. Each one was emitted by shipped
 * client code while missing from the allowlist, so each is pinned by name: a
 * future refactor that renames or drops one has to delete a test that explains
 * why it exists.
 */
const PREVIOUSLY_DROPPED_EVENTS = [
  "profile_edit_tap",
  "profile_edit_save",
  "identity_stage_shown",
  "identity_stage_asset_error",
  "identity_stage_fallback_static",
] as const;

/** Pull the quoted string members out of an array literal or `z.enum([...])`. */
function extractQuotedMembers(block: string): Set<string> {
  // Strip single-line comments first: comment prose can contain apostrophes
  // (`character's`) or quoted event names, which would otherwise be captured.
  const stripped = block.replace(/\/\/[^\n]*/g, "");
  const members = stripped.match(/['"`]([a-z][a-z0-9_]*)['"`]/g) ?? [];
  return new Set(members.map((member) => member.slice(1, -1)));
}

/** Extract the client's `eventType: z.enum([...])` members. */
function extractClientEventTypes(source: string): Set<string> {
  const enumMatch = source.match(/eventType:\s*z\.enum\(\[([\s\S]*?)\]\)/);
  return extractQuotedMembers(enumMatch?.[1] ?? "");
}

/** Extract the server's PROFILE_EVENT_TYPES members. */
function extractServerEventTypes(source: string): Set<string> {
  const arrayMatch = source.match(
    /const PROFILE_EVENT_TYPES\s*=\s*\[([\s\S]*?)\]\s*as const;/,
  );
  return extractQuotedMembers(arrayMatch?.[1] ?? "");
}

const clientEventTypes = extractClientEventTypes(readFileSync(CLIENT_SOURCE, "utf8"));
const serverEventTypes = extractServerEventTypes(readFileSync(SERVER_SOURCE, "utf8"));

describe("profile analytics allowlist — client/server parity", () => {
  // Guard the extractors themselves. If a refactor changes either shape to the
  // point where the regex no longer matches, both sets come back empty and the
  // subset assertion below passes vacuously — the gate would silently stop
  // working while staying green. This test is what makes that impossible.
  it("parses a non-trivial event set from both sides", () => {
    expect(clientEventTypes.size).toBeGreaterThan(20);
    expect(serverEventTypes.size).toBeGreaterThanOrEqual(clientEventTypes.size);
  });

  it("allows every event the client can emit", () => {
    const dropped = [...clientEventTypes].filter(
      (eventType) => !serverEventTypes.has(eventType),
    );
    // Named explicitly so a failure prints the offending event rather than
    // just "expected true to be false".
    expect(dropped).toEqual([]);
  });

  it("keeps the previously dropped events allowed", () => {
    for (const eventType of PREVIOUSLY_DROPPED_EVENTS) {
      expect(clientEventTypes.has(eventType)).toBe(true);
      expect(serverEventTypes.has(eventType)).toBe(true);
    }
  });

  it("documents server-only events instead of pretending the lists are equal", () => {
    for (const eventType of SERVER_ONLY_PROFILE_EVENTS) {
      expect(serverEventTypes.has(eventType)).toBe(true);
      expect(clientEventTypes.has(eventType)).toBe(false);
    }
  });
});
