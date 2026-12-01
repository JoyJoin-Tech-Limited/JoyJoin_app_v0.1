import { describe, expect, it } from 'vitest';

import {
  deriveInterestContrast,
  deriveInterestShape,
  renderInterestContrastLine,
  renderInterestShapeLine,
  INTEREST_IMPLICATIONS,
  INTEREST_LINE_MAX,
} from '../interestImplications';
import { INTEREST_TAXONOMY } from '../interests';

const selection = (topicId: string, label: string, heat: number) => ({ topicId, label, heat });

describe('interest implications', () => {
  it('maps every active taxonomy interest to a scene and three facets', () => {
    for (const interest of INTEREST_TAXONOMY.filter((entry) => entry.active)) {
      const implication = INTEREST_IMPLICATIONS[interest.id];
      expect(implication, interest.id).toBeTruthy();
      expect(implication.scene.length).toBeGreaterThanOrEqual(6);
      expect(implication.scene.length).toBeLessThanOrEqual(20);
      for (const facet of [implication.group, implication.energy, implication.structure]) {
        expect([1, 2, 3]).toContain(facet);
      }
    }
  });

  it('derives the agreed shape from two matched interests', () => {
    const shape = deriveInterestShape([
      selection('hotpot', '火锅', 25),
      selection('ktv', 'KTV', 10),
    ]);

    expect(shape).not.toBeNull();
    expect(shape?.agreed).toContain('group');
    expect(shape?.group).toBe(3);
    expect(shape?.anchors.map((anchor) => anchor.label)).toEqual(['火锅', 'KTV']);
  });

  it('resolves a prefixed id through the canonical label', () => {
    const shape = deriveInterestShape([
      selection('t_hotpot', '火锅', 25),
      selection('t_ktv', 'KTV', 10),
    ]);

    expect(shape?.anchors.map((anchor) => anchor.label)).toEqual(['火锅', 'KTV']);
  });

  it('stays silent with fewer than two mapped interests or no warm interest', () => {
    expect(deriveInterestShape([selection('hotpot', '火锅', 25)])).toBeNull();
    expect(
      deriveInterestShape([
        selection('hotpot', '火锅', 3),
        selection('ktv', 'KTV', 3),
      ]),
    ).toBeNull();
    expect(
      deriveInterestShape([
        selection('unknown_a', '飞盘', 25),
        selection('unknown_b', '脱口秀', 25),
      ]),
    ).toBeNull();
  });

  it('renders one factual line inside the copy budget', () => {
    const line = renderInterestShapeLine(
      deriveInterestShape([selection('hotpot', '火锅', 25), selection('ktv', 'KTV', 10)]),
    );

    expect(line).toBeTruthy();
    expect(line).toContain('火锅');
    expect(line).toContain('KTV');
    expect(line!.length).toBeGreaterThanOrEqual(12);
    expect(line!.length).toBeLessThanOrEqual(INTEREST_LINE_MAX);
    expect(INTEREST_LINE_MAX).toBe(96);
    for (const banned of ['舍得', '上心', '最后会变成', '终究会', '迟早']) {
      expect(line).not.toContain(banned);
    }
  });

  it('carries a third anchor when the three agree', () => {
    const line = renderInterestShapeLine(
      deriveInterestShape([
        selection('hotpot', '火锅', 25),
        selection('ktv', 'KTV', 10),
        selection('bbq', '撸串', 10),
      ]),
    );

    expect(line).toContain('火锅');
    expect(line).toContain('KTV');
    expect(line).toContain('撸串');
    expect(line!.length).toBeLessThanOrEqual(INTEREST_LINE_MAX);
  });

  it('quotes the chosen answer as evidence, not as something said out loud', () => {
    const line = renderInterestShapeLine(
      deriveInterestShape([selection('hotpot', '火锅', 25), selection('ktv', 'KTV', 10)]),
      { answerText: '周五下班先涮一顿' },
    );

    expect(line).toContain('你选过「周五下班先涮一顿」');
    expect(line).not.toContain('你说的');
    expect(line!.length).toBeLessThanOrEqual(INTEREST_LINE_MAX);
  });

  it('drops the quote rather than overflow when the answer is too long', () => {
    const longAnswer =
      '周五下班先约上三五个人去涮一顿然后再转场去唱歌一直玩到很晚才各自回家洗漱睡觉第二天还要上班';
    const line = renderInterestShapeLine(
      deriveInterestShape([selection('hotpot', '火锅', 25), selection('ktv', 'KTV', 10)]),
      { answerText: longAnswer },
    );

    expect(line).toBeTruthy();
    expect(line).not.toContain(longAnswer);
    expect(line!.length).toBeLessThanOrEqual(INTEREST_LINE_MAX);
  });

  it('returns null when the shape has no usable tail', () => {
    expect(renderInterestShapeLine(null)).toBeNull();
  });

  it('names the widest contrast when the chosen interests disagree', () => {
    const contrast = deriveInterestContrast([
      selection('hotpot', '火锅', 25),
      selection('reading', '阅读', 10),
    ]);

    expect(contrast).toBeTruthy();
    expect(contrast!.axis).toBe('group');
    expect(contrast!.high.label).toBe('火锅');
    expect(contrast!.low.label).toBe('阅读');

    const line = renderInterestContrastLine(contrast);
    expect(line).toContain('火锅');
    expect(line).toContain('阅读');
    expect(line!.length).toBeGreaterThanOrEqual(12);
    expect(line!.length).toBeLessThanOrEqual(INTEREST_LINE_MAX);
    for (const banned of ['舍得', '上心', '最后会变成', '终究会', '迟早']) {
      expect(line).not.toContain(banned);
    }
  });

  it('has no contrast when the interests share every bucket', () => {
    expect(
      deriveInterestContrast([selection('fitness', '健身', 25), selection('climbing', '攀岩', 10)]),
    ).toBeNull();
    expect(deriveInterestContrast([selection('hotpot', '火锅', 25)])).toBeNull();
    expect(deriveInterestContrast([])).toBeNull();
    expect(renderInterestContrastLine(null)).toBeNull();
  });
});
