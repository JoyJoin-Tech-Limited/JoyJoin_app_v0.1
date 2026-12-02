import { describe, expect, it } from "vitest";
import {
  CustomInterestWriteError,
  assertCustomCategoryLimit,
  resolveInterestSelectionsForValidation,
} from "../services/customInterestService";
import { buildCustomInterestTopicId } from "@shared/interests";

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
    throw new Error("expected throw");
  } catch (error) {
    expect(error).toBeInstanceOf(CustomInterestWriteError);
    expect((error as CustomInterestWriteError).code).toBe(code);
  }
}

describe("custom interest server validation", () => {
  it("canonicalizes a taxonomy synonym typed into the custom field", () => {
    const resolved = resolveInterestSelectionsForValidation([
      { topicId: buildCustomInterestTopicId("涮锅")!, label: "涮锅", categoryId: "food" },
    ]);
    expect(resolved).toEqual([{ kind: "taxonomy", topicId: "hotpot", level: 1 }]);
  });

  it("accepts a 1–8 code-point label with a valid category", () => {
    const label = "飞盘";
    const topicId = buildCustomInterestTopicId(label)!;
    const [resolved] = resolveInterestSelectionsForValidation([
      { topicId, label, categoryId: "sports", level: 2 },
    ]);
    expect(resolved).toMatchObject({
      kind: "custom",
      topicId,
      slug: "%E9%A3%9E%E7%9B%98",
      label,
      category: "sports",
      level: 2,
    });
  });

  it("rejects a label longer than 8 code points", () => {
    const label = "一二三四五六七八九";
    const topicId = buildCustomInterestTopicId("飞盘")!;
    expectCode(
      () =>
        resolveInterestSelectionsForValidation([
          { topicId, label, categoryId: "life" },
        ]),
      "CUSTOM_INTEREST_LABEL_INVALID",
    );
  });

  it("rejects a custom topic without a valid category", () => {
    const topicId = buildCustomInterestTopicId("飞盘")!;
    expectCode(
      () =>
        resolveInterestSelectionsForValidation([
          { topicId, label: "飞盘", categoryId: "unknown" },
        ]),
      "CUSTOM_INTEREST_CATEGORY_INVALID",
    );
  });

  it("rejects a topicId that does not match the normalized label", () => {
    expectCode(
      () =>
        resolveInterestSelectionsForValidation([
          { topicId: "custom:tampered", label: "飞盘", categoryId: "sports" },
        ]),
      "CUSTOM_INTEREST_TOPIC_INVALID",
    );
  });

  it("rejects legacy non-taxonomy ids on new writes", () => {
    expectCode(
      () => resolveInterestSelectionsForValidation([{ topicId: "food_hotpot" }]),
      "CUSTOM_INTEREST_NOT_TAXONOMY",
    );
  });

  it("dedupes variants and keeps the highest level", () => {
    const topicId = buildCustomInterestTopicId("飞盘")!;
    const resolved = resolveInterestSelectionsForValidation([
      { topicId, label: "飞盘", categoryId: "sports", level: 1 },
      { topicId, label: " 飞盘 ", categoryId: "sports", level: 3 },
    ]);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]).toMatchObject({ topicId, level: 3 });
  });

  it("caps custom interests at three per category", () => {
    const resolved = ["一", "二", "三", "四"].map((label) => {
      const topicId = buildCustomInterestTopicId(label)!;
      return resolveInterestSelectionsForValidation([
        { topicId, label, categoryId: "life" },
      ])[0];
    });
    expectCode(() => assertCustomCategoryLimit(resolved), "CUSTOM_INTEREST_LIMIT_EXCEEDED");
  });
});
