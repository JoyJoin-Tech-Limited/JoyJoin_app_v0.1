import { describe, it, expect } from "vitest";
import { INDUSTRY_SOURCE } from "@shared/industrySource";
import { buildFullProfileUpdate } from "../repositories/usersRepo";

/**
 * 「纠错即终态」的服务端一半：`industry_source = 'user'` 之后，任何自动改写都不得
 * 覆盖用户自己选的行业/职业。
 *
 * 这张表锁的是**它怎么被保护**，而不是保护了什么：
 * 1. 自动写入（onboarding 重新描述、后台回填）必须变成 SQL CAS，不是直接赋值；
 * 2. 用户主动写入（`industrySource === 'user'`）必须原样放行，否则用户永远改不回来；
 * 3. 非行业字段不受影响（守卫不能顺手冻结整个档案）。
 */
function isSqlFragment(value: unknown): boolean {
  return typeof value === "object" && value !== null && "queryChunks" in value;
}

describe("buildFullProfileUpdate · industry preservation guard", () => {
  it("turns every industry column into a SQL CAS when the write is automatic", () => {
    const update = buildFullProfileUpdate({
      bio: null,
      occupationId: "做具身智能的",
      industryCategory: "tech",
      industryCategoryLabel: "科技互联网",
      industrySegmentNew: "ai_ml",
      industryNiche: "ml_engineer",
      industryNicheLabel: "机器学习工程师",
      industrySource: INDUSTRY_SOURCE.ai,
    });

    for (const key of [
      "industryCategory",
      "industryCategoryLabel",
      "industrySegmentNew",
      "industryNiche",
      "industryNicheLabel",
    ]) {
      expect(isSqlFragment(update[key]), `${key} must be guarded`).toBe(true);
    }
    expect(update.industrySource).toBeDefined();
    expect(isSqlFragment(update.industrySource)).toBe(true);
  });

  it("leaves non-industry columns alone — the guard must not freeze the profile", () => {
    const update = buildFullProfileUpdate({
      bio: null,
      displayName: "小明",
      lifeStage: "working",
      industryCategory: "tech",
      industrySource: INDUSTRY_SOURCE.ontology,
    });

    expect(update.displayName).toBe("小明");
    expect(update.lifeStage).toBe("working");
    expect(isSqlFragment(update.displayName)).toBe(false);
  });

  it("passes the whole block through when the user is the author", () => {
    const update = buildFullProfileUpdate({
      bio: null,
      industryCategory: "tech",
      industryNiche: "robotics_engineer",
      industrySource: INDUSTRY_SOURCE.user,
    });

    expect(update.industryCategory).toBe("tech");
    expect(update.industryNiche).toBe("robotics_engineer");
    expect(update.industrySource).toBe(INDUSTRY_SOURCE.user);
    expect(isSqlFragment(update.industryCategory)).toBe(false);
  });

  it("does not invent columns that were not in the payload", () => {
    const update = buildFullProfileUpdate({
      bio: null,
      displayName: "小明",
      industrySource: INDUSTRY_SOURCE.ai,
    });

    expect("industryCategory" in update).toBe(false);
    expect("industryRawInput" in update).toBe(false);
  });

  it("adds updatedAt on every call", () => {
    const update = buildFullProfileUpdate({ bio: null, displayName: "小明" });
    expect(update.updatedAt).toBeInstanceOf(Date);
  });
});
