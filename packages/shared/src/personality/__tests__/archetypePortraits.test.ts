import { describe, expect, it } from 'vitest';
import { ARCHETYPE_DEFINITIONS } from '../archetypeNames';
import { ARCHETYPE_PORTRAITS, getArchetypePortrait } from '../archetypePortraits';
import { countProseChars, lintPortraitCopy, lintPortraitTitle } from '../readingBeats';

const PORTRAITS = Object.values(ARCHETYPE_PORTRAITS);

describe('archetypePortraits structure', () => {
  it('covers all twelve archetypes exactly once', () => {
    expect(PORTRAITS).toHaveLength(12);
    expect(PORTRAITS.map((p) => p.id).sort()).toEqual(
      ARCHETYPE_DEFINITIONS.map((d) => d.id).sort(),
    );
  });

  it('gives every portrait four chapters, each with at least one paragraph', () => {
    for (const portrait of PORTRAITS) {
      expect(portrait.chapters, portrait.id).toHaveLength(4);
      for (const chapter of portrait.chapters) {
        expect(chapter.paragraphs.length, `${portrait.id} ${chapter.title}`).toBeGreaterThan(0);
        for (const paragraph of chapter.paragraphs) {
          expect(paragraph.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps the creed outside the body, one per portrait', () => {
    for (const portrait of PORTRAITS) {
      expect(portrait.creed.length, portrait.id).toBeGreaterThan(0);
      expect(portrait.creed, portrait.id).not.toContain('你');
      expect(portrait.creed.endsWith('。'), portrait.id).toBe(true);
      const body = portrait.chapters
        .flatMap((c) => c.paragraphs)
        .join('');
      expect(body, portrait.id).not.toContain(portrait.creed);
    }
  });

  it('looks portraits up by id and rejects unknown ids', () => {
    expect(getArchetypePortrait('corgi')?.id).toBe('corgi');
    expect(getArchetypePortrait('nope')).toBeNull();
  });
});

describe('archetypePortraits copy gates', () => {
  it('passes the title gate for every chapter', () => {
    for (const portrait of PORTRAITS) {
      for (const chapter of portrait.chapters) {
        const result = lintPortraitTitle(chapter.title);
        expect(result.issues, `${portrait.id} · ${chapter.title}`).toEqual([]);
      }
    }
  });

  it('passes the body gate for every chapter', () => {
    for (const portrait of PORTRAITS) {
      for (const chapter of portrait.chapters) {
        const text = chapter.paragraphs.join('');
        const result = lintPortraitCopy(text);
        expect(result.issues, `${portrait.id} · ${chapter.title}`).toEqual([]);
      }
    }
  });

  it('keeps every chapter inside the 120–160 character window', () => {
    for (const portrait of PORTRAITS) {
      for (const chapter of portrait.chapters) {
        const chars = countProseChars(chapter.paragraphs.join(''));
        expect(chars, `${portrait.id} · ${chapter.title}`).toBeGreaterThanOrEqual(120);
        expect(chars, `${portrait.id} · ${chapter.title}`).toBeLessThanOrEqual(160);
      }
    }
  });
});
