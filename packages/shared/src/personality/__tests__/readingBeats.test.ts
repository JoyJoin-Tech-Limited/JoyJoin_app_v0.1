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
  READING_LEXICALIZED_BODY_WORDS,
  READING_LIVE_METAPHOR_WORDS,
  READING_TRAIT_LABELS,
  READING_VERSION,
  buildReadingBeat,
  buildReadingBeats,
  buildReadingSpans,
  countProseChars,
  lintPortraitCopy,
  lintPortraitTitle,
  lintReadingCopy,
  lintReportCopy,
  splitProseSentences,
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
    const spans = buildReadingSpans('六项里，外向度和快乐值最明显。', {
      polarity: 'affirming',
      emphasis: '最明显',
    });
    expect(spans.find((span) => span.tone === 'conclusion')?.text).toBe('最明显');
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

describe('lintReportCopy', () => {
  it('rejects the dangling step the reader cannot resolve', () => {
    const reported = '树洞考拉和靠谱大象之间，差的就是那一步：一个先听，一个先扛。';
    const result = lintReportCopy(reported);
    expect(result.ok).toBe(false);
    expect(result.issues).toContain('compare:between-archetypes');
    expect(result.issues).toContain('deixis:unresolved-step');
    expect(result.issues).toContain('rhetoric:colon-pair');
  });

  it('is carried into the eight-beat gate as well', () => {
    const issues = lintReadingCopy(
      '树洞考拉和靠谱大象之间，差的就是那一步：一个先听，一个先扛。',
    ).issues;
    expect(issues).toContain('compare:between-archetypes');
    expect(issues).toContain('deixis:unresolved-step');
    expect(issues).toContain('rhetoric:colon-pair');
  });

  it('rejects an unresolved pointer even when nothing is being compared', () => {
    expect(lintReportCopy('你离那个状态就是这一步。').issues).toContain(
      'deixis:unresolved-step',
    );
  });

  it('passes the curated lines the fallback prints', () => {
    expect(lintReportCopy('考拉这层底色很清楚，几乎没有别的原型混进来。')).toEqual({
      ok: true,
      issues: [],
    });
    expect(
      lintReportCopy('你身上也有一点大象的影子，只是这次更稳定地落在考拉这边。').ok,
    ).toBe(true);
    expect(
      lintReportCopy('你底色更像考拉，熟起来或遇到对频的话题时，会露出一点大象那一面。').ok,
    ).toBe(true);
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

describe('countProseChars / splitProseSentences', () => {
  it('counts prose and ignores punctuation', () => {
    expect(countProseChars('你先听，话留在后面。')).toBe(8);
  });

  it('splits on the three sentence stops', () => {
    expect(splitProseSentences('甲。乙！丙？')).toEqual(['甲', '乙', '丙']);
  });
});

describe('lintPortraitCopy', () => {
  // Four sentences, 147 characters, 36-character average. Calibrated against
  // 16personalities' short sections (three sentences, 27–56 characters each),
  // not against the earlier 22-character floor, which let seven short parallel
  // sentences pass as prose.
  const passing = [
    '他们进门先看一圈，谁站着谁坐着，谁的话没人接，谁的杯子空着，这些在他们坐下之前就已经知道。',
    '等有人真的开口问他们一句，他们才把注意力收回来，说一半就停住，剩下的留给下一次。',
    '多数时候他们不说，因为说出来要解释，而解释比看一个人要费力气得多，所以他们宁可把看到的事留着。',
    '真正熟起来以后，他们的话会多，但说的大多是别人的事。',
  ].join('');

  it('accepts a paragraph that meets the dimension register', () => {
    expect(lintPortraitCopy(passing)).toEqual({ ok: true, issues: [] });
  });

  it('rejects a paragraph chopped into more than five sentences', () => {
    const chopped =
      '他们进门先看一圈，谁站着谁坐着，谁的话没人接。这些坐下前就知道。有人问一句。他们才把注意力收回来。多数时候不说。说出来要解释。';
    expect(
      lintPortraitCopy(chopped).issues.some((issue) =>
        issue.startsWith('portrait:too-many-sentences'),
      ),
    ).toBe(true);
  });

  it('rejects second person outright', () => {
    expect(lintPortraitCopy(`${passing}你会先看一圈。`).issues).toContain(
      'portrait:has-you',
    );
  });

  it('rejects a live metaphor but allows a lexicalised body word', () => {
    expect(lintPortraitCopy(`${passing}两个小时就能把他们掏空。`).issues).toContain(
      'metaphor:掏空',
    );
    expect(
      lintPortraitCopy(`${passing}两个小时就够他们缓一天。`).issues.some((issue) =>
        issue.startsWith('metaphor:'),
      ),
    ).toBe(false);
  });

  it('rejects a paragraph of short parallel sentences', () => {
    const staccato =
      '他们进门先看一圈。谁站着谁坐着。谁的话没人接。谁的杯子空着。这些坐下前就知道。有人问一句。他们才把注意力收回来。说一半。多数时候不说。说出来要解释。解释比看费力气。他们显得慢热。熟起来话会多。说的多是别人的事。';
    expect(
      lintPortraitCopy(staccato).issues.some((issue) =>
        issue.startsWith('portrait:average-sentence'),
      ),
    ).toBe(true);
  });

  it('rejects a paragraph with no long sentence', () => {
    const even =
      '他们进门先看一圈，谁站着谁坐着，谁的话没人接，谁的杯子空着，这些坐下前就知道。等有人真的开口问他们一句，他们才会把注意力收回来，把刚才看到的说一半。多数时候他们不说，因为说出来要解释，解释比看费力气得多。真正熟起来以后，他们的话会多，但说的大多是别人的事。';
    expect(lintPortraitCopy(even).issues.some((issue) => issue.startsWith('portrait:no-long-sentence'))).toBe(
      true,
    );
  });

  it('keeps the length window', () => {
    expect(lintPortraitCopy('他们很安静。').issues.some((issue) => issue.startsWith('portrait:too-short'))).toBe(true);
    expect(lintPortraitCopy(`${passing}${passing}`).issues.some((issue) => issue.startsWith('portrait:too-long'))).toBe(true);
  });

  it('reads 很多人 as a report of other people, not as a verdict', () => {
    const issues = lintPortraitCopy(`${passing}很多人以为他们没在听。`).issues;
    expect(issues.some((issue) => issue.startsWith('judge:'))).toBe(false);
    expect(lintReadingCopy('你常常先听，话留到后面。').issues.some((issue) => issue.startsWith('judge:'))).toBe(true);
  });

  it('keeps the metaphor blacklist and the lexicalised allowlist disjoint', () => {
    for (const allowed of READING_LEXICALIZED_BODY_WORDS) {
      for (const banned of READING_LIVE_METAPHOR_WORDS) {
        expect(allowed.includes(banned) || banned.includes(allowed)).toBe(false);
      }
    }
  });
});

describe('lintPortraitTitle', () => {
  it('accepts a borrowed, comma-free name inside the length window', () => {
    for (const title of ['开场的人', '眼观六路', '安静的日常', '搭桥的人', '未雨绸缪', '一直扛着的人']) {
      const result = lintPortraitTitle(title);
      expect(result.issues, title).toEqual([]);
    }
  });

  it('rejects a title anchored to a moment instead of naming a kind', () => {
    for (const title of ['牵完线之后', '最后开口', '先看一会儿', '随时能走']) {
      const issues = lintPortraitTitle(title).issues;
      expect(issues.some((issue) => issue.startsWith('portrait-title:time-anchor')), title).toBe(true);
    }
  });

  it('rejects a pointer with a measure word between it and the noun', () => {
    const result = lintPortraitTitle('绕开的那一句');
    expect(result.issues).toContain('portrait-title:deixis');
  });

  it('rejects a title shaped like a question', () => {
    for (const title of ['说到哪儿了', '反过来呢', '还剩多少', '现在缺什么']) {
      const issues = lintPortraitTitle(title).issues;
      expect(issues.some((issue) => issue.startsWith('portrait-title:question')), title).toBe(true);
    }
  });

  it('rejects vague quantifiers and stray pointers', () => {
    for (const title of ['岔路很多', '别的方向', '自己那半句']) {
      const issues = lintPortraitTitle(title).issues;
      expect(
        issues.some(
          (issue) => issue.startsWith('portrait-title:vague') || issue.startsWith('portrait-title:deixis'),
        ),
        title,
      ).toBe(true);
    }
  });

  it('strips the 一 · ordinal prefix before measuring', () => {
    const result = lintPortraitTitle('三 · 坐在角落里');
    expect(result.ok).toBe(true);
    expect(countProseChars('坐在角落里')).toBe(5);
  });

  it('rejects a comma, because a comma turns one name into two clauses', () => {
    const result = lintPortraitTitle('两头都熟，都不算熟');
    expect(result.issues).toContain('portrait-title:has-splitter');
  });

  it('rejects names too compressed to be read cold', () => {
    const result = lintPortraitTitle('应声');
    expect(result.issues).toContain('portrait-title:too-short:2');
  });

  it('rejects a name longer than the window', () => {
    const result = lintPortraitTitle('认识的人越来越多能半夜打电话的没变多');
    expect(result.issues).toContain('portrait-title:too-long:18');
  });

  it('rejects deixis, which needs an antecedent a title does not have', () => {
    const result = lintPortraitTitle('那个位置');
    expect(result.issues).toContain('portrait-title:deixis');
  });

  it('rejects second person even inside a title', () => {
    const result = lintPortraitTitle('你进门先说话');
    expect(result.issues).toContain('portrait-title:has-you');
  });
});
