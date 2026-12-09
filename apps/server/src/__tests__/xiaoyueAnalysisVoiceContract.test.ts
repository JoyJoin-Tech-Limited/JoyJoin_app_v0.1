import { describe, expect, it } from 'vitest';
import { archetypeRegistry } from '@shared/personality/archetypeRegistry';
import { ARCHETYPE_BY_ID } from '@shared/personality/archetypeNames';
import { lintReadingCopy } from '@shared/personality/readingBeats';
import { validateCraft } from '../lib/writingCraftValidator';
import { deriveSocialSnapshot, parseAnalysisResponse, type ArchetypeAnalysisInput, READING_BANNED_SCAFFOLDS } from '../xiaoyueAnalysisService';

/**
 * Lock for the 气场精读 voice.
 *
 * The report's deterministic floor used to be written in a parallel register
 * from the rest of the craft system: four shared scaffolds
 * ("你是那种…的人", "这套方式", "在人群里，你趋向于先…", "…是同一个走向")
 * produced twelve reports with one cadence. Because the model receives the same
 * strings as beat references, it copied them verbatim — the copy readers
 * complained about was not a prompting accident, it was the template showing
 * through.
 *
 * These assertions fail if any of that register comes back, and they hold the
 * floor to the same craft gate as live model output.
 */

const ARCHETYPES = Object.keys(archetypeRegistry);

const SCAFFOLDS = /你是那种|这套方式|按场合调度|同一个走向|在人群里，你趋向于先|情绪价值|你判断.{0,24}看的是/;
const TACTIC_TOKENS = /下次|进局|第一轮|开场|破冰|活动|社交|局/;
const TEMPLATE_FRAMES = /「[^」]{1,12}」不是[^。]{1,24}。是|让你[^。]{1,24}的，是|想动一下的话|^(?:「[^」]{1,12}」)?(?:这名字|这个称呼|这三个字|四个字)|重点不在[^。]{1,24}，?在/m;
// Phrases readers named as "not something a person says". They must not come
// back through either the curated tables or a model that learned them from us.
const RETIRED_PHRASES = /想试的话|想动一下的话|我刚才是|热起来之后/;

function inputFor(archetype: string): ArchetypeAnalysisInput {
  const { traitProfile } = archetypeRegistry[archetype].profile;
  return {
    archetype,
    confidence: 0.9,
    traitScores: {
      affinity: traitProfile.A,
      openness: traitProfile.O,
      conscientiousness: traitProfile.C,
      emotionalStability: traitProfile.E,
      extraversion: traitProfile.X,
      positivity: traitProfile.P,
    },
  };
}

function analysisFor(input: ArchetypeAnalysisInput, archetype = input.archetype): string {
  return parseAnalysisResponse('not-json', { ...input, archetype }).analysis;
}

describe('气场精读 voice contract', () => {
  it.each(ARCHETYPES)('%s reads as eight beats, not one paragraph', (archetype) => {
    const analysis = analysisFor(inputFor(archetype));
    const beats = analysis.split('\n');

    expect(beats).toHaveLength(8);
    expect(analysis.length).toBeLessThanOrEqual(760);
    for (const beat of beats) {
      expect(beat.length).toBeGreaterThan(0);
      expect(beat).toMatch(/。[”"]?$/);
      expect(beat).not.toMatch(SCAFFOLDS);
      expect(beat).not.toMatch(TACTIC_TOKENS);
      expect(beat).not.toMatch(TEMPLATE_FRAMES);
      expect(lintReadingCopy(beat).ok, beat).toBe(true);
    }
  });

  it.each(ARCHETYPES)('%s clears the same craft gate as model output', (archetype) => {
    const diag = validateCraft(analysisFor(inputFor(archetype)), 'reading');

    expect(diag.craftScore, diag.fixableIssues.join(' / ')).toBeGreaterThanOrEqual(80);
    expect(diag.passes).toBe(true);
    expect(diag.pathologizingPhrases).toBe(0);
    expect(diag.bannedWordsFound).toEqual([]);
  });

  it('gives every archetype a different opening image', () => {
    const openings = ARCHETYPES.map((archetype) => analysisFor(inputFor(archetype)).split('\n')[0].slice(0, 8));

    expect(new Set(openings).size).toBe(ARCHETYPES.length);
    // No two archetypes may share a whole beat either: the pages are compared
    // side by side on social platforms.
    for (const field of [0, 1, 2, 3, 4]) {
      const beats = ARCHETYPES.map((archetype) => analysisFor(inputFor(archetype)).split('\n')[field]);
      expect(new Set(beats).size, `beat ${field + 1}`).toBe(ARCHETYPES.length);
    }
  });

  it('keeps every shared state voice-clean for blends and unknown ids', () => {
    // One probe per derived state. Blends and low-confidence results fall back
    // to these tables, so they need the same guarantees as the named readings.
    const probes: Array<[string, ArchetypeAnalysisInput['traitScores']]> = [
      ['灵感破冰型', { affinity: 55, openness: 88, conscientiousness: 55, emotionalStability: 55, extraversion: 76, positivity: 60 }],
      ['低耗观察型', { affinity: 45, openness: 50, conscientiousness: 55, emotionalStability: 55, extraversion: 22, positivity: 45 }],
      ['慢热深聊型', { affinity: 82, openness: 60, conscientiousness: 55, emotionalStability: 55, extraversion: 48, positivity: 50 }],
      ['熟了更有火花型', { affinity: 82, openness: 55, conscientiousness: 50, emotionalStability: 50, extraversion: 62, positivity: 55 }],
      ['稳场推进型', { affinity: 50, openness: 45, conscientiousness: 72, emotionalStability: 72, extraversion: 45, positivity: 55 }],
      ['快热带动型', { affinity: 55, openness: 55, conscientiousness: 45, emotionalStability: 50, extraversion: 95, positivity: 88 }],
      ['局内升温型', { affinity: 55, openness: 55, conscientiousness: 55, emotionalStability: 55, extraversion: 65, positivity: 55 }],
    ];

    for (const [state, traitScores] of probes) {
      const input: ArchetypeAnalysisInput = { archetype: 'threshold-probe', confidence: 0.9, traitScores };
      expect(deriveSocialSnapshot(input).stateLabel, state).toBe(state);

      const analysis = analysisFor(input);
      const diag = validateCraft(analysis, 'reading');
      expect(analysis.split('\n').length, state).toBe(8);
      expect(analysis, state).not.toMatch(SCAFFOLDS);
      expect(analysis, state).not.toMatch(TACTIC_TOKENS);
      expect(analysis, state).not.toMatch(RETIRED_PHRASES);
      expect(analysis, state).not.toMatch(TEMPLATE_FRAMES);
      const lint = lintReadingCopy(analysis);
      expect(lint.ok, `${state}: ${lint.issues.join(', ')}`).toBe(true);
      expect(diag.passes, `${state}: ${diag.fixableIssues.join(' / ')}`).toBe(true);
    }
  });

  it('never asks a person to announce their own temperature', () => {
    // The line readers singled out: it is a manual talking, not a person.
    for (const archetype of ARCHETYPES) {
      expect(analysisFor(inputFor(archetype))).not.toMatch(RETIRED_PHRASES);
    }
  });

  it('penalises every phrase scaffold the prompt forbids', () => {
    // The prompt and the gate read the same list. If one gains an entry the
    // other cannot catch, this fails — that drift is what produced the
    // template-shaped copy in the first place. Structural frames are covered by
    // the reading linter test below.
    for (const scaffold of READING_BANNED_SCAFFOLDS) {
      const diag = validateCraft(`他那天说话很稳。${scaffold}。`, 'reading');
      expect(diag.bannedWordsFound, scaffold).not.toEqual([]);
    }
  });

  it('lints out the shared template frames, including name-correction openers', () => {
    // These frames passed the old gate because they were not phrases: they were
    // sentence shapes. The reading linter now treats the shape itself as residue.
    const samples = [
      '「社牛柯基」不是不怕生。是怕生的时候先把自己递出去。',
      '能让你松下来的，是有人接住你。',
      '想动一下的话，先问一句“你想听我说吗”。',
      '「社牛柯基」这名字，重点不在社牛，在柯基。',
      '「好奇猫头鹰」这个称呼，先别急着往猫头鹰想。',
      '重点不在社牛，在柯基。',
    ];

    for (const sample of samples) {
      const lint = lintReadingCopy(sample);
      expect(lint.ok, sample).toBe(false);
      expect(lint.issues.some((issue) => issue.startsWith('template-pattern:')), sample).toBe(true);
    }
  });

  it.each(ARCHETYPES)('%s opens with the name shown on its card', (archetype) => {
    // Nine of the twelve definitions still carried a V1 name (织网蛛, 开心柯基)
    // after the display names changed, so the first line contradicted the card
    // title the reader had just seen. The current voice addresses the reader
    // first ("你是「X」：…"), so that prefix is allowed — the contract is the
    // canonical name, not the exact bracket position.
    const { nameCn } = ARCHETYPE_BY_ID[archetype];
    expect(nameCn).toBeTruthy();
    const opening = analysisFor(inputFor(archetype)).split('\n')[0];
    expect(opening.startsWith(`「${nameCn}」`) || opening.startsWith(`你是「${nameCn}」`)).toBe(true);
  });

  it.each([
    ['all-high', 82],
    ['all-low', 32],
    ['flat', 50],
  ])('holds the same floor for a %s profile', (_band, score) => {
    // The curated floor branches on profile shape. Every branch still has to
    // read as six beats and pass the gate the model is held to.
    const traitScores: ArchetypeAnalysisInput['traitScores'] = {
      affinity: score,
      openness: score,
      conscientiousness: score,
      emotionalStability: score,
      extraversion: score,
      positivity: score,
    };
    const analysis = analysisFor({ archetype: 'elephant', confidence: 0.9, traitScores });
    const beats = analysis.split('\n');
    const diag = validateCraft(analysis, 'reading');

    expect(beats).toHaveLength(8);
    expect(analysis.length).toBeLessThanOrEqual(760);
    expect(analysis).not.toMatch(SCAFFOLDS);
    expect(analysis).not.toMatch(RETIRED_PHRASES);
    expect(diag.passes, diag.fixableIssues.join(' / ')).toBe(true);
  });
});
