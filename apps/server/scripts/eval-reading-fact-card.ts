/**
 * Small-sample evaluation for the curated-reading fact card.
 *
 * Why this exists: `buildAnalysisPrompt` no longer receives the eight curated
 * prose sentences. It receives a `ReadingFactCard` (facts + constraints per
 * beat). This script measures whether the model can still produce usable
 * eight-beat copy, and how often the known structural templates reappear.
 *
 * It deliberately bypasses `generateXiaoyueAnalysis` (which caches for 1h) and
 * mirrors the production generation path instead:
 *   buildAnalysisPrompt -> DeepSeek -> generateWithCraftQuality -> parseAnalysisResponse
 *
 * Run from the repo root:
 *   npx tsx --tsconfig apps/server/tsconfig.json apps/server/scripts/eval-reading-fact-card.ts
 *
 * Optional:
 *   EVAL_RUNS=3 ...   # runs per archetype (default 2)
 *   EVAL_ARCHETYPES=corgi,owl ...  # comma-separated subset
 *
 * This is an evaluation tool, not a runtime surface. It makes real LLM calls
 * and writes its artifacts under apps/server/scripts/eval-output/.
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

import { archetypeRegistry } from '@shared/personality/archetypeRegistry';
import { lintReadingCopy, READING_TEMPLATE_PATTERNS } from '@shared/personality/readingBeats';
import type { TraitKey } from '@shared/personality/types';

import { getDeepseekClient, getDeepseekModel } from '../src/ai/deepseekClient';
import { generateWithCraftQuality } from '../src/lib/craftQualityGate';
import { XIAOYUE_PERSONA, GENDER_NEUTRAL } from '../src/prompts';
import {
  buildAnalysisPrompt,
  parseAnalysisResponse,
  type ArchetypeAnalysisInput,
} from '../src/xiaoyueAnalysisService';

const RUNS_PER_ARCHETYPE = Number(process.env.EVAL_RUNS ?? 2);
const REQUESTED_ARCHETYPES = process.env.EVAL_ARCHETYPES
  ?.split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const TRAIT_KEYS: Record<TraitKey, keyof ArchetypeAnalysisInput['traitScores']> = {
  A: 'affinity',
  C: 'conscientiousness',
  E: 'emotionalStability',
  O: 'openness',
  X: 'extraversion',
  P: 'positivity',
};

interface RunResult {
  archetype: string;
  run: number;
  fallbackUsed: boolean;
  fallbackReason: string | null;
  craftScore: number;
  craftPassed: boolean;
  exhausted: boolean;
  retries: number;
  unresolvedIssues: string[];
  beatCount: number;
  readingLintOk: boolean;
  readingLintIssues: string[];
  templateHits: string[];
  headline: string;
  analysis: string;
  latencyMs: number;
}

function buildInput(archetype: string): ArchetypeAnalysisInput {
  const record = archetypeRegistry[archetype as keyof typeof archetypeRegistry];
  if (!record) throw new Error(`Unknown archetype: ${archetype}`);

  const top2 = archetype === 'corgi' ? 'rooster' : 'corgi';
  const traitScores = Object.fromEntries(
    (Object.keys(TRAIT_KEYS) as TraitKey[]).map((key) => [
      TRAIT_KEYS[key],
      record.profile.traitProfile[key],
    ])
  ) as ArchetypeAnalysisInput['traitScores'];

  return {
    archetype,
    secondaryArchetype: null,
    topArchetypes: [
      { archetype, score: 88 },
      { archetype: top2, score: 58 },
    ],
    traitScores,
    questionPath: [],
    confidence: 0.82,
  };
}

async function runOnce(input: ArchetypeAnalysisInput, run: number): Promise<RunResult> {
  const startedAt = Date.now();
  const fallback = parseAnalysisResponse('', input);

  const craftResult = await generateWithCraftQuality({
    buildPrompt: () => ({
      system: `${XIAOYUE_PERSONA}\n\n${GENDER_NEUTRAL}`,
      user: buildAnalysisPrompt(input),
    }),
    callLLM: async (systemPrompt, userPrompt) => {
      const response = await getDeepseekClient().chat.completions.create({
        model: getDeepseekModel('flash'),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        reasoning_effort: 'low',
        max_tokens: 2500,
        response_format: { type: 'json_object' },
      });
      return response.choices[0]?.message?.content?.trim() || '';
    },
    parseResult: (rawText: string) => {
      if (!rawText) return null;
      const parsed = parseAnalysisResponse(rawText, input);
      return parsed.meta?.fallbackUsed ? null : parsed;
    },
    context: 'reading',
    extractText: (result: { analysis: string }) => result.analysis,
    maxRetries: 1,
    fallback,
  });

  const result = craftResult.result;
  const analysis = result.analysis ?? '';
  const lint = lintReadingCopy(analysis);
  const templateHits = READING_TEMPLATE_PATTERNS.filter((pattern) =>
    pattern.test(analysis)
  ).map((pattern) => String(pattern));

  return {
    archetype: input.archetype,
    run,
    fallbackUsed: Boolean(result.meta?.fallbackUsed),
    fallbackReason: result.meta?.evaluatorRejectionReason ?? (result.meta?.fallbackUsed ? 'template_fallback' : null),
    craftScore: craftResult.craftScore,
    craftPassed: craftResult.passed,
    exhausted: craftResult.exhausted,
    retries: craftResult.retries,
    unresolvedIssues: craftResult.unresolvedIssues,
    beatCount: result.reading?.beats.length ?? analysis.split('\n').filter(Boolean).length,
    readingLintOk: lint.ok,
    readingLintIssues: lint.issues,
    templateHits,
    headline: result.headline ?? '',
    analysis,
    latencyMs: Date.now() - startedAt,
  };
}

function ratio(numerator: number, denominator: number): string {
  if (denominator === 0) return '—';
  return `${numerator}/${denominator} (${Math.round((numerator / denominator) * 100)}%)`;
}

function markdownEscape(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\n+/g, ' ');
}

function buildMarkdown(runs: RunResult[], startedAt: string, finishedAt: string): string {
  const total = runs.length;
  const fallback = runs.filter((run) => run.fallbackUsed).length;
  const live = runs.filter((run) => !run.fallbackUsed);
  const liveCraftPass = live.filter((run) => run.craftPassed).length;
  const liveEightBeat = live.filter((run) => run.beatCount === 8).length;
  const liveTemplateHit = live.filter((run) => run.templateHits.length > 0).length;
  const avgScore = live.length
    ? Math.round(live.reduce((sum, run) => sum + run.craftScore, 0) / live.length)
    : 0;
  const reasons = new Map<string, number>();
  for (const run of runs) {
    if (!run.fallbackUsed) continue;
    const reason = run.fallbackReason ?? 'unknown';
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }

  const byArchetype = new Map<string, RunResult[]>();
  for (const run of runs) {
    const list = byArchetype.get(run.archetype) ?? [];
    list.push(run);
    byArchetype.set(run.archetype, list);
  }

  const lines: string[] = [
    '# 气场精读结构化事实卡：小样本评估',
    '',
    `- 运行时间：${startedAt} → ${finishedAt}`,
    `- 样本：${byArchetype.size} 个原型 × ${RUNS_PER_ARCHETYPE} 次 = ${total} 次生成`,
    '- 模型：deepseek-flash，temperature 0.7，reasoning_effort low，max_tokens 2500',
    '- 路径：buildAnalysisPrompt（ReadingFactCard）→ generateWithCraftQuality（maxRetries 1）→ parseAnalysisResponse',
    '',
    '## 总览',
    '',
    '| 指标 | 结果 |',
    '|------|------|',
    `| 确定性兜底率 | ${ratio(fallback, total)} |`,
    `| 模型输出 craft 通过率 | ${ratio(liveCraftPass, live.length)} |`,
    `| 模型输出 8 拍完整率 | ${ratio(liveEightBeat, live.length)} |`,
    `| 模型输出命中已知结构模板 | ${ratio(liveTemplateHit, live.length)} |`,
    `| 模型输出平均 craft 分 | ${avgScore} |`,
    `| 模型输出平均延迟 | ${live.length ? Math.round(live.reduce((sum, run) => sum + run.latencyMs, 0) / live.length) : 0} ms |`,
    '',
    '## 分原型',
    '',
    '| 原型 | 样本 | 兜底 | craft 通过 | 8 拍 | 模板命中 | 平均 craft |',
    '|------|------|------|------------|------|----------|------------|',
  ];

  for (const [archetype, list] of byArchetype) {
    const archetypeLive = list.filter((run) => !run.fallbackUsed);
    const archetypePass = archetypeLive.filter((run) => run.craftPassed).length;
    const archetypeEight = archetypeLive.filter((run) => run.beatCount === 8).length;
    const archetypeHit = archetypeLive.filter((run) => run.templateHits.length > 0).length;
    const archetypeAvg = archetypeLive.length
      ? Math.round(archetypeLive.reduce((sum, run) => sum + run.craftScore, 0) / archetypeLive.length)
      : 0;
    lines.push(
      `| ${archetype} | ${list.length} | ${list.filter((run) => run.fallbackUsed).length} | ${archetypePass}/${archetypeLive.length} | ${archetypeEight}/${archetypeLive.length} | ${archetypeHit}/${archetypeLive.length} | ${archetypeAvg} |`
    );
  }

  lines.push('', '## 兜底原因', '');
  if (reasons.size === 0) {
    lines.push('无。');
  } else {
    for (const [reason, count] of reasons) {
      lines.push(`- \`${reason}\`：${count}`);
    }
  }

  lines.push('', '## 样本摘录', '');
  for (const [archetype, list] of byArchetype) {
    lines.push(`### ${archetype}`, '');
    for (const run of list) {
      const status = run.fallbackUsed
        ? `兜底（${run.fallbackReason ?? 'unknown'}）`
        : `模型输出，craft ${run.craftScore}${run.craftPassed ? '，通过' : '，未通过'}`;
      lines.push(`- run ${run.run}：${status}；8 拍=${run.beatCount}；模板命中=${run.templateHits.length}；延迟=${run.latencyMs}ms`);
      lines.push(`  - 标题：${markdownEscape(run.headline || '（空）')}`);
      lines.push(`  - 正文：${markdownEscape(run.analysis.slice(0, 220))}${run.analysis.length > 220 ? '…' : ''}`);
    }
    lines.push('');
  }

  lines.push('## 限制', '', '- 单模型、单温度、单次采样，不能代表线上分布。');
  lines.push('- craft score 和模板命中都是启发式指标，不等于人工质量评分。');
  lines.push('- 兜底率高不一定全是提示词问题，也可能是模型在固定输入下选择了安全模板。');
  lines.push('- 本评估不修改任何生产数据或缓存。');
  lines.push('');

  return lines.join('\n');
}

async function main(): Promise<void> {
  const allArchetypes = Object.keys(archetypeRegistry);
  const archetypes = REQUESTED_ARCHETYPES?.length ? REQUESTED_ARCHETYPES : allArchetypes;
  const unknown = archetypes.filter((archetype) => !archetypeRegistry[archetype as keyof typeof archetypeRegistry]);
  if (unknown.length > 0) {
    throw new Error(`Unknown archetype(s): ${unknown.join(', ')}`);
  }

  const startedAt = new Date().toISOString();
  const runs: RunResult[] = [];

  for (const archetype of archetypes) {
    const input = buildInput(archetype);
    for (let run = 1; run <= RUNS_PER_ARCHETYPE; run++) {
      process.stdout.write(`[eval] ${archetype} run ${run}/${RUNS_PER_ARCHETYPE} ... `);
      try {
        const result = await runOnce(input, run);
        runs.push(result);
        console.log(
          `${result.fallbackUsed ? 'fallback' : 'live'} craft=${result.craftScore} beats=${result.beatCount} templates=${result.templateHits.length}`
        );
      } catch (error) {
        console.log('error');
        runs.push({
          archetype,
          run,
          fallbackUsed: true,
          fallbackReason: 'exception',
          craftScore: 0,
          craftPassed: false,
          exhausted: true,
          retries: 0,
          unresolvedIssues: [error instanceof Error ? error.message : String(error)],
          beatCount: 0,
          readingLintOk: false,
          readingLintIssues: [],
          templateHits: [],
          headline: '',
          analysis: '',
          latencyMs: 0,
        });
      }
    }
  }

  const finishedAt = new Date().toISOString();
  const outputDir = path.resolve(process.cwd(), 'apps/server/scripts/eval-output');
  fs.mkdirSync(outputDir, { recursive: true });
  const stamp = startedAt.replace(/[:.]/g, '-');
  const jsonPath = path.join(outputDir, `reading-fact-card-${stamp}.json`);
  const markdownPath = path.join(outputDir, `reading-fact-card-${stamp}.md`);
  fs.writeFileSync(
    jsonPath,
    JSON.stringify({ startedAt, finishedAt, runsPerArchetype: RUNS_PER_ARCHETYPE, runs }, null, 2)
  );
  fs.writeFileSync(markdownPath, buildMarkdown(runs, startedAt, finishedAt));

  console.log(`\n[eval] wrote ${jsonPath}`);
  console.log(`[eval] wrote ${markdownPath}`);
}

main().catch((error) => {
  console.error('[eval] failed:', error);
  process.exitCode = 1;
});
