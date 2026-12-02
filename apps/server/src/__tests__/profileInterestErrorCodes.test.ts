import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { getErrorMessage } from "@shared/copy/errorBaselines";

const TSX = path.dirname(fileURLToPath(import.meta.url));
const PROFILE_ROUTE = path.resolve(TSX, "../routes/domains/profile.ts");
const RATE_LIMITER = path.resolve(TSX, "../rateLimiter.ts");
const CUSTOM_SERVICE = path.resolve(TSX, "../services/customInterestService.ts");
const source = readFileSync(PROFILE_ROUTE, "utf8");
const serviceSource = readFileSync(CUSTOM_SERVICE, "utf8");
const limiterSource = readFileSync(RATE_LIMITER, "utf8");

const PROFILE_CODES = [
  "INVALID_INTERESTS_PAYLOAD",
  "MINIMUM_INTERESTS_REQUIRED",
  "CUSTOM_INTEREST_LABEL_INVALID",
  "CUSTOM_INTEREST_CATEGORY_INVALID",
  "CUSTOM_INTEREST_LIMIT_EXCEEDED",
  "CUSTOM_INTEREST_TOPIC_INVALID",
  "CUSTOM_INTEREST_NOT_TAXONOMY",
  "CUSTOM_INTEREST_UNAVAILABLE",
  "CUSTOM_INTERESTS_SAVE_FAILED",
] as const;

describe("profile interest error codes", () => {
  it("has a user-facing Chinese template for every profile interest code", () => {
    for (const code of PROFILE_CODES) {
      const message = getErrorMessage(code);
      expect(message, code).not.toBe("出了点问题，稍后再试");
      expect(message, code).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it("wires the rate-limit code through the custom-interest limiter", () => {
    expect(limiterSource).toContain("CUSTOM_INTEREST_RATE_LIMITED");
    expect(getErrorMessage("CUSTOM_INTEREST_RATE_LIMITED")).toMatch(/[\u4e00-\u9fff]/);
  });

  it("keeps the route and service from returning uncoded interest failures", () => {
    expect(source).toContain("INVALID_INTERESTS_PAYLOAD");
    expect(source).toContain("CUSTOM_INTERESTS_SAVE_FAILED");
    expect(source).toContain("saveUserInterests");
    for (const code of PROFILE_CODES) {
      if (code === "INVALID_INTERESTS_PAYLOAD" || code === "CUSTOM_INTERESTS_SAVE_FAILED") continue;
      expect(serviceSource, code).toContain(code);
    }
  });
});
