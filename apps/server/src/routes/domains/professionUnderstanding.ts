import type { Express, Request } from "express";
import { z } from "zod";
import { getAuthenticatedUserId } from "../../lib/requestAuth";
import { db } from "../../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { getDeepseekClient, getDeepseekModel } from "../../ai/deepseekClient";
import { logger } from "../../lib/logger";
import { classifyIndustryUnified, classifyIndustry } from "../../inference/industryClassifier";
import type { IndustryClassificationResult } from "../../inference/industryClassifier";
import {
  resolveProfessionOccupation,
  OCCUPATION_RESOLUTION_THRESHOLD,
  type ProfessionOccupationResolution,
} from "../../lib/occupationResolution";
import { archetypeRegistry } from "@shared/personality";
import { buildProfessionAsk, type ProfessionAsk } from "../../lib/professionAsk";
import { XIAOYUE_CRAFT_PRINCIPLES } from "../../prompts/craft";
import { buildAIGCMeta, buildFallbackAIMeta, buildLiveAIMeta, type AIResponseMeta } from "@shared/types/aiMeta";
import { moderateGeneratedContent } from "../../lib/aiContentModeration";
import type { AIProvider } from "@shared/types/aiMeta";

const AI_TIMEOUT_MS = 6000;
const REACTION_TIMEOUT_MS = 4000;
const TOTAL_ROUTE_BUDGET_MS = 12000;
// Occupation resolution must never blow the route budget. The deterministic
// exact-match + candidate mapping always completes; only the embedding
// top-up is time-boxed (aborted at OCCUPATION_RESOLUTION_EMBED_BUDGET_MS), so
// a slow/hung embedding degrades to the deterministic result. The outer
// withTimeout is a last-ditch guard: EMPTY is returned only if the
// deterministic computation itself fails.
const OCCUPATION_RESOLUTION_TIMEOUT_MS = 1500;
const OCCUPATION_RESOLUTION_EMBED_BUDGET_MS = 1200;

const EMPTY_OCCUPATION_RESOLUTION: ProfessionOccupationResolution = {
  standardizedOccupationId: null,
  correctionCandidates: { category: [], segment: [], occupation: [] },
};

// Simple in-memory rate limiter: 10 requests per minute per user
const professionRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const PROFESSION_RATE_LIMIT_MAX = 10;
const PROFESSION_RATE_LIMIT_WINDOW_MS = 60_000;

const MAX_RATE_LIMIT_ENTRIES = 2000;
const SHORT_LATIN_PROFESSIONS = new Set([
  "ai",
  "bd",
  "ceo",
  "cfo",
  "cto",
  "dev",
  "hr",
  "it",
  "pm",
  "pr",
  "qa",
  "ui",
  "ux",
]);
const INVALID_PROFESSION_REACTION =
  "我还没看懂这个职业/身份，可以换成「产品经理」「做设计」「学生」「自由职业」这类描述，或者点跳过。";

function checkProfessionRateLimit(userId: string): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now();
  // Periodic cleanup: prune expired entries every ~100 calls to prevent unbounded growth
  if (professionRateLimitMap.size > 200 && Math.random() < 0.1) {
    for (const [key, entry] of professionRateLimitMap) {
      if (now >= entry.resetAt) professionRateLimitMap.delete(key);
    }
  }
  // Hard cap: LRU eviction when map is full and user is new
  if (professionRateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES && !professionRateLimitMap.has(userId)) {
    const firstKey = professionRateLimitMap.keys().next().value;
    if (firstKey) professionRateLimitMap.delete(firstKey);
  }
  const entry = professionRateLimitMap.get(userId);
  if (!entry || now >= entry.resetAt) {
    professionRateLimitMap.set(userId, { count: 1, resetAt: now + PROFESSION_RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }
  if (entry.count >= PROFESSION_RATE_LIMIT_MAX) {
    return { allowed: false, retryAfterMs: entry.resetAt - now };
  }
  entry.count++;
  return { allowed: true };
}

function isMeaningfulProfessionDescription(input: string): boolean {
  const normalized = input.trim().replace(/\s+/g, " ");
  if (!normalized) return false;

  const compact = normalized.replace(/\s+/g, "");
  if (![...compact].some((char) => /[A-Za-z\u3400-\u9FFF]/.test(char))) return false;
  if (compact.length >= 2 && [...compact].every((char) => char === compact[0])) return false;

  const cjkCount = [...compact].filter((char) => /[\u3400-\u9FFF]/.test(char)).length;
  if (cjkCount > 0) return cjkCount >= 2;

  const latinCompact = compact.toLowerCase().replace(/[^a-z]/g, "");
  if (SHORT_LATIN_PROFESSIONS.has(latinCompact)) return true;

  const latinCount = [...compact].filter((char) => /[A-Za-z]/.test(char)).length;
  if (latinCount < 3) return false;
  if (!normalized.includes(" ") && latinCount <= 3) return false;
  if (/^[bcdfghjklmnpqrstvwxyz]{3,}$/i.test(latinCompact)) return false;

  return true;
}

function requireAuth(req: Request, res: any, next: any) {
  if (!getAuthenticatedUserId(req)) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
}

const understandProfessionSchema = z.object({
  description: z.string().min(1, "Description is required").max(100),
});

interface UnderstandProfessionResponse {
  reaction: string;
  reactionHint: string;
  displayTags: string[];
  classification: {
    category: { id: string; label: string } | null;
    segment: { id: string; label: string } | null;
    niche: { id: string; label: string } | null;
    standardizedOccupationId: string | null;
  };
  source: "seed" | "ontology" | "ai" | "fallback" | "fuzzy";
  confidence: number;
  /**
   * Inline correction chips for the result card ladder. Populated from the
   * classifier's existing `generateCandidates()` output, with the occupation
   * group topped up from the occupation vector index. Omitted when empty.
   */
  correctionCandidates?: {
    category: Array<{ id: string; label: string }>;
    segment: Array<{ id: string; label: string }>;
    occupation: Array<{ id: string; label: string }>;
  };
  /**
   * Evidence-triggered clarifying question asked BEFORE the result card is
   * revealed. Present only when a role/domain word was recognised and the
   * shortlist actually disambiguates something (see lib/professionAsk.ts).
   * When present, `reactionHint` is suppressed — one question per turn.
   */
  ask?: ProfessionAsk;
  archetypeContext?: {
    primaryArchetype: string | null;
    traits: string[];
  };
  /** Standard AI observability metadata with AIGC compliance flags. */
  meta: AIResponseMeta;
}

/**
 * Determines whether to ask a clarifying question.
 * - Confidence >= 0.85 or non-AI source → no follow-up, return empty string
 * - Low confidence AI match → generate ONE warm clarifying question via LLM
 * - Timeout or LLM failure → return empty string (graceful degradation)
 */
async function buildReactionHint(
  rawText: string,
  classification: IndustryClassificationResult,
  confidence: number,
  source: string,
  signal?: AbortSignal
): Promise<string> {
  // High confidence or non-AI source → skip follow-up entirely
  if (confidence >= 0.85 || source !== "ai") {
    return "";
  }

  // Low confidence AI match → generate ONE warm clarifying question
  try {
    return await generateClarifyingQuestion(rawText, classification, confidence, signal);
  } catch {
    return "";
  }
}

/**
 * Generates a single warm, Xiaoyue-personality clarifying question when
 * the AI classification confidence is below threshold.
 * Uses DeepSeek Flash with 1500ms timeout.
 */
async function generateClarifyingQuestion(
  rawText: string,
  classification: IndustryClassificationResult,
  confidence: number,
  signal?: AbortSignal
): Promise<string> {
  const classificationContext = classification.niche
    ? `${classification.niche.label}（${classification.segment?.label} → ${classification.category?.label}）`
    : classification.segment
      ? `${classification.segment.label}（${classification.category?.label}）`
      : classification.category?.label ?? "未知行业";

  const prompt = `你是温暖有趣的社交App助手"悦仔"。用户说TA的职业是"${rawText}"。

系统初步判断：${classificationContext}
但系统对这个判断只有 ${Math.round(confidence * 100)}% 的把握，不够确定。

请帮悦仔问用户一个**简短的、温暖的澄清问题**（不超过20字），帮助确认TA的真实职业方向。

要求：
- 问题要像朋友聊天，不要像面试官
- 问题必须**从不包含用户的原话**，不能重复"${rawText}"中的任何内容
- 只能问1个问题，不要多问
- 不要出现emoji
- 结尾只用一个问号
- 语言要有画面感，不要太抽象

${XIAOYUE_CRAFT_PRINCIPLES}

请直接输出问题文本，不要加任何解释或JSON格式。`;

  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), 1500);

  // Link caller's signal to local abort controller for cancellation propagation
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      return "";
    }
    signal.addEventListener("abort", () => {
      abortController.abort();
      clearTimeout(timeoutId);
    }, { once: true });
  }

  try {
    const client = getDeepseekClient();
    const model = getDeepseekModel("flash");

    const response = await client.chat.completions.create(
      {
        model,
        messages: [
          {
            role: "system",
            content: "你是温暖有趣的小助手悦仔。请直接输出一个简短的澄清问题，不要加引号或额外解释。",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 100,
      },
      abortController.signal ? { signal: abortController.signal } : undefined
    );

    clearTimeout(timeoutId);

    const content = response.choices[0]?.message?.content?.trim() ?? "";
    if (!content) return "";

    // Sanitize: remove emoji, strip wrapping quotes, clamp length
    const sanitized = content
      .replace(/[\u{1F600}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, "")
      .replace(/^["'「\u300E]|["'」\u300F]$/g, "")
      .trim()
      .slice(0, 25);

    logger.info("Clarifying question generated", {
      promptVersion: CLARIFYING_QUESTION_PROMPT_VERSION,
      questionLength: sanitized.length,
    });

    return sanitized;
  } catch (error) {
    clearTimeout(timeoutId);
    logger.warn("Clarifying question generation failed, skipping follow-up", {
      error: error instanceof Error ? error.message : String(error),
      promptVersion: CLARIFYING_QUESTION_PROMPT_VERSION,
    });
    return "";
  }
}

const REACTION_PROMPT_VERSION = "profession-reaction-v2";
const CLARIFYING_QUESTION_PROMPT_VERSION = "profession-clarify-v1";

interface ArchetypeTraitContext {
  primaryArchetype: string | null;
  traits: string[];
}

async function getArchetypeContext(userId: string): Promise<ArchetypeTraitContext> {
  try {
    const [userRow] = await db
      .select({ primaryArchetype: users.primaryArchetype, secondaryArchetype: users.secondaryArchetype })
      .from(users)
      .where(eq(users.id, userId));

    if (!userRow?.primaryArchetype) {
      return { primaryArchetype: null, traits: [] };
    }

    const traits = archetypeRegistry[userRow.primaryArchetype]?.narrative?.traits ?? [];
    return {
      primaryArchetype: userRow.primaryArchetype,
      traits,
    };
  } catch {
    return { primaryArchetype: null, traits: [] };
  }
}

async function generateAIReaction(
  rawText: string,
  classification: IndustryClassificationResult,
  signal?: AbortSignal
): Promise<{ reaction: string; displayTags: string[]; fallbackUsed: boolean }> {
  // D1/D4 (profession-persona spec): profession must never be turned into a
  // personality or social-outcome claim. The archetype traits are deliberately
  // NOT passed here — the reaction acknowledges the classification only.
  const classificationContext = classification.niche
    ? `行业细分：${classification.niche.label}（${classification.segment.label} → ${classification.category.label}）`
    : classification.segment
      ? `行业细分：${classification.segment.label}（${classification.category.label}）`
      : `行业大致领域：${classification.category.label}`;

  const prompt = `你是一个温暖、有趣的社交App助手角色，叫做"悦仔"。你正在和一位新用户聊天，用户刚刚告诉你TA的职业是"${rawText}"。

系统分析后认为：${classificationContext}

请做两件事：

1. 写一段30-60字的回复。要求：
   - 用一句话复述你听到的职业方向，让用户确认归类是否正确
   - 只用事实性表述（职业/职能/行业），不要评价用户的人格
   - 不预测TA在任何场合的表现，不说"吃香/适合/一定会/大概率/在局里"这类话
   - 不要提及社交人格、性格类型或匹配结果
   - 语言自然、温暖，不要出现emoji

2. 生成3-5个"印象标签"（中文，2-6个字）。标签必须是行业、职能或工作内容词（例如：并购顾问、一级市场、尽调），不得是性格词（例如：稳重、外向、靠谱）。

请以JSON格式返回：
{
  "reaction": "你的回复",
  "displayTags": ["标签1", "标签2", "标签3"]
}`;

  try {
    const client = getDeepseekClient();
    const model = getDeepseekModel("flash");

    const response = await client.chat.completions.create(
      {
        model,
        messages: [
          {
            role: "system",
            content: "你是一个温暖有趣的社交App助手。请严格以JSON格式回复，不要添加额外的解释。",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.8,
        max_tokens: 500,
        response_format: { type: "json_object" },
      },
      signal ? { signal } : undefined
    );

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty AI response");
    }

    const parsed = JSON.parse(content);
    // Fail-closed AIGC attribution: if EITHER the reaction text or the tags
    // fell back to deterministic copy, the response must not claim
    // "AI-generated". Partial fallback still counts as fallback.
    const reactionIsAi = typeof parsed.reaction === "string";
    const tagsAreAi = Array.isArray(parsed.displayTags);
    return {
      reaction: reactionIsAi ? parsed.reaction : buildFallbackReaction(rawText, classification),
      displayTags: tagsAreAi ? parsed.displayTags.slice(0, 5) : buildFallbackTags(classification),
      fallbackUsed: !reactionIsAi || !tagsAreAi,
    };
  } catch (error) {
    logger.warn("AI reaction generation failed, using fallback", {
      error: error instanceof Error ? error.message : String(error),
      promptVersion: REACTION_PROMPT_VERSION,
    });
      return {
        reaction: buildFallbackReaction(rawText, classification),
        displayTags: buildFallbackTags(classification),
        fallbackUsed: true,
      };
  }
}

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  context: string,
  abortController?: AbortController
): Promise<T> {
  let timer: NodeJS.Timeout | null = null;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => {
      abortController?.abort();
      reject(new Error(`${context} timeout after ${ms}ms`));
    }, ms);
  });
  return Promise.race([
    promise.finally(() => { if (timer) clearTimeout(timer); }),
    timeoutPromise,
  ]);
}

function buildFallbackReaction(
  rawText: string,
  classification: IndustryClassificationResult
): string {
  const label = classification.niche?.label
    || classification.segment?.label
    || classification.category?.label
    || null;

  // D1: acknowledge only. No archetype traits, no "吃香", no social forecast.
  return label
    ? `「${rawText.trim()}」收到，我先按${label}记下来，你看看归类对不对。`
    : `「${rawText.trim()}」收到，我先记下来，等下再对一下类别和细分。`;
}

function buildFallbackTags(classification: IndustryClassificationResult): string[] {
  const tags: string[] = [];
  if (classification.niche?.label) tags.push(classification.niche.label);
  if (classification.segment?.label && !tags.includes(classification.segment.label)) tags.push(classification.segment.label);
  if (classification.category?.label && !tags.includes(classification.category.label)) tags.push(classification.category.label);
  return tags.slice(0, 5);
}

async function runCatalogClassification(description: string): Promise<{
  result: IndustryClassificationResult | null;
  source: "seed" | "ontology" | "fuzzy";
}> {
  const result = await classifyIndustryUnified({
    description,
    context: { source: "manual_input" },
  });

  if (result.source !== "ai") {
    return { result, source: result.source as "seed" | "ontology" | "fuzzy" };
  }

  return { result: null, source: "fuzzy" };
}

async function runAIClassification(
  description: string
): Promise<IndustryClassificationResult | null> {
  try {
    const result = await classifyIndustry(description);

    if (result.source === "ai") {
      return result;
    }
    return null;
  } catch (error) {
    logger.warn("AI classification failed in understand-profession", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

interface BestClassification {
  classification: IndustryClassificationResult;
  source: UnderstandProfessionResponse["source"];
}

function pickBestClassification(
  catalog: IndustryClassificationResult | null,
  aiResult: IndustryClassificationResult | null
): BestClassification {
  const catalogConf = catalog?.confidence ?? 0;
  const aiConf = aiResult?.confidence ?? 0;

  if (!catalog && !aiResult) {
    return {
      classification: {
        category: { id: "life_services", label: "生活服务" },
        segment: { id: "general", label: "通用" },
        confidence: 0.3,
        source: "fallback",
        processingTimeMs: 0,
        rawInput: "",
        normalizedInput: "",
        reasoning: "无法分类",
      },
      source: "fallback",
    };
  }

  if (catalog && aiResult) {
    if (catalogConf >= aiConf + 0.05) {
      return { classification: catalog, source: catalog.source };
    }
    if (aiConf >= catalogConf + 0.05) {
      return { classification: aiResult, source: "ai" };
    }
    return { classification: catalog, source: catalog.source };
  }

  if (catalog) {
    return { classification: catalog, source: catalog.source };
  }

  return { classification: aiResult!, source: "ai" };
}

export function registerProfessionUnderstandingRoutes(app: Express): void {
  app.post("/api/inference/understand-profession", requireAuth, async (req: Request, res) => {
    const startTime = Date.now();

    try {
      const parseResult = understandProfessionSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({
          error: "Invalid request",
          details: parseResult.error.flatten(),
        });
      }

      const { description } = parseResult.data;
      const userId = getAuthenticatedUserId(req) as string;

      if (!isMeaningfulProfessionDescription(description)) {
        logger.info("[understand-profession] Rejected low-information input", {
          userId,
          inputLength: description.trim().length,
        });
        return res.json({
          reaction: INVALID_PROFESSION_REACTION,
          reactionHint: "",
          displayTags: [],
          classification: {
            category: null,
            segment: null,
            niche: null,
            standardizedOccupationId: null,
          },
          source: "fallback",
          confidence: 0,
          meta: {
            ...buildFallbackAIMeta('invalid_input', REACTION_PROMPT_VERSION),
            aigc: buildAIGCMeta({ fallbackUsed: true, labelType: 'ai-assisted' }),
          },
        } satisfies UnderstandProfessionResponse);
      }

      const rateLimit = checkProfessionRateLimit(userId);
      if (!rateLimit.allowed) {
        logger.warn("[understand-profession] Rate limit exceeded", { userId });
        return res.status(429).json({
          error: "Too many requests",
          retryAfterMs: rateLimit.retryAfterMs,
        });
      }

      const archetypeContext = await getArchetypeContext(userId);

      let classificationTimer: NodeJS.Timeout | null = null;
      const classificationTimeout = new Promise<null>((resolve) => {
        classificationTimer = setTimeout(() => resolve(null), AI_TIMEOUT_MS);
      });

      const classificationPromise = (async () => {
        const [cat, ai] = await Promise.all([
          runCatalogClassification(description).catch(
            () => ({ result: null, source: "fuzzy" as const })
          ),
          runAIClassification(description).catch(() => null),
        ]);
        return { catalogResult: cat, aiResult: ai };
      })();

      const result = await Promise.race([classificationPromise, classificationTimeout]);
      if (classificationTimer) clearTimeout(classificationTimer);
      const classificationTimedOut = result === null;

      const catalogResult = result?.catalogResult ?? { result: null, source: "fuzzy" as const };
      const aiResult = result?.aiResult ?? null;

      const { classification, source } = pickBestClassification(
        catalogResult.result,
        aiResult
      );

      // Kick off deterministic occupation resolution in parallel with reaction
      // generation. The embedding top-up inside is bounded by
      // OCCUPATION_RESOLUTION_EMBED_BUDGET_MS (< the outer bound) and aborts
      // to the deterministic result on timeout, so the outer catch below only
      // fires when the deterministic computation itself fails.
      const occupationResolutionPromise = withTimeout(
        resolveProfessionOccupation(description, classification, {
          embeddingTimeoutMs: OCCUPATION_RESOLUTION_EMBED_BUDGET_MS,
        }),
        OCCUPATION_RESOLUTION_TIMEOUT_MS,
        "Occupation resolution"
      ).catch(() => EMPTY_OCCUPATION_RESOLUTION);

      // Budget-aware reaction generation:
      // - If classification already timed out, skip AI and use deterministic fallback
      //   so the client receives a fast response instead of cascading delays.
      // - Otherwise cap reaction LLM latency with REACTION_TIMEOUT_MS to stay inside
      //   the overall route budget.
      const elapsedMs = Date.now() - startTime;
      const reactionBudgetMs = Math.max(
        2000,
        Math.min(REACTION_TIMEOUT_MS, TOTAL_ROUTE_BUDGET_MS - elapsedMs - 500)
      );

      let reaction: string;
      let displayTags: string[];
      let reactionFallbackUsed = false;
      let reactionProvider: AIProvider = 'deepseek';
      if (classificationTimedOut || reactionBudgetMs <= 2000) {
        logger.info("[understand-profession] Skipping AI reaction due to budget", {
          classificationTimedOut,
          elapsedMs,
          reactionBudgetMs,
        });
        reaction = buildFallbackReaction(description, classification);
        displayTags = buildFallbackTags(classification);
        reactionFallbackUsed = true;
        reactionProvider = null;
      } else {
        const reactionAbort = new AbortController();
        try {
          const aiReaction = await withTimeout(
            generateAIReaction(description, classification, reactionAbort.signal),
            reactionBudgetMs,
            "AI reaction",
            reactionAbort
          );
          reaction = aiReaction.reaction;
          displayTags = aiReaction.displayTags;
          if (aiReaction.fallbackUsed) {
            // generateAIReaction resolved, but its content is deterministic
            // fallback (internal LLM/parse failure). Fail closed so the AIGC
            // label is not shown on non-AI content.
            reactionFallbackUsed = true;
            reactionProvider = null;
          }
        } catch (timeoutError) {
          logger.warn("[understand-profession] Reaction generation timed out, using fallback", {
            elapsedMs,
            reactionBudgetMs,
            error: timeoutError instanceof Error ? timeoutError.message : String(timeoutError),
          });
          reaction = buildFallbackReaction(description, classification);
          displayTags = buildFallbackTags(classification);
          reactionFallbackUsed = true;
          reactionProvider = null;
        }
      }

      const reactionHint = await buildReactionHint(
        description,
        classification,
        classification.confidence,
        source
      );

      // Post-generation content safety moderation on AI-generated reaction and hint.
      const moderation = moderateGeneratedContent(
        [
          { field: 'reaction', text: reaction },
          { field: 'reactionHint', text: reactionHint },
        ],
        {
          domain: 'profession_understanding',
          feature: 'understandProfession',
          provider: reactionProvider,
          latencyMs: Date.now() - startTime,
          promptVersion: REACTION_PROMPT_VERSION,
          enforceReviewVocab: true,
        }
      );

      if (!moderation.safe) {
        logger.warn('[understand-profession] Content safety moderation failed, using fallback reaction', {
          field: moderation.field,
        });
        reaction = buildFallbackReaction(description, classification);
        displayTags = buildFallbackTags(classification);
        reactionFallbackUsed = true;
        reactionProvider = null;
      }

      let finalHint = (!moderation.safe || reactionFallbackUsed) ? '' : reactionHint;

      const resolved = await occupationResolutionPromise;
      // Ask only when a role/domain word was actually heard. Deterministic and
      // synchronous: it can never blow the route budget, and it must be
      // computed before `reactionHint` so the two never co-occur.
      const ask = buildProfessionAsk(description, resolved.standardizedOccupationId);
      if (ask) finalHint = '';
      const hasCorrectionCandidates =
        resolved.correctionCandidates.category.length > 0 ||
        resolved.correctionCandidates.segment.length > 0 ||
        resolved.correctionCandidates.occupation.length > 0;

      const response: UnderstandProfessionResponse = {
        reaction,
        reactionHint: finalHint,
        displayTags,
        classification: {
          category: classification.category
            ? { id: classification.category.id, label: classification.category.label }
            : null,
          segment: classification.segment
            ? { id: classification.segment.id, label: classification.segment.label }
            : null,
          niche: classification.niche
            ? { id: classification.niche.id, label: classification.niche.label }
            : null,
          // Canonical OCCUPATIONS[].id (or null) — intentionally NOT
          // classification.niche.id. See lib/occupationResolution.ts.
          standardizedOccupationId: resolved.standardizedOccupationId,
        },
        ...(hasCorrectionCandidates ? { correctionCandidates: resolved.correctionCandidates } : {}),
        ...(ask ? { ask } : {}),
        source,
        confidence: classification.confidence,
        archetypeContext: {
          primaryArchetype: archetypeContext.primaryArchetype,
          traits: archetypeContext.traits,
        },
        meta: reactionFallbackUsed
          ? {
              ...buildFallbackAIMeta('content_safety_or_budget', REACTION_PROMPT_VERSION),
              aigc: buildAIGCMeta({ fallbackUsed: true, labelType: 'ai-assisted' }),
            }
          : {
              ...buildLiveAIMeta('deepseek', REACTION_PROMPT_VERSION),
              aigc: buildAIGCMeta({ fallbackUsed: false, labelType: 'ai-assisted' }),
            },
      };

      logger.info("[understand-profession] Classification complete", {
        rawInput: description.substring(0, 10) + "...",
        source,
        confidence: classification.confidence,
        hadFollowUp: reactionHint !== "",
        processingTimeMs: Date.now() - startTime,
        hasArchetype: archetypeContext.primaryArchetype !== null,
        hasStandardizedOccupationId: resolved.standardizedOccupationId !== null,
        askCandidateCount: ask ? ask.candidates.length : 0,
        occupationResolutionThreshold: OCCUPATION_RESOLUTION_THRESHOLD,
        correctionCandidateCounts: {
          category: resolved.correctionCandidates.category.length,
          segment: resolved.correctionCandidates.segment.length,
          occupation: resolved.correctionCandidates.occupation.length,
        },
      });

      res.json(response);
    } catch (error) {
      logger.error("Failed to understand profession", {
        error: error instanceof Error ? error.message : String(error),
        processingTimeMs: Date.now() - startTime,
      });
      res.status(500).json({ error: "Failed to process profession input" });
    }
  });
}
