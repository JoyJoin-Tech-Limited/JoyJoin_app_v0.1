import { describe, expect, it } from 'vitest';
import { archetypeRegistry } from '@shared/personality/archetypeRegistry';
import { READING_BEAT_ORDER, lintReadingCopy } from '@shared/personality/readingBeats';
import { deriveSocialSnapshot, type ArchetypeAnalysisInput } from '../xiaoyueAnalysisService';

/**
 * Golden readings (G2) + prompt/fallback parity (G5).
 *
 * The curated reading is assembled from eight snapshot lines in exactly the
 * order `READING_BEAT_ORDER` declares. Two things must stay true for every one
 * of the twelve archetypes, and neither is visible from a single example:
 *
 *   1. Every slot is filled and lint-clean. A missing `practice` line silently
 *      deletes a beat; a `最费劲` that reintroduces itself deletes the trust.
 *   2. The empty trait is never described as a failure. The low end is a
 *      conditional switch (`你更信已经走通的那条路`), not a gap.
 *
 * The snapshot below is the copy itself — regenerate it deliberately, and read
 * the diff, because a diff here is a change to what every reader is told about
 * themselves.
 */

const ARCHETYPE_IDS = [
  'corgi',
  'rooster',
  'hamster_praise',
  'fox',
  'dolphin_calm',
  'spider',
  'koala',
  'octopus',
  'owl',
  'elephant',
  'turtle',
  'cat',
] as const;

function snapshotFor(archetype: string) {
  const { traitProfile } = archetypeRegistry[archetype as keyof typeof archetypeRegistry].profile;
  const input: ArchetypeAnalysisInput = {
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
  return deriveSocialSnapshot(input);
}

describe('reading beats — golden copy', () => {
  it('covers every registered archetype', () => {
    expect(ARCHETYPE_IDS).toHaveLength(12);
    for (const id of ARCHETYPE_IDS) expect(archetypeRegistry[id]).toBeDefined();
  });

  for (const id of ARCHETYPE_IDS) {
    it(`${id}: eight non-empty, lint-clean beats in contract order`, () => {
      const snapshot = snapshotFor(id);
      const beats = [
        snapshot.definitionLine,
        snapshot.sceneLens,
        snapshot.mechanismLine,
        snapshot.misreadLine,
        snapshot.conditionLine,
        snapshot.traitLens,
        snapshot.tensionLine,
        snapshot.practiceLine,
      ];

      expect(beats).toHaveLength(READING_BEAT_ORDER.length);
      for (const [index, beat] of beats.entries()) {
        expect(beat.trim().length, `${id} beat ${READING_BEAT_ORDER[index]} is empty`).toBeGreaterThan(0);
        const lint = lintReadingCopy(beat);
        expect(lint.issues, `${id} beat ${READING_BEAT_ORDER[index]}`).toEqual([]);
      }

      expect(beats).toMatchSnapshot();
    });
  }
});
