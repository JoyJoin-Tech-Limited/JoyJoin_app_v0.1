/**
 * Reading contract — the rules that keep emphasis semantic and copy
 * non-judgmental.
 *
 * These tests exist because the previous implementation *guessed* emphasis from
 * a keyword list, so `最费劲` (a cost) matched the same accent rule as `最省力`
 * (a strength) and printed in brand purple. The fix is structural: polarity is
 * a property of the beat slot, and a caution beat cannot carry an accent even if
 * someone passes one.
 */

import { describe, expect, it } from 'vitest';

import {
  READING_BEAT_LABELS,
  READING_BEAT_ORDER,
  READING_BEAT_POLARITY,
  READING_TRAIT_LABELS,
  READING_VERSION,
  buildReadingBeat,
  buildReadingBeats,
  buildReadingSpans,
  lintReadingCopy,
  splitReadingLines,
} from '../readingBeats';

const join = (text: string, options: Parameters<typeof buildReadingSpans>[1]) =>
  buildReadingSpans(text, options)
    .map((span) => span.text)
    .join('');

describe('reading contract shape', () => {
  it('declares a versioned, ordered, labelled set of beats', () => {
    expect(READING_VERSION).toMatch(/^reading-v\d+$/);
    expect(READING_BEAT_ORDER.length).toBeGreaterThanOrEqual(6);
    expect(new Set(READING_BEAT_ORDER).size).toBe(READING_BEAT_ORDER.length);
    for (const key of READING_BEAT_ORDER) {
      expect(READING_BEAT_LABELS[key]).toBeTruthy();
      expect(READING_BEAT_POLARITY[key]).toBeTruthy();
    }
  });

  it('uses labels short enough to sit in the index column', () => {
    for (const key of READING_BEAT_ORDER) {
      expect(READING_BEAT_LABELS[key].length).toBeLessThanOrEqual(3);
    }
  });

  it('keeps the 误会 slot as the only caution beat', () => {
    const cautions = READING_BEAT_ORDER.filter((key) => READING_BEAT_POLARITY[key] === 'caution');
    expect(cautions).toEqual(['misread']);
  });
});

describe('buildReadingSpans', () => {
  it('never rewrites the text', () => {
    const text = '「人脉蛛」不是认识的人多，是有人愿意回头找你。中间那一下，你才开口。';
    expect(join(text, { polarity: 'affirming' })).toBe(text);
  });

  it('decorates the archetype name instead of accenting it', () => {
    const spans = buildReadingSpans('「人脉蛛」的重点不在认识多少人。', { polarity: 'affirming' });
    expect(spans.find((span) => span.tone === 'name')?.text).toBe('「人脉蛛」');
    expect(spans.some((span) => span.tone === 'conclusion')).toBe(false);
  });

  it('accents real speech on an affirming beat', () => {
    const spans = buildReadingSpans('把两个人接上之后，你通常就退到后面了。这次留一句“有事也可以找我”。', { polarity: 'affirming' });
    const conclusions = spans.filter((span) => span.tone === 'conclusion');
    expect(conclusions).toHaveLength(1);
    expect(conclusions[0].text).toBe('“有事也可以找我”');
  });

  it('never accents speech inside a caution beat', () => {
    const spans = buildReadingSpans(
      '你先拿自己当引子，别人问“你刚才想说什么”，你说“没什么”。',
      { polarity: 'caution' },
    );
    expect(spans.some((span) => span.tone === 'conclusion')).toBe(false);
  });

  it('ignores an author-supplied emphasis on a caution beat', () => {
    const spans = buildReadingSpans('开放性最费劲，因为你两头都想留。', {
      polarity: 'caution',
      emphasis: '最费劲',
    });
    expect(spans).toEqual([{ text: '开放性最费劲，因为你两头都想留。', tone: 'plain' }]);
  });

  it('marks an author-supplied emphasis on an affirming beat', () => {
    const spans = buildReadingSpans('六项里，外向度和快乐值最顺手。', {
      polarity: 'affirming',
      emphasis: '最顺手',
    });
    expect(spans.find((span) => span.tone === 'conclusion')?.text).toBe('最顺手');
  });

  it('does not accent an emphasis that lands on the name', () => {
    const spans = buildReadingSpans('「人脉蛛」的重点不在认识多少人。', {
      polarity: 'affirming',
      emphasis: '「人脉蛛」',
    });
    expect(spans.filter((span) => span.tone === 'conclusion')).toHaveLength(0);
  });

  it('returns a single plain span for an empty beat', () => {
    expect(buildReadingSpans('   ')).toEqual([]);
  });
});

describe('buildReadingBeat / buildReadingBeats', () => {
  it('defaults polarity from the slot', () => {
    const misread = buildReadingBeat('热闹起来之后，你想说的那件事还站在原地。', 'misread');
    expect(misread.polarity).toBe('caution');
    const practice = buildReadingBeat('留一句“有事也可以找我”。', 'practice');
    expect(practice.polarity).toBe('affirming');
  });

  it('skips missing beats instead of rendering empty labelled rows', () => {
    const beats = buildReadingBeats({
      name: { text: '「人脉蛛」不是认识的人多。' },
      practice: { text: '   ' },
      condition: { text: '能让你继续牵线的，是那两个人后来自己聊起来。' },
    });
    expect(beats.map((beat) => beat.key)).toEqual(['name', 'condition']);
  });

  it('preserves reading order regardless of insertion order', () => {
    const beats = buildReadingBeats({
      practice: { text: '试试这个。' },
      name: { text: '名字。' },
      scene: { text: '场景。' },
    });
    expect(beats.map((beat) => beat.key)).toEqual(['name', 'scene', 'practice']);
  });
});

describe('lintReadingCopy', () => {
  it('rejects deficit vocabulary', () => {
    expect(lintReadingCopy('开放性最费劲。').issues).toContain('deficit:最费劲');
    expect(lintReadingCopy('这一项是你的短板。').ok).toBe(false);
  });

  it('rejects template residue that describes the copy instead of the person', () => {
    expect(lintReadingCopy('中间三项按场合调度。').issues).toContain('template:按场合调度');
    expect(lintReadingCopy('这和「人脉蛛」是同一个走向。').ok).toBe(false);
  });

  it('rejects second-person judgement', () => {
    expect(lintReadingCopy('你太懒，所以你不动。').ok).toBe(false);
    expect(lintReadingCopy('你总是先退半步。').ok).toBe(false);
  });

  it('allows praise built on the same stem', () => {
    expect(lintReadingCopy('你太会把别人接上的那句话记住。').ok).toBe(true);
    expect(lintReadingCopy('你太能扛了。').ok).toBe(true);
  });

  it('rejects exclamation marks', () => {
    expect(lintReadingCopy('你也可以试试！').issues).toContain('tone:exclamation');
  });

  it('passes a compliant reading beat', () => {
    const clean =
      '「人脉蛛」不是认识的人多。你先看谁和谁能接上，再把话说出去。中间那一下，你才开口。';
    expect(lintReadingCopy(clean)).toEqual({ ok: true, issues: [] });
  });

  it('requires the reader as the subject', () => {
    expect(lintReadingCopy('接话经常先跳到不相干的地方。').issues).toContain('subject:missing-you');
  });

  it('rejects semicolons, dash runs, and parentheticals', () => {
    expect(lintReadingCopy('你先听；话留在后面。').issues).toContain('punct:semicolon');
    expect(lintReadingCopy('别人以为你不耐烦——其实你看完了。').issues).toContain('punct:dash-run');
    expect(lintReadingCopy('你先看一圈（再决定说不说）。').issues).toContain('punct:parenthetical');
  });

  it('requires a terminal stop after closing quotes', () => {
    expect(lintReadingCopy('你先听，话留在后面').issues).toContain('punct:no-terminal-stop');
    expect(lintReadingCopy('你说“我先听”。').ok).toBe(true);
  });
});

describe('canonical trait vocabulary', () => {
  it('matches the six-dimension grid the reader sees', () => {
    expect(Object.values(READING_TRAIT_LABELS)).toEqual([
      '亲和力',
      '开放性',
      '责任心',
      '稳定感',
      '外向度',
      '快乐值',
    ]);
  });

  it('carries no alternate names that used to appear in copy', () => {
    const names = Object.values(READING_TRAIT_LABELS).join('|');
    expect(names).not.toMatch(/情绪稳定性|外向性|正能量性/);
  });
});

describe('splitReadingLines', () => {
  it('splits an eight-paragraph reading', () => {
    expect(splitReadingLines('一。\n二。\n三。')).toEqual(['一。', '二。', '三。']);
  });

  it('falls back to sentences for a single-paragraph payload', () => {
    expect(splitReadingLines('第一句。第二句。')).toEqual(['第一句。', '第二句。']);
  });

  it('returns the raw string when no split is possible', () => {
    expect(splitReadingLines('就一句')).toEqual(['就一句']);
  });
});
