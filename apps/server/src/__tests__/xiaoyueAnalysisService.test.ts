import { describe, expect, it } from 'vitest';
import { archetypeRegistry } from '@shared/personality/archetypeRegistry';
import {
  buildAnalysisPrompt,
  deriveSocialSnapshot,
  parseAnalysisResponse,
  type ArchetypeAnalysisInput,
} from '../xiaoyueAnalysisService';

const baseInput: ArchetypeAnalysisInput = {
  archetype: 'corgi',
  confidence: 0.9,
  traitScores: {
    affinity: 0.74,
    openness: 0.58,
    conscientiousness: 0.46,
    emotionalStability: 0.62,
    extraversion: 0.84,
    positivity: 0.86,
  },
};

describe('xiaoyueAnalysisService', () => {
  it('derives a high-energy social snapshot from trait scores', () => {
    const snapshot = deriveSocialSnapshot(baseInput);

    expect(snapshot.stateLabel).toBe('快热带动型');
    expect(snapshot.socialRole).toContain('先开口');
    expect(snapshot.bestScene).toContain('人多一点');
  });

  it('sends a structured fact card instead of full curated sentences', () => {
    const prompt = buildAnalysisPrompt(baseInput);
    const snapshot = deriveSocialSnapshot(baseInput);

    expect(prompt).toContain('## 八拍事实卡');
    expect(prompt).toContain('"printedName": "「社牛柯基」"');
    expect(prompt).not.toContain('八拍参考');
    // The fact card splits the curated prose at punctuation, so the model never
    // receives a complete sentence it can paraphrase.
    expect(prompt).not.toContain(snapshot.definitionLine);
    expect(prompt).not.toContain(snapshot.conditionLine);
    expect(prompt).not.toContain(snapshot.practiceLine);
    expect(prompt).not.toContain(snapshot.traitLens);
    expect(prompt).toContain('冷场的时候');
    expect(prompt).toContain('先把自己递出去');
  });

  it('parses structured model output and keeps derived state label', () => {
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你不是硬撑热闹，你是自然带热的人',
        analysis: [
          '你进到陌生局里，通常会比自己想的更快把气氛带松。',
          '别人先记住的不是你有多吵，而是你让场子更好接近。',
          '你更适合有接话空间的小局。',
          '你会先抛一个轻松问题，再接住第一个回应你的人。',
          '你不怕冷场，怕的是大家都客气。',
          '有人接话，你会把话题再往前推一步。',
          '你热得快，但也会看谁还没进来。',
          '散场时你已经约好了下一顿。',
        ].join('\n'),
        socialRole: '你更像开场加速器，能让大家更快同频。',
        bestScene: '更适合6到8人的轻松热场局。',
        microAction: '下次先抛一个轻松问题，再接住第一个回应你的人。',
        shareLine: '我是corgi型，属于一进场就会慢慢把气氛带起来的那种。',
        whyThisFits: '这次会落到corgi，主要是因为你的外向性和正能量更突出，放进真实社交场里会变成一种快热带动型的存在感。',
        blendLine: '虽然你身上也有一点rooster的影子，但这次更稳定地落在corgi这边。',
        expressionTags: ['一上桌就熟得快', '热场但不压人', '适合多人热场'],
      }),
      baseInput
    );

    expect(parsed.headline).toContain('自然带热');
    expect(parsed.stateLabel).toBe('快热带动型');
    expect(parsed.microAction).toContain('轻松问题');
    expect(parsed.expressionTags).toContain('热场但不压人');
  });

  it('ignores a model-written blend line and prints the curated footer', () => {
    const fallback = parseAnalysisResponse('not-json', baseInput);
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你不是硬撑热闹，你是自然带热的人',
        analysis: [
          '你进到陌生局里，通常会比自己想的更快把气氛带松。',
          '别人先记住的不是你有多吵，而是你让场子更好接近。',
          '你更适合有接话空间的小局。',
          '你会先抛一个轻松问题，再接住第一个回应你的人。',
          '你不怕冷场，怕的是大家都客气。',
          '有人接话，你会把话题再往前推一步。',
          '你热得快，但也会看谁还没进来。',
          '散场时你已经约好了下一顿。',
        ].join('\n'),
        socialRole: '你更像开场加速器，能让大家更快同频。',
        bestScene: '更适合6到8人的轻松热场局。',
        microAction: '下次先抛一个轻松问题，再接住第一个回应你的人。',
        shareLine: '我是corgi型，属于一进场就会慢慢把气氛带起来的那种。',
        whyThisFits: '这次会落到corgi，主要是因为你的外向性和正能量更突出，放进真实社交场里会变成一种快热带动型的存在感。',
        blendLine: '社牛柯基和靠谱大象之间，差的就是那一步：一个先热场，一个先扛事。',
        expressionTags: ['一上桌就熟得快', '热场但不压人', '适合多人热场'],
      }),
      baseInput
    );

    // The eight beats survive: the model no longer owns the footer.
    expect(parsed.analysis).toContain('散场时你已经约好了下一顿。');
    expect(parsed.blendLine).toBe(fallback.blendLine);
    expect(parsed.blendLine).not.toContain('差的就是那一步');
  });

  it('replaces only the field that trips the report gate', () => {
    const fallback = parseAnalysisResponse('not-json', baseInput);
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你不是硬撑热闹，你是自然带热的人',
        analysis: [
          '你进到陌生局里，通常会比自己想的更快把气氛带松。',
          '别人先记住的不是你有多吵，而是你让场子更好接近。',
          '你更适合有接话空间的小局。',
          '你会先抛一个轻松问题，再接住第一个回应你的人。',
          '你不怕冷场，怕的是大家都客气。',
          '有人接话，你会把话题再往前推一步。',
          '你热得快，但也会看谁还没进来。',
          '散场时你已经约好了下一顿。',
        ].join('\n'),
        socialRole: '你更像开场加速器，能让大家更快同频。',
        bestScene: '更适合6到8人的轻松热场局。',
        microAction: '下次先抛一个轻松问题，再接住第一个回应你的人。',
        shareLine: '我是corgi型，属于一进场就会慢慢把气氛带起来的那种。',
        whyThisFits: '社牛柯基和靠谱大象之间，差的就是那一步：一个先热场，一个先扛事。',
        expressionTags: ['一上桌就熟得快', '热场但不压人', '适合多人热场'],
      }),
      baseInput
    );

    expect(parsed.analysis).toContain('散场时你已经约好了下一顿。');
    expect(parsed.whyThisFits).toBe(fallback.whyThisFits);
    expect(parsed.whyThisFits).not.toContain('差的就是那一步');
    // Other fields the model wrote cleanly are kept.
    expect(parsed.socialRole).toBe('你更像开场加速器，能让大家更快同频。');
  });

  it('falls back when model output reintroduces a shared reading template', () => {
    const fallback = parseAnalysisResponse('not-json', baseInput);
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你不是硬撑热闹，你是自然带热的人',
        analysis:
          '「社牛柯基」不是不怕生。是怕生的时候先把自己递出去。你进到陌生局里，通常会比自己想的更快把气氛带松。别人先记住的不是你有多吵，而是你让场子更好接近。',
        socialRole: '你更像开场加速器，能让大家更快同频。',
        bestScene: '更适合6到8人的轻松热场局。',
        microAction: '先抛一个轻松问题，再接住第一个回应你的人。',
        shareLine: '我是corgi型，属于一进场就会慢慢把气氛带起来的那种。',
        whyThisFits: '这次会落到corgi，主要是因为你的外向性和正能量更突出，放进真实社交场里会变成一种快热带动型的存在感。',
        blendLine: '虽然你身上也有一点rooster的影子，但这次更稳定地落在corgi这边。',
        expressionTags: ['一上桌就熟得快', '热场但不压人', '适合多人热场'],
      }),
      baseInput
    );

    expect(parsed.analysis).toBe(fallback.analysis);
  });

  it('falls back when the model returns prose instead of eight beats', () => {
    const fallback = parseAnalysisResponse('not-json', baseInput);
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你先把场子看了一遍',
        analysis: '你进门先看一圈，确认谁在说话。你把杯子放下，等声音落半截才开口。',
        socialRole: '你更像那个让话题落地的人。',
        bestScene: '更适合人少一点、能聊深的场合。',
        microAction: '有人愿意多问一句时，你把那半句话接住。',
        shareLine: '我是那种先看完再开口的人。',
        whyThisFits: '这次更偏这一边，是因为你的分寸感先于热闹出现。',
        blendLine: '你身上同时有稳和松两面，遇到不同的人会露出不同的一面。',
        expressionTags: ['慢热但后劲足', '相处越久越舒服', '树洞型陪伴'],
      }),
      baseInput
    );

    expect(parsed.analysis).toBe(fallback.analysis);
    expect(parsed.meta?.fallbackUsed).toBe(true);
  });

  it('drops writing notes that leak into the reading', () => {
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你不是慢，你是在等一个对的人',
        analysis: [
          '你是那种越坐越稳的人。',
          '（这一拍跳过，因为你是混合原型，没有单独的名字可讲。）',
          '别人先记住的是你的分寸感。',
          '你习惯先看清谁值得接话，再决定把节奏交出去。',
          '代价是，别人有时会以为你慢热。',
          '能留住你的关系，几乎都跨过了第一次。',
          '你说话前会先看一圈，确认谁在听。',
          '你不抢第一个开口，但会把话题接到能落地的人手里。',
          '散场时你通常记得谁没怎么说话。',
        ].join('\n'),
        socialRole: '你更像那个让话题落地的人。',
        bestScene: '更适合人少一点、能聊深的场合。',
        microAction: '有人愿意多问一句时，你这套节奏最顺。',
        shareLine: '我是那种越坐越稳的人。',
        whyThisFits: '这次更偏这一边，是因为你的分寸感先于热闹出现，别人往往先感到你稳，再慢慢发现你也会松下来。',
        blendLine: '你身上同时有稳和松两面，遇到不同的人会露出不同的一面。',
        expressionTags: ['慢热但后劲足', '相处越久越舒服', '树洞型陪伴'],
      }),
      baseInput
    );

    expect(parsed.analysis).not.toContain('跳过');
    expect(parsed.analysis).not.toContain('混合原型');
    expect(parsed.analysis.split('\n')).toHaveLength(8);
    expect(parsed.analysis.split('\n').every((line) => line.trim().length > 0)).toBe(true);
  });

  it('strips an inline aside while keeping the sentence around it', () => {
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你不是慢，你是在等一个对的人',
        analysis: [
          '你是那种越坐越稳的人（这一拍没有名字）。',
          '别人先记住的是你的分寸感。',
          '你习惯先看清谁值得接话，再决定把节奏交出去。',
          '你不急着给建议，先让对方把话说完。',
          '你对场上的小变化很敏感，谁被晾着你会看见。',
          '你不太抢话，但轮到你时会把事情说清楚。',
          '你更愿意在熟悉的人面前放松。',
          '散场后你还会想起某句没接住的话。',
        ].join('\n'),
        socialRole: '你更像那个让话题落地的人。',
        bestScene: '更适合人少一点、能聊深的场合。',
        microAction: '有人愿意多问一句时，你这套节奏最顺。',
        shareLine: '我是那种越坐越稳的人。',
        whyThisFits: '这次更偏这一边，是因为你的分寸感先于热闹出现，别人往往先感到你稳，再慢慢发现你也会松下来。',
        blendLine: '你身上同时有稳和松两面，遇到不同的人会露出不同的一面。',
        expressionTags: ['慢热但后劲足', '相处越久越舒服', '树洞型陪伴'],
      }),
      baseInput
    );

    expect(parsed.analysis).not.toContain('这一拍');
    expect(parsed.analysis).toContain('你是那种越坐越稳的人。');
    expect(parsed.analysis.split('\n')).toHaveLength(8);
  });

  it('removes nested asides without leaving punctuation debris', () => {
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        headline: '你不是慢，你是在等一个对的人',
        analysis: [
          '你是那种越坐越稳的人。',
          '（这一拍跳过（混合原型），没有单独的名字，。）',
          '别人先记住的是你的分寸感。',
          '你习惯先看清谁值得接话，再决定把节奏交出去。',
          '能留住你的关系，几乎都跨过了第一次。',
          '你不急着给建议，先让对方把话说完。',
          '你对场上的小变化很敏感，谁被晾着你会看见。',
          '你不太抢话，但轮到你时会把事情说清楚。',
          '你更愿意在熟悉的人面前放松。',
        ].join('\n'),
        socialRole: '你更像那个让话题落地的人。',
        bestScene: '更适合人少一点、能聊深的场合。',
        microAction: '有人愿意多问一句时，你这套节奏最顺。',
        shareLine: '我是那种越坐越稳的人。',
        whyThisFits: '这次更偏这一边，是因为你的分寸感先于热闹出现，别人往往先感到你稳，再慢慢发现你也会松下来。',
        blendLine: '你身上同时有稳和松两面，遇到不同的人会露出不同的一面。',
        expressionTags: ['慢热但后劲足', '相处越久越舒服', '树洞型陪伴'],
      }),
      baseInput
    );

    expect(parsed.analysis).not.toMatch(/跳过|混合原型|这一拍/);
    expect(parsed.analysis).not.toMatch(/^[，、；：。]+$/m);
    expect(parsed.analysis.split('\n')).toHaveLength(8);
  });

  it('falls back to confidence-aware copy when model output is invalid', () => {
    const fallback = parseAnalysisResponse('not-json', {
      ...baseInput,
      archetype: 'owl',
      secondaryArchetype: 'octopus',
      topArchetypes: [
        { archetype: 'owl', score: 78, confidence: 0.68 },
        { archetype: 'octopus', score: 74, confidence: 0.63 },
      ],
      confidence: 0.45,
      traitScores: {
        affinity: 0.6,
        openness: 0.76,
        conscientiousness: 0.65,
        emotionalStability: 0.58,
        extraversion: 0.32,
        positivity: 0.54,
      },
    });

    expect(fallback.stateLabel).toBe('慢热深聊型');
    expect(fallback.analysis).toContain('人多人少不是关键');
    expect(fallback.shareLine).toContain('猫头鹰');
    expect(fallback.expressionTags.length).toBeGreaterThanOrEqual(3);
    expect(fallback.blendLine).toContain('章鱼');
  });

  it('falls back when structured output violates prompt length constraints', () => {
    const fallback = parseAnalysisResponse(
      JSON.stringify({
        headline: '太短了',
        analysis: '你进到陌生局里，通常会比自己想的更快把气氛带松。别人先记住的不是你有多吵，而是你让场子更好接近。你更适合有接话空间的小局。下次先抛一个轻松问题，再接住第一个回应你的人。',
        socialRole: '你更像开场加速器，能让大家更快同频。',
        bestScene: '更适合6到8人的轻松热场局。',
        microAction: '下次先抛一个轻松问题，再接住第一个回应你的人。',
        shareLine: '我是corgi型，属于一进场就会慢慢把气氛带起来的那种。',
        whyThisFits: '这次会落到corgi，主要是因为你的外向性和正能量更突出，放进真实社交场里会变成一种快热带动型的存在感。',
        blendLine: '虽然你身上也有一点rooster的影子，但这次更稳定地落在corgi这边。',
        expressionTags: ['一上桌就熟得快', '热场但不压人', '这是一个超过八个字的标签'],
      }),
      baseInput,
    );

    expect(fallback.headline).toBe('你负责把冷场那口气接上');
    expect(fallback.expressionTags.length).toBeGreaterThanOrEqual(3);
    expect(fallback.expressionTags.length).toBeLessThanOrEqual(4);
    expect(fallback.expressionTags.every((tag) => tag.length <= 8)).toBe(true);
  });

  /**
   * Regression lock for the 2026-11-17 copy rework: the reading explains how a
   * person runs (signal → mechanism → cost → condition). It must never slide
   * back into event tactics ("下次进局…"), which is what made it read like a
   * tip sheet instead of an interpretation.
   */
  describe('five-beat reading copy', () => {
    const traitScores = (overrides: Partial<ArchetypeAnalysisInput['traitScores']>) => ({
      affinity: 50,
      openness: 50,
      conscientiousness: 50,
      emotionalStability: 50,
      extraversion: 50,
      positivity: 50,
      ...overrides,
    });

    /**
     * Fixtures stay self-consistent: each archetype's registry-declared
     * stateLabel equals the state under test, so this loop covers all seven
     * states even though the registry now wins over threshold derivation.
     */
    const cases: Array<{ state: string; input: ArchetypeAnalysisInput }> = [
      {
        state: '快热带动型',
        input: { archetype: 'corgi', confidence: 0.9, traitScores: traitScores({ extraversion: 84, positivity: 86 }) },
      },
      {
        state: '稳场推进型',
        input: {
          archetype: 'rooster',
          confidence: 0.9,
          traitScores: traitScores({ emotionalStability: 80, conscientiousness: 75 }),
        },
      },
      {
        state: '熟了更有火花型',
        input: {
          archetype: 'hamster',
          confidence: 0.9,
          traitScores: traitScores({ affinity: 80, extraversion: 60, positivity: 68 }),
        },
      },
      {
        state: '灵感破冰型',
        input: { archetype: 'fox', confidence: 0.9, traitScores: traitScores({ openness: 80, extraversion: 60 }) },
      },
      {
        state: '慢热深聊型',
        input: { archetype: 'koala', confidence: 0.9, traitScores: traitScores({ extraversion: 40, openness: 70 }) },
      },
      {
        state: '低耗观察型',
        input: {
          archetype: 'turtle',
          confidence: 0.9,
          traitScores: traitScores({ extraversion: 40, openness: 50, emotionalStability: 70 }),
        },
      },
      {
        // An unknown id has no registry declaration, so the threshold
        // derivation (and its fallback state) is what gets exercised.
        state: '局内升温型',
        input: { archetype: 'rabbit', confidence: 0.9, traitScores: traitScores({}) },
      },
    ];

    const TACTIC_TOKENS = /下次|进局|第一轮|开场|破冰|活动|社交|局/;

    it.each(cases)('writes $state without event tactics', ({ state, input }) => {
      const snapshot = deriveSocialSnapshot(input);
      expect(snapshot.stateLabel).toBe(state);


      for (const layer of [
        snapshot.definitionLine,
        snapshot.verdictLine,
        snapshot.sceneLens,
        snapshot.mechanismLine,
        snapshot.misreadLine,
        snapshot.conditionLine,
      ].filter(Boolean)) {
        expect(layer.length).toBeGreaterThan(0);
        expect(layer.endsWith('。')).toBe(true);
        expect(layer).not.toMatch(TACTIC_TOKENS);
      }

      const fallback = parseAnalysisResponse('not-json', input);
      expect(fallback.analysis).not.toMatch(TACTIC_TOKENS);
      expect(fallback.analysis.length).toBeGreaterThanOrEqual(30);
      expect(fallback.analysis.length).toBeLessThanOrEqual(760);
      // Legacy slot must carry the condition sentence, never an instruction.
      expect(fallback.microAction).toBe(snapshot.practiceLine);
    });

    it.each(cases)('opens $state with the definition beat', ({ input }) => {
      const snapshot = deriveSocialSnapshot(input);
      const beats = parseAnalysisResponse('not-json', input).analysis.split('\n');
      const expected = [
        snapshot.definitionLine,
        snapshot.sceneLens,
        snapshot.mechanismLine,
        snapshot.misreadLine,
        snapshot.conditionLine,
        snapshot.traitLens,
        snapshot.tensionLine,
        snapshot.practiceLine,
      ].filter(Boolean);

      // The name is what the card is titled with, so it is explained first.
      expect(beats).toHaveLength(expected.length);
      expect(beats[0]).toContain(snapshot.definitionLine);
      expect(beats.slice(1)).toEqual(expected.slice(1));
    });

    it('calibrates the definition instead of the following beat', () => {
      const lowConfidence = parseAnalysisResponse('not-json', {
        archetype: 'rabbit',
        confidence: 0.4,
        traitScores: traitScores({}),
      });
      const definition = deriveSocialSnapshot({
        archetype: 'rabbit',
        confidence: 0.4,
        traitScores: traitScores({}),
      }).definitionLine;

      expect(lowConfidence.analysis.split('\n')[0]).toBe(`这次更偏这一边，${definition}`);
    });
  });

  /**
   * Regression lock for the 2026-11-17 identity mismatch: the card is titled
   * with one of the 12 archetypes, so a single high-confidence result must read
   * in that archetype's declared state. Threshold-only derivation had 8 of 12
   * archetypes describing a different person than the card named.
   */
  describe('state resolution precedence', () => {
    const quietTraits: ArchetypeAnalysisInput['traitScores'] = {
      affinity: 50,
      openness: 50,
      conscientiousness: 70,
      emotionalStability: 70,
      extraversion: 40,
      positivity: 50,
    };

    it('trusts the registry declaration for one archetype at high confidence', () => {
      // Traits alone derive 稳场推进型; corgi is declared 快热带动型.
      const snapshot = deriveSocialSnapshot({ archetype: 'corgi', confidence: 0.9, traitScores: quietTraits });
      expect(snapshot.stateLabel).toBe('快热带动型');
    });

    it('falls back to threshold derivation when confidence is low', () => {
      const snapshot = deriveSocialSnapshot({ archetype: 'corgi', confidence: 0.4, traitScores: quietTraits });
      expect(snapshot.stateLabel).toBe('稳场推进型');
    });

    it('falls back to threshold derivation for an unknown archetype', () => {
      const snapshot = deriveSocialSnapshot({ archetype: 'rabbit', confidence: 0.9, traitScores: quietTraits });
      expect(snapshot.stateLabel).toBe('稳场推进型');
    });
  });

/**
 * Regression lock for the per-archetype reading layer (2026-11-17).
 *
 * The seven behavioural states are a bucket. Reading a 人脉蛛 through the
 * 局内升温型 bucket described somebody else, and that mismatch is why the copy
 * kept collapsing into Barnum lines. Each archetype now carries its own five
 * beats; states stay as the fallback for blends and low confidence.
 */
describe('per-archetype readings', () => {
  const DECLARED_STATE: Record<string, string> = {
    corgi: '快热带动型',
    rooster: '稳场推进型',
    hamster_praise: '快热带动型',
    fox: '灵感破冰型',
    dolphin_calm: '稳场推进型',
    spider: '局内升温型',
    koala: '慢热深聊型',
    octopus: '灵感破冰型',
    owl: '慢热深聊型',
    elephant: '稳场推进型',
    turtle: '低耗观察型',
    cat: '低耗观察型',
  };

  const TACTIC_TOKENS = /下次|进局|第一轮|开场|破冰|活动|社交|局/;

  /**
   * Lock: the threshold bands must reproduce every declared label.
   *
   * The probe passes an unknown archetype id on purpose — that forces the
   * derivation path instead of the registry-first shortcut. Before the
   * 2026-11-17 recalibration, 9 of 12 derived a state their own card did not
   * declare, so a blended reading described a different person than the card
   * named. This asserts both sides of that contract stay in agreement.
   */
  it('derives every declared state from its own trait profile', () => {
    for (const [archetype, state] of Object.entries(DECLARED_STATE)) {
      const { traitProfile } = archetypeRegistry[archetype as keyof typeof archetypeRegistry].profile;
      const snapshot = deriveSocialSnapshot({
        archetype: 'threshold-probe',
        confidence: 0.9,
        traitScores: {
          affinity: traitProfile.A,
          conscientiousness: traitProfile.C,
          emotionalStability: traitProfile.E,
          openness: traitProfile.O,
          extraversion: traitProfile.X,
          positivity: traitProfile.P,
        },
      });
      expect(snapshot.stateLabel, archetype).toBe(state);
    }
  });

  const readings = Object.entries(DECLARED_STATE).map(([archetype, state]) => ({ archetype, state }));

  const fixtures = readings.map(({ archetype }) => {
    const input: ArchetypeAnalysisInput = {
      archetype,
      confidence: 0.9,
      traitScores: {
        affinity: 50,
        openness: 50,
        conscientiousness: 50,
        emotionalStability: 50,
        extraversion: 50,
        positivity: 50,
      },
    };
    const snapshot = deriveSocialSnapshot(input);
    return { archetype, input, snapshot, beats: parseAnalysisResponse('not-json', input).analysis.split('\n') };
  });

  it.each(fixtures)('$archetype reads its own eight beats', ({ archetype, snapshot, beats }) => {
    expect(snapshot.stateLabel).toBe(DECLARED_STATE[archetype]);
    // name, scene, reason, misread, condition, shape, order, practice.
    expect(beats).toHaveLength(8);
    // The card is titled with the archetype name, so beat 1 defines it in one
    // job. The name-origin note was removed with ARCHETYPE_NOTES.
    expect(beats[0]).toBe(snapshot.definitionLine);
    expect(beats[0]).toMatch(/^你是「[^」]+」/);
    // The trait evidence keeps its own beat: the six-cell grid above the body
    // prints every score, and this is the only sentence that says what the
    // shape looks like in behaviour.
    expect(beats[5]).toBe(snapshot.traitLens);
    expect(beats[6]).toBe(snapshot.tensionLine);
    expect(beats[3]).toBe(snapshot.misreadLine);
    expect(beats[7]).toBe(snapshot.practiceLine);
    for (const beat of beats) {
      expect(beat.length).toBeGreaterThan(0);
      // A beat may close on a quoted line ("…没什么。"), so the period can sit
      // just inside the closing quote.
      expect(beat).toMatch(/。[”"]?$/);
      expect(beat).not.toMatch(TACTIC_TOKENS);
    }
    expect(beats.join('\n').length).toBeLessThanOrEqual(760);
  });

  it('describes both ends of the six dimensions without scoring the reader', () => {
    const profiles: Array<ArchetypeAnalysisInput['traitScores']> = [
      { affinity: 88, openness: 72, conscientiousness: 95, emotionalStability: 80, extraversion: 90, positivity: 84 },
      { affinity: 30, openness: 22, conscientiousness: 38, emotionalStability: 28, extraversion: 18, positivity: 25 },
      { affinity: 50, openness: 50, conscientiousness: 50, emotionalStability: 50, extraversion: 50, positivity: 50 },
    ];

    for (const traitScores of profiles) {
      const input: ArchetypeAnalysisInput = { archetype: 'elephant', confidence: 0.9, traitScores };
      const snapshot = deriveSocialSnapshot(input);
      const beats = parseAnalysisResponse('not-json', input).analysis.split('\n');

      // One vocabulary, shared with the grid. The server used to print
      // 情绪稳定性 / 外向性 / 正能量性 while the cells above said 稳定感 / 外向度 /
      // 快乐值, so the same screen carried two names per axis.
      expect(beats.join('\n')).not.toMatch(/情绪稳定性|外向性|正能量性/);

      // The two ends are named against this person's own spread.
      const scores = Object.values(traitScores);
      if (Math.min(...scores) >= 68) {
        expect(snapshot.traitLens).toContain('六项都在高位');
      } else if (Math.max(...scores) <= 45) {
        expect(snapshot.traitLens).toContain('六项都没有特别高');
      } else {
        expect(snapshot.traitLens).toContain('最明显');
      }

      // The regression the card was reported for: a limitation was the loudest
      // word in the reading. The quiet end is now described, never scored.
      expect(snapshot.traitLens).not.toContain('最费劲');
      expect(snapshot.traitLens).not.toContain('最省力');
      expect(snapshot.traitLens).not.toContain('按场合调度');
      expect(snapshot.traitLens).not.toContain('最顺手');
      expect(snapshot.traitLens).not.toContain('收着');

      // The ordering beat states timing, not a claim that the archetype causes
      // it — "你像「X」，大概就是从这儿看出来的" was a tautology with a name in
      // it, and the name is already explained by beat 1.
      expect(snapshot.tensionLine).toContain('别人先看见的是');
      expect(snapshot.tensionLine).not.toContain('默认先出来');
      expect(snapshot.tensionLine).not.toContain('露头');
      expect(snapshot.tensionLine).not.toContain('「');
      // Naming the middle three without describing them was filler.
      expect(snapshot.traitLens).not.toContain('中间');

      expect(beats[5]).toBe(snapshot.traitLens);
      expect(beats[6]).toBe(snapshot.tensionLine);
      expect(beats[beats.length - 1]).toBe(snapshot.practiceLine);
    }
  });

  it('still explains the printed name when the result is a blend', () => {
    // A blended result keeps the threshold state's four layers, but the card is
    // still titled with the primary archetype. Before 2026-12-01 the blend path
    // dropped the name's definition, so the reading opened without ever saying
    // what the title meant.
    const input: ArchetypeAnalysisInput = {
      archetype: 'elephant',
      secondaryArchetype: 'octopus',
      confidence: 0.9,
      traitScores: {
        affinity: 50,
        openness: 50,
        conscientiousness: 70,
        emotionalStability: 70,
        extraversion: 40,
        positivity: 50,
      },
    };
    const snapshot = deriveSocialSnapshot(input);
    const beats = parseAnalysisResponse('not-json', input).analysis.split('\n');

    expect(beats[0]).toMatch(/^你是「靠谱大象」/);
    expect(beats[0]).toBe(snapshot.definitionLine);
    // The four layers still come from the derived state, not from one animal.
    expect(snapshot.sceneLens).toMatch(/^你在的时候，房间不会突然散掉/);
  });

  it('gives every archetype distinct copy, including those sharing a state', () => {
    const signals = new Set(fixtures.map(({ snapshot }) => snapshot.sceneLens));
    const verdicts = new Set(fixtures.map(({ snapshot }) => snapshot.verdictLine));
    const definitions = new Set(fixtures.map(({ snapshot }) => snapshot.definitionLine));

    expect(signals.size).toBe(fixtures.length);
    expect(verdicts.size).toBe(fixtures.length);
    expect(definitions.size).toBe(fixtures.length);
  });
});
});
