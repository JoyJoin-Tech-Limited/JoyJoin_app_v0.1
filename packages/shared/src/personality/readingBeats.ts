/**
 * 气场精读 reading contract — one source of truth for the server copy, the
 * client renderer and the guardrail linter (2026-12-01).
 *
 * Why this file exists
 * -------------------
 * The reading used to carry emphasis that the client *guessed* with a keyword
 * list. 最费劲 matched that list, so the one sentence describing a limitation
 * was also the loudest thing on the card, printed in the brand accent. Emphasis
 * is a semantic claim about what the beat is saying; it cannot be recovered from
 * a lexicon. Beats now arrive pre-segmented by whoever wrote them.
 *
 * Emphasis rules encoded here:
 *   - only an `affirming` beat may carry an accent (`conclusion` span)
 *   - `caution` beats carry no accent at all, only muted ink
 *   - an accent can only be real speech (“…”) or an author-supplied substring;
 *     never a scored adjective, because 最费劲 is exactly the phrase that must
 *     not light up
 *   - the archetype name is decorated, never accented, and never underlined
 *     (it is not tappable)
 *
 * Copy rules the linter enforces (see `lintReadingCopy`):
 *   R1  describe how it works, not how good it is
 *   R2  the quiet end is a conditional switch, never a deficit
 *   R3  rankings are within the reader ("六项里"), never a population claim
 *   R4  negation points at the label or the misreading, never at the reader
 *   R5  no deficit vocabulary at all
 *   R6  a cost must be paired with what it buys
 *   R7  a specific object carries the paragraph
 *   R8  advice points back to a concrete behaviour
 *   R9  never tell the reader what to value
 *   R10 one beat, one job
 *   R11 every beat addresses the reader as "你" (no subjectless fragments)
 *   R12 plain punctuation only: no semicolons, dash runs, or parentheticals;
 *       every beat ends on a terminal stop
 */

export const READING_VERSION = 'reading-v4' as const;

export type ReadingBeatKey =
  | 'name'
  | 'scene'
  | 'reason'
  | 'misread'
  | 'condition'
  | 'shape'
  | 'order'
  | 'practice';

/**
 * Eight beats, in reading order. The definition leads because the card is
 * titled with the name. The trait shape keeps its own beat because the reader
 * spent a dozen questions on those six axes and never hears what they add up
 * to otherwise; the ordering beat names the one trade-off that gives the shape
 * a direction. They were merged into `reason` for a day (2026-12-01) and the
 * body lost the only sentence that explained the grid above it.
 */
export const READING_BEAT_ORDER: ReadingBeatKey[] = [
  'name',
  'scene',
  'reason',
  'misread',
  'condition',
  'shape',
  'order',
  'practice',
];

/**
 * Micro-labels replace the bare 01/02/03 numerals. A numeral is a table row; a
 * label tells the reader what the paragraph is doing, which is the whole point
 * of an executive summary.
 */
export const READING_BEAT_LABELS: Record<ReadingBeatKey, string> = {
  name: '名字',
  scene: '场景',
  reason: '原因',
  misread: '误会',
  condition: '条件',
  shape: '六维',
  order: '顺序',
  practice: '试试',
};

/** Whether the beat reads as a strength, a plain description, or a cost. */
export type ReadingPolarity = 'affirming' | 'neutral' | 'caution';

/**
 * Polarity is a property of the SLOT, not of the sentence: the 误会 beat is
 * always the cost, whichever archetype wrote it. Encoding it per slot means a
 * model-written beat cannot accidentally promote itself to an accent-eligible
 * one just by sounding upbeat.
 */
export const READING_BEAT_POLARITY: Record<ReadingBeatKey, ReadingPolarity> = {
  name: 'affirming',
  scene: 'neutral',
  reason: 'neutral',
  misread: 'caution',
  condition: 'affirming',
  shape: 'neutral',
  order: 'neutral',
  practice: 'affirming',
};

/**
 * Grouping for the sheet's point list — what each beat is DOING for the reader,
 * not what it is about. The three groups carry different visual weight on the
 * card: `core` is what the reading came to say, `aside` is the machinery behind
 * the six-dimension chart above it (a footnote, indented and set smaller), and
 * `exit` hands the reader something to do next.
 *
 * Weights are expressed as layout (rules, indentation, spacing), never as colour
 * or size on the first three: the moment one core beat outranks its neighbours,
 * the sheet is back to the failure this grouping exists to fix — a loudest line
 * that is not necessarily the truest one.
 */
export type ReadingBeatGroup = 'core' | 'aside' | 'exit';

export const READING_BEAT_GROUP: Record<ReadingBeatKey, ReadingBeatGroup> = {
  name: 'core',
  scene: 'core',
  reason: 'core',
  misread: 'core',
  shape: 'aside',
  order: 'aside',
  condition: 'exit',
  practice: 'exit',
};

export type ReadingTone = 'plain' | 'name' | 'conclusion';

export interface ReadingSpan {
  text: string;
  tone: ReadingTone;
}

export interface ReadingBeat {
  key: ReadingBeatKey;
  label: string;
  text: string;
  polarity: ReadingPolarity;
  spans: ReadingSpan[];
}

const ARCHETYPE_NAME_TOKEN = /「[^」]{1,12}」/g;
/**
 * Real speech. The reading quotes what the reader would actually say (“这个我
 * 需要搭把手”), and that line is the one thing worth pointing at: it is the exit,
 * not a score. Matching is punctuation, not vocabulary, so it cannot drift onto
 * an evaluation the way a keyword list did.
 */
const SPOKEN_TOKEN = /“[^”]{2,24}”/g;

/**
 * Segments one beat into render spans.
 *
 * `emphasis` is an explicit substring chosen by the copy author. There is no
 * inference: a beat with no author-supplied emphasis renders as plain prose plus
 * its archetype name and one quoted line. Passing `emphasis` on a `caution` beat
 * is ignored — that guard is the direct fix for the 最费劲-in-purple report.
 */
export function buildReadingSpans(
  text: string,
  options: { emphasis?: string; polarity?: ReadingPolarity } = {},
): ReadingSpan[] {
  const source = text.trim();
  if (!source) return [];

  const polarity = options.polarity ?? 'neutral';
  const nameRanges: Array<{ start: number; end: number }> = [];
  for (const match of source.matchAll(ARCHETYPE_NAME_TOKEN)) {
    const start = match.index ?? 0;
    nameRanges.push({ start, end: start + match[0].length });
  }

  // Speech only counts on beats that affirm. A quoted line inside a caution beat
  // (“没什么”, “我都行”) is the misreading being named, not an exit worth
  // pointing at.
  const spokenRanges: Array<{ start: number; end: number }> = [];
  if (polarity === 'affirming') {
    for (const match of source.matchAll(SPOKEN_TOKEN)) {
      const start = match.index ?? 0;
      spokenRanges.push({ start, end: start + match[0].length });
    }
  }

  let accent: { start: number; end: number } | null = null;
  const emphasis = options.emphasis?.trim();
  if (polarity === 'affirming' && emphasis) {
    const at = source.indexOf(emphasis);
    const overlapsName = nameRanges.some((range) => at >= range.start && at < range.end);
    const overlapsSpoken = spokenRanges.some((range) => at >= range.start && at < range.end);
    if (at !== -1 && !overlapsName && !overlapsSpoken) {
      accent = { start: at, end: at + emphasis.length };
    }
  }

  const boundaries = [...nameRanges.map((range) => ({ ...range, tone: 'name' as const })),
    ...spokenRanges.map((range) => ({ ...range, tone: 'conclusion' as const })),
    ...(accent ? [{ ...accent, tone: 'conclusion' as const }] : [])]
    .sort((a, b) => a.start - b.start);

  const spans: ReadingSpan[] = [];
  let cursor = 0;

  for (const boundary of boundaries) {
    if (boundary.start < cursor) continue; // overlapping matches: first wins
    if (boundary.start > cursor) {
      spans.push({ text: source.slice(cursor, boundary.start), tone: 'plain' });
    }
    spans.push({ text: source.slice(boundary.start, boundary.end), tone: boundary.tone });
    cursor = boundary.end;
  }

  if (cursor < source.length) {
    spans.push({ text: source.slice(cursor), tone: 'plain' });
  }

  return spans;
}

export function buildReadingBeat(
  text: string,
  key: ReadingBeatKey,
  options: { polarity?: ReadingPolarity; emphasis?: string } = {},
): ReadingBeat {
  const polarity = options.polarity ?? READING_BEAT_POLARITY[key];
  const trimmed = text.trim();
  return {
    key,
    label: READING_BEAT_LABELS[key],
    text: trimmed,
    polarity,
    spans: buildReadingSpans(trimmed, { emphasis: options.emphasis, polarity }),
  };
}

/**
 * Builds the six-beat payload from authored copy. `beats` is sparse on purpose:
 * a blend has no single `name` correction, and a missing beat must stay missing
 * rather than render an empty labelled row.
 */
export function buildReadingBeats(
  beats: Partial<Record<ReadingBeatKey, { text: string; polarity?: ReadingPolarity; emphasis?: string }>>,
): ReadingBeat[] {
  return READING_BEAT_ORDER.filter((key) => beats[key]?.text?.trim()).map((key) => {
    const entry = beats[key]!;
    return buildReadingBeat(entry.text, key, {
      polarity: entry.polarity ?? READING_BEAT_POLARITY[key],
      emphasis: entry.emphasis,
    });
  });
}

/**
 * Splits an already-joined reading back into paragraphs. Single-paragraph
 * payloads (older caches) fall back to sentence beats so the lead still carries
 * display weight instead of becoming a wall of body copy.
 */
export function splitReadingLines(analysis: string): string[] {
  const raw = analysis.trim();
  if (!raw) return [];

  const paragraphs = raw
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (paragraphs.length > 1) return paragraphs;

  const sentences = raw
    .match(/[^。！？]+[。！？]?/g)
    ?.map((part) => part.trim())
    .filter(Boolean) ?? [];
  return sentences.length > 1 ? sentences : [raw];
}

/** Canonical six-dimension names, shared with the result grid so one screen
 *  never carries two names for the same axis. */
export const READING_TRAIT_LABELS = {
  affinity: '亲和力',
  openness: '开放性',
  conscientiousness: '责任心',
  emotionalStability: '稳定感',
  extraversion: '外向度',
  positivity: '快乐值',
} as const;

export const READING_TRAIT_ORDER = [
  'affinity',
  'openness',
  'conscientiousness',
  'emotionalStability',
  'extraversion',
  'positivity',
] as const;

/**
 * Deficit vocabulary. A reading may describe a cost, but it may not score the
 * reader against a norm. These words turn a description into a verdict, and the
 * verdict is always someone else's ruler.
 */
export const READING_DEFICIT_WORDS = [
  '最费劲',
  '最吃力',
  '短板',
  '不足',
  '欠缺',
  '缺陷',
  '比不上',
  '不够好',
  '太差',
  '弱点',
  '拖后腿',
  '劣势',
  '硬伤',
  '很差',
  '太弱',
] as const;

/** Template residue — phrases that describe the copy instead of the person. */
export const READING_TEMPLATE_SMELLS = [
  '这套方式',
  '按场合调度',
  '同一个走向',
  '情绪价值',
  '关系条件',
  '这一拍',
  '这套机制',
] as const;

/** Structural frames that make twelve different people read like one filled-in form. */
export const READING_TEMPLATE_PATTERNS: RegExp[] = [
  /「[^」]{1,12}」不是[^。]{1,24}。是/,
  /让你[^。]{1,24}的，是/,
  /想动一下的话/,
  /^(?:「[^」]{1,12}」)?(?:这名字|这个称呼|这三个字|四个字)/m,
  /重点不在[^。]{1,24}，?在/,
];

/**
 * The correction shape: "不是 A，是 B" / "不靠 A，你靠 B".
 *
 * The name beat bans this shape outright in the prompt, because a generated
 * reading is one card and there is no set to average it against. The curated
 * tables are the opposite case: a dozen entries written together, where the
 * twelfth use of one shape is what makes twelve people read as one template.
 *
 * So the table-level rule is a quota, not a ban — one honest refutation of a
 * real misreading is the best sentence in the set, and deleting it to satisfy a
 * linter is how copy gets worse while the gate goes green. `check-reading-copy`
 * enforces the quota over the name-beat corpus (definitions + state verdicts).
 */
export const READING_CORRECTION_SHAPE = /(?:不是|不靠|不在)[^。！？]{1,24}[，,](?:而)?(?:是|靠|在)/;
export const READING_CORRECTION_SHAPE_QUOTA = 1;

/** Second-person accusations. The reading never grades the reader.
 *  `你太会… / 你太能…` is praise (你太会接话了), not a verdict, so the pattern
 *  excludes the ability verbs rather than banning the whole 你太 stem. */
export const READING_JUDGE_PATTERNS: RegExp[] = [
  /你太(?!会|能|擅长|习惯|懂)[\u4e00-\u9fff]{1,4}/,
  /你不够[\u4e00-\u9fff]{1,4}/,
  /你缺乏[\u4e00-\u9fff]{1,4}/,
  /你缺少[\u4e00-\u9fff]{1,4}/,
  /你需要改/,
  /你应该更/,
  /你就是[\u4e00-\u9fff]{1,3}型/,
  /你总是/,
  /你从来不/,
  /你常常/,
  /你很少/,
  /你输在/,
  /很多人/,
];

export interface ReadingLintResult {
  ok: boolean;
  issues: string[];
}

/**
 * Shared linter: run by the server before a reading leaves the module, and by
 * `scripts/check/check-reading-copy.mjs` over the curated tables.
 */
export function lintReadingCopy(text: string): ReadingLintResult {
  const issues: string[] = [];

  for (const word of READING_DEFICIT_WORDS) {
    if (text.includes(word)) issues.push(`deficit:${word}`);
  }
  for (const smell of READING_TEMPLATE_SMELLS) {
    if (text.includes(smell)) issues.push(`template:${smell}`);
  }
  for (const pattern of READING_TEMPLATE_PATTERNS) {
    const match = text.match(pattern);
    if (match) issues.push(`template-pattern:${match[0]}`);
  }
  for (const pattern of READING_JUDGE_PATTERNS) {
    const match = text.match(pattern);
    if (match) issues.push(`judge:${match[0]}`);
  }
  if (/[!！]/.test(text)) issues.push('tone:exclamation');

  const terminal = text.replace(/[”」』）)]+$/g, '');
  if (!text.includes('你')) issues.push('subject:missing-you');
  if (/[；;]/.test(text)) issues.push('punct:semicolon');
  if (/——|--/.test(text)) issues.push('punct:dash-run');
  if (/[（(]/.test(text)) issues.push('punct:parenthetical');
  if (!/[。？?！!…]$/.test(terminal)) issues.push('punct:no-terminal-stop');

  return { ok: issues.length === 0, issues };
}
