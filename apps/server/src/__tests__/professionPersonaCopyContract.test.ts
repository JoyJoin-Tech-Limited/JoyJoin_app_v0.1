import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * D1/D4 contract (docs/design/profession-persona-system-20261201.md):
 * a profession may be acknowledged and classified, never turned into a
 * personality claim or a social-outcome forecast.
 *
 * Source-level lock because the defect lived in prompt text + deterministic
 * fallback strings, not in a function signature — a behaviour test with a
 * mocked LLM would have passed while production still said "吃香".
 */
const ROUTE_SOURCE = readFileSync(
  new URL("../routes/domains/professionUnderstanding.ts", import.meta.url),
  "utf8",
);

describe("profession understanding — profession→persona boundary", () => {
  it("does not inject archetype traits into the reaction prompt", () => {
    expect(ROUTE_SOURCE).not.toContain("用户的社交人格特质包含");
    expect(ROUTE_SOURCE).not.toContain("结合TA的特质");
    expect(ROUTE_SOURCE).not.toContain("预判TA在社交局里的表现");
  });

  it("does not inject archetype traits into the clarifying question", () => {
    expect(ROUTE_SOURCE).not.toContain("${traitContext}");
  });

  it("keeps the fallback reaction to an acknowledgement", () => {
    expect(ROUTE_SOURCE).not.toContain("其实很吃香");
    expect(ROUTE_SOURCE).not.toContain("匹配档案");
    expect(ROUTE_SOURCE).not.toContain("最对味");
  });

  it("builds fallback tags from the industry taxonomy only", () => {
    const start = ROUTE_SOURCE.indexOf("function buildFallbackTags");
    const end = ROUTE_SOURCE.indexOf("function runCatalogClassification");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = ROUTE_SOURCE.slice(start, end);
    expect(block).not.toContain("archetypeTraits");
    expect(block).not.toContain("traits");
  });

  it("pins the prompt version bumped together with the copy change", () => {
    expect(ROUTE_SOURCE).toContain('REACTION_PROMPT_VERSION = "profession-reaction-v2"');
  });
});
