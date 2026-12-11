/**
 * Global audit of the copy the reading can print for every archetype.
 *
 * The 2026-12-11 reader report ("差的就是那一步") was not a one-off wording bug:
 * the model wrote a field nobody gated, and the same freedom applied to every
 * archetype and every secondary blend. This suite walks the full 12 × 11 matrix
 * through the curated floor and the prompt, so a rhetorical footer cannot come
 * back for another archetype unnoticed.
 */
import { describe, expect, it } from 'vitest';

import { getAllArchetypeIds, getArchetype } from '@shared/personality/archetypeRegistry';
import { lintReadingCopy, lintReportCopy } from '@shared/personality/readingBeats';

import {
  type ArchetypeAnalysisInput,
  buildAnalysisPrompt,
  parseAnalysisResponse,
} from '../xiaoyueAnalysisService';

const traitScores = {
  affinity: 0.62,
  openness: 0.48,
  conscientiousness: 0.55,
  emotionalStability: 0.51,
  extraversion: 0.44,
  positivity: 0.58,
};

const buildInput = (
  archetype: string,
  secondaryArchetype?: string
): ArchetypeAnalysisInput => ({
  archetype,
  confidence: 0.8,
  secondaryArchetype: secondaryArchetype ?? null,
  traitScores,
});

const nameOf = (id: string) => getArchetype(id)?.name ?? id;

const expectClean = (field: string, text: string, archetype: string) => {
  const lint =
    field === 'analysis'
      ? lintReadingCopy(text)
      : lintReportCopy(text, { requireTerminalStop: field === 'whyThisFits' });
  expect(lint.issues, `${archetype} ${field}: ${text}`).toEqual([]);
};

describe('curated copy audit', () => {
  const ids = getAllArchetypeIds();

  it('covers every archetype', () => {
    expect(ids.length).toBe(12);
  });

  it.each(ids)('passes every field for %s at each confidence band', (archetype) => {
    for (const confidence of [0.4, 0.7, 0.8]) {
      const fallback = parseAnalysisResponse('not-json', { ...buildInput(archetype), confidence });
      const label = `${nameOf(archetype)}@${confidence}`;

      expectClean('analysis', fallback.analysis, label);
      expectClean('whyThisFits', fallback.whyThisFits, label);
      expectClean('blendLine', fallback.blendLine, label);
      expectClean('headline', fallback.headline, label);
      expectClean('socialRole', fallback.socialRole, label);
      expectClean('bestScene', fallback.bestScene, label);
      expectClean('microAction', fallback.microAction, label);
      expectClean('shareLine', fallback.shareLine, label);
      for (const tag of fallback.expressionTags) {
        expectClean('expressionTags', tag, label);
      }
    }
  });
});

describe('blend matrix audit', () => {
  const ids = getAllArchetypeIds();
  const pairs = ids.flatMap((primary) =>
    ids.filter((other) => other !== primary).map((secondary) => [primary, secondary] as const)
  );

  it('covers 12 × 11 primary/secondary combinations', () => {
    expect(pairs.length).toBe(132);
  });

  it.each(pairs)('keeps %s + %s free of comparison rhetoric', (primary, secondary) => {
    const fallback = parseAnalysisResponse('not-json', buildInput(primary, secondary));
    const label = `${nameOf(primary)}/${nameOf(secondary)}`;

    expectClean('blendLine', fallback.blendLine, label);
    expectClean('whyThisFits', fallback.whyThisFits, label);
    expect(fallback.blendLine).not.toMatch(/差的就是那一步|之间[，,]?\s*差的?是/);
  });
});

describe('prompt contract', () => {
  it('no longer asks the model for a blend line', () => {
    const prompt = buildAnalysisPrompt(buildInput('corgi', 'elephant'));
    expect(prompt).not.toContain('"blendLine"');
    expect(prompt).toContain('尾行由系统按事实卡生成');
  });
});

describe('model copy gate', () => {
  const analysis = [
    '你进到陌生局里，通常会比自己想的更快把气氛带松。',
    '别人先记住的不是你有多吵，而是你让场子更好接近。',
    '你更适合有接话空间的小局。',
    '你会先抛一个轻松问题，再接住第一个回应你的人。',
    '你不怕冷场，怕的是大家都客气。',
    '有人接话，你会把话题再往前推一步。',
    '你热得快，但也会看谁还没进来。',
    '散场时你已经约好了下一顿。',
  ].join('\n');

  it('replaces every field that carries the reported rhetoric', () => {
    const input = buildInput('corgi', 'elephant');
    const fallback = parseAnalysisResponse('not-json', input);
    const bad = '考拉和大象之间，差的就是那一步。';
    const badHeadline = '差的就是那一步，这次更偏这一边。';
    const badWhy =
      '考拉和大象之间，差的就是那一步：一个先听，一个先扛。这句说的是两种相处方式。';
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: badHeadline,
        analysis,
        socialRole: bad,
        bestScene: bad,
        microAction: bad,
        shareLine: bad,
        whyThisFits: badWhy,
        blendLine: badWhy,
        expressionTags: ['差的就是那一步', '热场但不压人', '适合多人热场'],
      }),
      input
    );

    expect(parsed.analysis).toBe(analysis);
    expect(parsed.headline).toBe(fallback.headline);
    expect(parsed.socialRole).toBe(fallback.socialRole);
    expect(parsed.bestScene).toBe(fallback.bestScene);
    expect(parsed.microAction).toBe(fallback.microAction);
    expect(parsed.shareLine).toBe(fallback.shareLine);
    expect(parsed.whyThisFits).toBe(fallback.whyThisFits);
    expect(parsed.expressionTags).toEqual(fallback.expressionTags);
    expect(parsed.blendLine).toBe(fallback.blendLine);
  });
});
