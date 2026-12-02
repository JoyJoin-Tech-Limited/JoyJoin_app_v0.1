/**
 * Archetype naming contract
 *
 * Locks the single-source naming rule for the V4 question bank:
 * - `targetPairs` must use canonical display names (`ARCHETYPE_DEFINITIONS[].nameCn`).
 * - Archetype-differentiation categories must use the same canonical names.
 * - The runtime archetype registry must not drift from the canonical name table.
 *
 * Exact set membership is required on purpose: legacy `太阳鸡` is a substring of
 * canonical `小太阳鸡`, so substring checks would let a legacy name slip through.
 */
import { describe, expect, it } from 'vitest';
import { questionsV4 } from '@shared/personality';
import {
  ARCHETYPE_BY_ID,
  ARCHETYPE_DEFINITIONS,
  ARCHETYPE_LEGACY_NAME_MAP,
} from '@shared/personality/archetypeNames';
import { archetypeRegistry } from '@shared/personality/archetypeRegistry';

const CANONICAL_NAMES = new Set(ARCHETYPE_DEFINITIONS.map((def) => def.nameCn));
const LEGACY_NAMES = new Set(Object.keys(ARCHETYPE_LEGACY_NAME_MAP));

function archetypeTokensInCategory(category: string): string[] {
  const match = category.match(/^(?:原型区分|价值取舍)-([^-]+)(?:-|$)/);
  if (!match) return [];
  return match[1]
    .split('vs')
    .map((token) => token.trim())
    .filter(Boolean);
}

describe('archetype naming contract', () => {
  it('defines exactly 12 canonical archetype names', () => {
    expect(ARCHETYPE_DEFINITIONS).toHaveLength(12);
    expect(CANONICAL_NAMES.size).toBe(12);
  });

  it('keeps canonical and legacy name sets disjoint', () => {
    for (const legacyName of LEGACY_NAMES) {
      expect(CANONICAL_NAMES.has(legacyName)).toBe(false);
    }
  });

  it('uses canonical names in every targetPairs entry', () => {
    const questionsWithPairs = questionsV4.filter(
      (question) => (question.targetPairs?.length ?? 0) > 0,
    );

    expect(questionsWithPairs).toHaveLength(46);

    for (const question of questionsWithPairs) {
      for (const pairName of question.targetPairs ?? []) {
        expect(
          CANONICAL_NAMES.has(pairName),
          `${question.id} targetPairs contains non-canonical name "${pairName}"`,
        ).toBe(true);
        expect(
          LEGACY_NAMES.has(pairName),
          `${question.id} targetPairs contains legacy name "${pairName}"`,
        ).toBe(false);
      }
    }
  });

  it('uses canonical names in archetype-differentiation categories', () => {
    for (const question of questionsV4) {
      const tokens = archetypeTokensInCategory(question.category);
      if (tokens.length === 0) continue;

      for (const token of tokens) {
        expect(
          CANONICAL_NAMES.has(token),
          `${question.id} category contains non-canonical name "${token}"`,
        ).toBe(true);
        expect(
          LEGACY_NAMES.has(token),
          `${question.id} category contains legacy name "${token}"`,
        ).toBe(false);
      }

      expect(
        [...tokens].sort(),
        `${question.id} category names must match targetPairs`,
      ).toEqual([...(question.targetPairs ?? [])].sort());
    }
  });

  it('keeps the runtime registry aligned with the canonical name table', () => {
    for (const definition of ARCHETYPE_DEFINITIONS) {
      expect(
        archetypeRegistry[definition.id]?.name,
        `archetypeRegistry.${definition.id}.name must equal ARCHETYPE_BY_ID.${definition.id}.nameCn`,
      ).toBe(ARCHETYPE_BY_ID[definition.id]?.nameCn);
    }
  });
});
