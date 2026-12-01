/**
 * Interest implications — one honest inference layer between a tapped
 * interest and a sentence about the user.
 *
 * The card may state what an activity IS (a fact: hotpot is a shared pot,
 * KTV needs someone to take the mic) and what a set of such activities has
 * in common (arithmetic over curated facets). It may not claim a trait, a
 * motive, or a future outcome. That distinction is why this layer exists as
 * data instead of as freer prose: every clause is traceable to a facet.
 *
 * Facet scales (all 1–3, curated per activity, not per user):
 *  - group:     1 独自/一对一 · 2 三五熟人 · 3 一桌人（含陌生人）
 *  - energy:    1 安静 · 2 有起伏 · 3 热闹
 *  - structure: 1 自由聊 · 2 有主题 · 3 有规则/剧本
 *
 * `scene` is a short factual picture of the activity, used verbatim in copy.
 */

import { INTEREST_TAXONOMY } from './interests';

export interface InterestImplication {
  /** Factual picture of the activity, 6–20 chars, no second-person address. */
  scene: string;
  group: 1 | 2 | 3;
  energy: 1 | 2 | 3;
  structure: 1 | 2 | 3;
}

/** Keyed by INTEREST_TAXONOMY id. Unknown ids simply contribute nothing. */
export const INTEREST_IMPLICATIONS: Record<string, InterestImplication> = {
  // ── food ──
  hotpot: { scene: '一桌人各涮各的，谁都能插一句', group: 3, energy: 3, structure: 1 },
  bbq: { scene: '烟一起就得挨着坐，边烤边聊', group: 3, energy: 3, structure: 1 },
  cantonese: { scene: '一盅两件慢慢续，急不来', group: 2, energy: 1, structure: 1 },
  japanese: { scene: '东西是分好的，话得自己找', group: 2, energy: 1, structure: 1 },
  western: { scene: '一人一份，适合两个人对着聊', group: 1, energy: 1, structure: 1 },
  dessert: { scene: '坐下来先拍照，再慢慢吃', group: 1, energy: 1, structure: 1 },
  coffee: { scene: '一杯能坐一下午，话多话少都行', group: 1, energy: 1, structure: 1 },
  food_hunting: { scene: '要一起研究菜单、比较、再决定', group: 2, energy: 2, structure: 1 },
  private_kitchen: { scene: '一桌菜围着一个主题，主人得安排', group: 2, energy: 1, structure: 1 },
  wine: { scene: '灯光暗下来，聊天自然放慢', group: 2, energy: 2, structure: 1 },

  // ── play ──
  script_kill: { scene: '有本子有角色，得开口才能推进', group: 3, energy: 2, structure: 3 },
  escape_room: { scene: '关在一个房间里，必须一起想办法', group: 2, energy: 2, structure: 3 },
  board_games: { scene: '规则摆桌上，输赢都能笑', group: 2, energy: 2, structure: 3 },
  ktv: { scene: '谁都得抢一次麦，安静的人也有歌', group: 3, energy: 3, structure: 1 },
  gaming: { scene: '并排坐着，配合比说话更重要', group: 2, energy: 2, structure: 3 },
  live_house: { scene: '人挤在一起，音乐替大家说话', group: 3, energy: 3, structure: 1 },
  bar: { scene: '站着也能聊，串桌是常事', group: 3, energy: 2, structure: 1 },
  werewolf: { scene: '一轮一轮发言，藏和猜都是游戏', group: 3, energy: 2, structure: 3 },

  // ── sports ──
  hiking: { scene: '一路走一路聊，累了就自然换伴', group: 2, energy: 2, structure: 1 },
  fitness: { scene: '各练各的，偶尔互相递一句', group: 1, energy: 1, structure: 2 },
  climbing: { scene: '一个在上面，一群人在下面看', group: 1, energy: 2, structure: 2 },
  camping: { scene: '搭好天幕，时间就慢下来', group: 2, energy: 1, structure: 1 },
  extreme_sports: { scene: '要信任队友，也要有人先迈一步', group: 1, energy: 3, structure: 2 },
  sailing: { scene: '一条船上，分工清楚了才走得远', group: 2, energy: 2, structure: 2 },
  cycling: { scene: '前后错开，红灯时才能说上两句', group: 2, energy: 1, structure: 1 },

  // ── culture ──
  exhibition: { scene: '各看各的，走到同一幅前才交换一句', group: 1, energy: 1, structure: 1 },
  music: { scene: '自己练的时候多，合起来才有意思', group: 1, energy: 1, structure: 2 },
  theater: { scene: '灯一暗就只剩台上，散场才聊', group: 1, energy: 1, structure: 2 },
  cinema: { scene: '两小时不说话，出来才讨论', group: 1, energy: 1, structure: 2 },
  flea_market: { scene: '边逛边翻，摊主也能聊两句', group: 2, energy: 1, structure: 1 },
  standup: { scene: '一屋子人一起笑，笑点就是话题', group: 3, energy: 3, structure: 1 },
  concert: { scene: '几万人一起唱，陌生人也能击掌', group: 3, energy: 3, structure: 2 },
  binge_watch: { scene: '一个人追到半夜，第二天找人聊', group: 1, energy: 1, structure: 2 },

  // ── life ──
  photography: { scene: '为了一个光等很久，同行的人才懂', group: 1, energy: 1, structure: 1 },
  diy: { scene: '手上有活，话就变得随意', group: 1, energy: 1, structure: 2 },
  vintage: { scene: '一件件翻，讲究的人会讲来历', group: 1, energy: 1, structure: 1 },
  travel: { scene: '行程捆在一起，脾气藏不住', group: 2, energy: 2, structure: 1 },
  pets: { scene: '话题从猫狗开始，很难冷场', group: 1, energy: 1, structure: 1 },
  citywalk: { scene: '走到哪算哪，路边就是话题', group: 1, energy: 1, structure: 1 },
  fashion: { scene: '穿什么先说话，再聊为什么', group: 1, energy: 1, structure: 1 },
  beauty: { scene: '互相试、互相看，评价很直接', group: 1, energy: 1, structure: 1 },

  // ── growth ──
  reading: { scene: '一个人读完，才有一肚子想说', group: 1, energy: 1, structure: 1 },
  tech: { scene: '新东西先自己摸，再找人讨论', group: 1, energy: 1, structure: 1 },
  podcasts: { scene: '耳朵里有人讲，随时可以暂停', group: 1, energy: 1, structure: 1 },
  variety: { scene: '追的是梗，聊起来全是共同语言', group: 1, energy: 2, structure: 1 },
  career: { scene: '聊的是选择和代价，不太闲聊', group: 2, energy: 1, structure: 2 },
  startup: { scene: '想法要落地，得有人一起扛', group: 2, energy: 2, structure: 2 },
  language: { scene: '得开口练，错了才有进步', group: 1, energy: 1, structure: 2 },
};

export type InterestShapeAxis = 'group' | 'energy' | 'structure';

export interface InterestShapeInput {
  topicId: string;
  label: string;
  /** 3 / 10 / 25 — INTEREST_HEAT_BY_LEVEL. */
  heat: number;
}

export interface InterestShapeAnchor {
  label: string;
  /** Factual picture of that activity (verbatim from INTEREST_IMPLICATIONS). */
  scene: string;
}

export interface InterestShape {
  /** Weighted mean facet values, rounded to the nearest whole step. */
  group: 1 | 2 | 3;
  energy: 1 | 2 | 3;
  structure: 1 | 2 | 3;
  /** Axes on which every counted selection sits in the same bucket. */
  agreed: InterestShapeAxis[];
  /** Up to two activities, in the order the caller supplied them. */
  anchors: InterestShapeAnchor[];
}

function roundFacet(value: number): 1 | 2 | 3 {
  if (value >= 2.5) return 3;
  if (value >= 1.5) return 2;
  return 1;
}

/**
 * Aggregate the user's own selections into one shape. Returns null when the
 * evidence is too thin to say anything: fewer than two mapped interests, or
 * no selection above the lowest tier.
 */
export function deriveInterestShape(
  selections: readonly InterestShapeInput[],
): InterestShape | null {
  // Selections can arrive with a legacy or prefixed id (the onboarding payload
  // is not the taxonomy's own key space), so fall back to the canonical label
  // before giving up on a row.
  const facetFor = (input: InterestShapeInput): InterestImplication | undefined => {
    const direct = INTEREST_IMPLICATIONS[input.topicId];
    if (direct) return direct;
    const canonical = INTEREST_TAXONOMY.find((interest) => interest.label === input.label);
    return canonical ? INTEREST_IMPLICATIONS[canonical.id] : undefined;
  };

  const mapped = selections
    .map((s) => ({ ...s, facet: facetFor(s) }))
    .filter((s): s is InterestShapeInput & { facet: InterestImplication } => !!s.facet);
  if (mapped.length < 2) return null;
  if (!mapped.some((s) => s.heat >= 10)) return null;

  const total = mapped.reduce((sum, s) => sum + Math.max(1, s.heat), 0);
  const mean = (axis: InterestShapeAxis) =>
    mapped.reduce((sum, s) => sum + s.facet[axis] * Math.max(1, s.heat), 0) / total;

  const agreed: InterestShapeAxis[] = [];
  for (const axis of ['group', 'energy', 'structure'] as const) {
    const buckets = new Set(mapped.map((s) => s.facet[axis]));
    if (buckets.size === 1) agreed.push(axis);
  }

  return {
    group: roundFacet(mean('group')),
    energy: roundFacet(mean('energy')),
    structure: roundFacet(mean('structure')),
    agreed,
    anchors: mapped.slice(0, 3).map((s) => ({ label: s.label, scene: s.facet.scene })),
  };
}

const SHAPE_TAILS: Record<string, string> = {
  'group:3': '这些事都要人凑到一桌才成立',
  'group:2': '这些事都是三五个人的规模刚刚好',
  'group:1': '这些事一两个人就能玩得起来',
  'energy:3': '这些场合本来就不安静',
  'energy:2': '这些场合的节奏有起有落',
  'energy:1': '这些场合都不靠音量撑着',
  'structure:3': '这些事都有现成的规则可以跟着走',
  'structure:2': '这些事都有个由头，不用硬找话题',
  'structure:1': '这些事没有流程，聊到哪算哪',
};

export interface InterestLineOptions {
  /**
   * One answer text the user actually picked in the quiz. It rides along as a
   * second kind of evidence — quoted, never paraphrased, and prefixed with
   * 「你选过」 so the card never implies the user said it out loud.
   */
  answerText?: string;
}

/** Longest line the result card can wrap without crowding the stamp row. */
export const INTEREST_LINE_MAX = 96;
const INTEREST_LINE_MIN = 12;

function renderScenes(anchors: InterestShapeAnchor[]): string {
  return anchors.map((anchor) => `${anchor.label}是${anchor.scene}`).join('，');
}

function fitLine(answerText: string | undefined, scenes: string, tail: string): string | null {
  const quote = answerText ? `你选过「${answerText}」；` : '';
  const line = `${quote}${scenes}——${tail}。`;
  return line.length >= INTEREST_LINE_MIN && line.length <= INTEREST_LINE_MAX ? line : null;
}

/**
 * Render one inference line from the shape, using the chosen activities as the
 * evidence. Every clause is a fact about those activities plus arithmetic
 * over them — no trait, motive, or prediction. Returns null when the anchors
 * do not share an axis, because then there is nothing honest to say.
 */
export function renderInterestShapeLine(
  shape: InterestShape | null,
  options: InterestLineOptions = {},
): string | null {
  if (!shape) return null;
  const anchors = shape.anchors.slice(0, 3);
  if (anchors.length < 2) return null;

  // Prefer the axis the selections actually agree on; ties fall back to the
  // weighted mean because that is still arithmetic, not interpretation.
  const axis = shape.agreed[0];
  const tail = axis ? SHAPE_TAILS[`${axis}:${shape[axis]}`] : undefined;
  if (!tail) return null;

  // Degrade by width, not by value: a third anchor and the quiz answer are
  // both optional, so a long profile still yields a line that fits the card.
  return (
    fitLine(options.answerText, renderScenes(anchors), tail) ??
    fitLine(undefined, renderScenes(anchors), tail) ??
    fitLine(options.answerText, renderScenes(anchors.slice(0, 2)), tail) ??
    fitLine(undefined, renderScenes(anchors.slice(0, 2)), tail)
  );
}

export interface InterestContrastSide {
  label: string;
  scene: string;
  value: 1 | 2 | 3;
}

export interface InterestContrast {
  axis: InterestShapeAxis;
  high: InterestContrastSide;
  low: InterestContrastSide;
}

const CONTRAST_TAILS: Record<InterestShapeAxis, string> = {
  group: '一个得凑够一桌，一个一两个人就够',
  energy: '一个有动静，一个不靠音量',
  structure: '一个跟着规则走，一个聊到哪算哪',
};

/**
 * The common profile is mixed, not unanimous — 火锅 plus 阅读 share no bucket.
 * Rather than stay silent, name the difference: it is computed from the two
 * activities, not attributed to the person, and it says something the user
 * did not assemble themselves.
 */
export function deriveInterestContrast(
  selections: readonly InterestShapeInput[],
): InterestContrast | null {
  const mapped = selections
    .map((s) => {
      const direct = INTEREST_IMPLICATIONS[s.topicId];
      const canonical = direct
        ? undefined
        : INTEREST_TAXONOMY.find((interest) => interest.label === s.label);
      const facet = direct ?? (canonical ? INTEREST_IMPLICATIONS[canonical.id] : undefined);
      return facet ? { ...s, facet } : null;
    })
    .filter((s): s is InterestShapeInput & { facet: InterestImplication } => s !== null);
  if (mapped.length < 2) return null;
  if (!mapped.some((s) => s.heat >= 10)) return null;

  let best: { axis: InterestShapeAxis; spread: number; high: typeof mapped[number]; low: typeof mapped[number] } | null =
    null;
  for (const axis of ['group', 'energy', 'structure'] as const) {
    const high = mapped.reduce((a, b) => (b.facet[axis] > a.facet[axis] ? b : a));
    const low = mapped.reduce((a, b) => (b.facet[axis] < a.facet[axis] ? b : a));
    const spread = high.facet[axis] - low.facet[axis];
    if (spread >= 2 && (!best || spread > best.spread)) best = { axis, spread, high, low };
  }
  if (!best) return null;

  return {
    axis: best.axis,
    high: { label: best.high.label, scene: best.high.facet.scene, value: best.high.facet[best.axis] },
    low: { label: best.low.label, scene: best.low.facet.scene, value: best.low.facet[best.axis] },
  };
}

export function renderInterestContrastLine(
  contrast: InterestContrast | null,
  options: InterestLineOptions = {},
): string | null {
  if (!contrast) return null;
  const scenes = renderScenes([
    { label: contrast.high.label, scene: contrast.high.scene },
    { label: contrast.low.label, scene: contrast.low.scene },
  ]);
  const tail = CONTRAST_TAILS[contrast.axis];
  // Same width-first degradation as the unanimous line.
  return fitLine(options.answerText, scenes, tail) ?? fitLine(undefined, scenes, tail);
}
