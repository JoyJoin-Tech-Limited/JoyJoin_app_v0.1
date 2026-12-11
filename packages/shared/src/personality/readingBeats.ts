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
  // 2026-12-11: the trait layer used tool/timing metaphors — a quality was
  // "most handy", a late trait "came out", the quiet end was "kept". They read
  // as machinery, not as a person. The trait copy now says 最明显 / 先被看见.
  '最顺手',
  '默认先出来',
  '先出来的是',
  '收着',
  '露头',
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

/**
 * Live metaphors: the reader can still see the body or the object in the word.
 * 「扛不住」 is not on this list — nobody pictures a shoulder when reading it, and
 * the plain replacement (`承受不了`) is longer and colder. 「掏空」 is on it, because
 * the sentence owes an answer to "who is emptying, and what is being emptied",
 * and copy that has no answer is decoration wearing a scene's clothes.
 *
 * Scope note: this list runs on portrait copy only (see `lintPortraitCopy`). Two
 * shipped beats already use 「先把自己递出去」 and 「不必一直兜底」; turning the check
 * on for the reading would fail today's copy instead of preventing tomorrow's.
 */
export const READING_LIVE_METAPHOR_WORDS = [
  '掏空',
  '递出去',
  '把话递',
  '走一圈',
  '装下',
  '消化',
  '捡起来',
  '还给他',
  '兜底',
  '顶上去',
  '放长',
  '塞进去',
  '攒',
] as const;

/**
 * The exemption half of the metaphor audit: body-derived words that Chinese has
 * already lexicalised. They describe a state, carry no image, and every plain
 * replacement is longer (`撑不住` → `无法一直维持`) or vaguer. Writers check the
 * verb test against this list before reaching for a rewrite; the machine check
 * only enforces `READING_LIVE_METAPHOR_WORDS`, so the two lists must stay
 * disjoint.
 */
export const READING_LEXICALIZED_BODY_WORDS = [
  '扛不住',
  '撑不住',
  '顶不住',
  '受不了',
  '缓过来',
  '缓一天',
  '喘口气',
  '松一口气',
  '坐不住',
  '待不住',
  '憋不住',
  '接话',
  '接得上',
  '搭话',
  '插话',
  '凑过去',
  '挪开',
  '退开',
  '站到边上',
  '放开',
] as const;

/**
 * Portrait metrics. The 图鉴 word entries are a different surface from the eight
 * beats: third person, no 「你」, one paragraph per dimension, argued rather than
 * addressed. Concision alone made the first drafts read as a list — every
 * sentence 17–21 characters, every sentence parallel to the last, nothing
 * subordinate to anything. These four numbers are the sentence-level half of the
 * register; the dimension skeleton is the structural half.
 *
 * Calibrated against a count of all 39 sections across 16personalities' sixteen
 * Chinese type pages (351 sentences): median sentence 36 characters, mean 37.4,
 * p90 55, 2% of sentences under 16 characters, 1.82 commas per sentence. The
 * shortest section on the site (ESTJ 更大的责任, 139 characters) is three
 * sentences of 40 / 56 / 43; ISFJ 忠诚的禀赋 (132 characters) is three of
 * 27 / 51 / 54. A 130-character Chinese section is therefore four sentences and
 * roughly 33 characters each, not seven of nineteen.
 *
 * The first drafts were written to 22 and read as a list. At 120–160 characters
 * a 30-character average makes more than five sentences impossible, so the two
 * numbers below are the same constraint seen from two sides; the sentence count
 * is kept separate because "six sentences" is the failure a writer can act on.
 */
export const PORTRAIT_MIN_CHARS = 120;
export const PORTRAIT_MAX_CHARS = 160;
export const PORTRAIT_MIN_AVG_SENTENCE_CHARS = 30;
export const PORTRAIT_MIN_LONGEST_SENTENCE_CHARS = 40;
export const PORTRAIT_MAX_SENTENCES = 5;

const PROSE_PUNCTUATION = /[，。！？：；、,.!?:;“”「」\u300E\u300F（）()《》…—\-\s]/g;

/** Characters that carry prose. Punctuation and layout are not counted. */
export function countProseChars(text: string): number {
  return text.replace(PROSE_PUNCTUATION, '').length;
}

/** Head-final Chinese: a sentence ends on 。！？ and the marks inside quotes stay inside. */
export function splitProseSentences(text: string): string[] {
  return text
    .split(/[。！？]/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export interface ReadingLintResult {
  ok: boolean;
  issues: string[];
}

/**
 * Rhetorical shapes that turn a finding into a performance. They are not
 * archetype-specific: the 2026-12-11 report was a 树洞考拉 blending into
 * 靠谱大象, but the same three shapes can be written about any pair.
 *
 * 2026-12-11 reader feedback: 「树洞考拉和靠谱大象之间，差的就是那一步：一个先
 * 听，一个先扛。」 It reads as abrupt because "那一步" was never named anywhere,
 * and as unscientific because two archetype names were turned into a riddle
 * instead of a finding.
 *
 * The rules live here rather than in the prompt so every reader — the eight
 * beats, the opening paragraph, short copy, the share card — shares one gate.
 * Prompt wording only lowers the probability; this list decides.
 */
export const READING_RHETORIC_PATTERNS: Array<{ code: string; pattern: RegExp }> = [
  // Deictic with no antecedent: the "step" is never named in the sentence.
  { code: 'deixis:unresolved-step', pattern: /差的?(?:就)?是(?:那|这)一步|就是(?:那|这)一步/ },
  // "A 和 B 之间，差的是…" ranks two archetypes instead of describing a person.
  { code: 'compare:between-archetypes', pattern: /之间[，,]?\s*(?:只差|差的?是|差的?就是|差的?就在)/ },
  // Colon followed by a matched pair turns one finding into rhetoric.
  { code: 'rhetoric:colon-pair', pattern: /：\s*一个[^。]{1,14}，一个/ },
];

interface CopyLintOptions {
  /** The reading is written to the reader, so every beat addresses 「你」. */
  requireSecondPerson: boolean;
  /** Single sentences (tags, headlines) do not carry sentence-final punctuation. */
  requireTerminalStop: boolean;
  /** Deficit vocabulary only matters where a trait is being interpreted. */
  includeDeficitWords: boolean;
  /**
   * Second-person accusations (`你太…`, `你很少…`) only exist in the reading.
   * The portrait speaks about a type, never to the reader, so the same list
   * would only ever fire on `很多人` — which in third person is a report of how
   * other people misread the archetype, not a verdict on the reader.
   */
  includeJudgePatterns: boolean;
  /**
   * Live-metaphor vocabulary is portrait-only for now: two shipped beats use
   * 「先把自己递出去」 and 「不必一直兜底」, so enabling it everywhere would fail
   * the existing reading instead of preventing a new one.
   */
  includeMetaphorWords: boolean;
}

function collectCopyIssues(text: string, options: CopyLintOptions): string[] {
  const issues: string[] = [];

  if (options.includeDeficitWords) {
    for (const word of READING_DEFICIT_WORDS) {
      if (text.includes(word)) issues.push(`deficit:${word}`);
    }
  }
  for (const smell of READING_TEMPLATE_SMELLS) {
    if (text.includes(smell)) issues.push(`template:${smell}`);
  }
  if (options.includeMetaphorWords) {
    for (const word of READING_LIVE_METAPHOR_WORDS) {
      if (text.includes(word)) issues.push(`metaphor:${word}`);
    }
  }
  for (const pattern of READING_TEMPLATE_PATTERNS) {
    const match = text.match(pattern);
    if (match) issues.push(`template-pattern:${match[0]}`);
  }
  for (const { code, pattern } of READING_RHETORIC_PATTERNS) {
    if (pattern.test(text)) issues.push(code);
  }
  if (options.includeJudgePatterns) {
    for (const pattern of READING_JUDGE_PATTERNS) {
      const match = text.match(pattern);
      if (match) issues.push(`judge:${match[0]}`);
    }
  }
  if (/[!！]/.test(text)) issues.push('tone:exclamation');

  if (options.requireSecondPerson && !text.includes('你')) issues.push('subject:missing-you');
  if (/[；;]/.test(text)) issues.push('punct:semicolon');
  if (/——|--/.test(text)) issues.push('punct:dash-run');
  if (/[（(]/.test(text)) issues.push('punct:parenthetical');
  if (options.requireTerminalStop) {
    const terminal = text.replace(/[”」\u300F）)]+$/g, '');
    if (!/[。？?！!…]$/.test(terminal)) issues.push('punct:no-terminal-stop');
  }

  return issues;
}

/**
 * Shared linter: run by the server before a reading leaves the module, and by
 * `scripts/check/check-reading-copy.mjs` over the curated tables.
 */
export function lintReadingCopy(text: string): ReadingLintResult {
  const issues = collectCopyIssues(text, {
    requireSecondPerson: true,
    requireTerminalStop: true,
    includeDeficitWords: true,
    includeJudgePatterns: true,
    includeMetaphorWords: false,
  });
  return { ok: issues.length === 0, issues };
}

/**
 * The lighter gate for every other model-authored string on the result sheet:
 * `whyThisFits` (the opening paragraph), `headline`, `socialRole`, `bestScene`,
 * `microAction`, `shareLine`. None of them is a beat, but all of them print
 * next to one, and a single rhetorical sentence in any of them undoes the
 * report register of the whole card.
 *
 * Deficit vocabulary stays out of scope: these fields do not interpret a trait,
 * so a word like 不足 may be ordinary grammar instead of a verdict. The
 * rhetorical shapes and template residue are always residue.
 */
export function lintReportCopy(
  text: string,
  options: { requireSecondPerson?: boolean; requireTerminalStop?: boolean } = {},
): ReadingLintResult {
  const issues = collectCopyIssues(text, {
    requireSecondPerson: options.requireSecondPerson ?? false,
    requireTerminalStop: options.requireTerminalStop ?? false,
    includeDeficitWords: false,
    includeJudgePatterns: true,
    includeMetaphorWords: false,
  });
  return { ok: issues.length === 0, issues };
}

export interface PortraitLintOptions {
  minChars?: number;
  maxChars?: number;
  maxSentences?: number;
  /** Set to false for a short entry (a teaser, a share card) that is not a dimension paragraph. */
  enforceSentenceMetrics?: boolean;
}

/**
 * The 图鉴 word entry gate. Shares the vocabulary and punctuation lists with the
 * reading so one lint decides what the whole card may say, and adds the three
 * things that are true only of third-person copy:
 *
 *   1. no 「你」 at all — the entry describes a type. A single 你 turns the page
 *      back into an addressed reading and the reader loses the attribution
 *      buffer the entry exists to provide.
 *   2. the metaphor blacklist runs here, because third person has no shared
 *      scene: in a reading the reader's own memory fills a loose image, and in a
 *      portrait nothing does.
 *   3. sentence metrics. Concision is not the goal; the goal is a sentence long
 *      enough to carry a premise before it lands on a claim.
 */
export function lintPortraitCopy(
  text: string,
  options: PortraitLintOptions = {},
): ReadingLintResult {
  const minChars = options.minChars ?? PORTRAIT_MIN_CHARS;
  const maxChars = options.maxChars ?? PORTRAIT_MAX_CHARS;
  const maxSentences = options.maxSentences ?? PORTRAIT_MAX_SENTENCES;
  const enforceSentenceMetrics = options.enforceSentenceMetrics ?? true;

  const issues = collectCopyIssues(text, {
    requireSecondPerson: false,
    requireTerminalStop: true,
    includeDeficitWords: true,
    includeJudgePatterns: false,
    includeMetaphorWords: true,
  });

  if (text.includes('你')) issues.push('portrait:has-you');

  const chars = countProseChars(text);
  if (chars < minChars) issues.push(`portrait:too-short:${chars}`);
  if (chars > maxChars) issues.push(`portrait:too-long:${chars}`);

  if (enforceSentenceMetrics) {
    const lengths = splitProseSentences(text).map(countProseChars);
    if (lengths.length === 0) {
      issues.push('portrait:no-sentences');
    } else {
      if (lengths.length > maxSentences) {
        issues.push(`portrait:too-many-sentences:${lengths.length}`);
      }
      const average = lengths.reduce((sum, n) => sum + n, 0) / lengths.length;
      if (average < PORTRAIT_MIN_AVG_SENTENCE_CHARS) {
        issues.push(`portrait:average-sentence:${average.toFixed(1)}`);
      }
      const longest = Math.max(...lengths);
      if (longest < PORTRAIT_MIN_LONGEST_SENTENCE_CHARS) {
        issues.push(`portrait:no-long-sentence:${longest}`);
      }
    }
  }

  return { ok: issues.length === 0, issues };
}

/**
 * Portrait chapter titles. The title is the reader's first sentence about a type
 * they have not read about yet, so the failure modes are the opposite of the body's:
 * too compressed to be read cold (`应声`, `两头半熟`), or split into two clauses that
 * have to be read twice (`两头都熟，都不算熟`). Four to eight characters, borrowed
 * words rather than coined ones, no comma.
 *
 * A comma is a hard fail rather than a preference: it turns one name into a
 * sentence, and the reason titles stopped working is that they were doing the
 * body's job. The body carries the argument; the title only has to be understood.
 */
export const PORTRAIT_TITLE_MIN_CHARS = 4;
export const PORTRAIT_TITLE_MAX_CHARS = 8;

/** `一 · ` / `三、` prefixes are layout, not part of the name. */
const PORTRAIT_TITLE_ORDINAL = /^[一二三四五六七八九]\s*[·・.、:：]\s*/;

/** Separators that split a name into two clauses. */
const PORTRAIT_TITLE_SPLITTERS = /[，,、；;：:]/;

/**
 * Pointers need an antecedent; a title has none. The numeral slot matters: the
 * first draft shipped `绕开的那一句`, which slips past `那个|那些|那种|那样` because
 * a measure word sits between the pointer and the noun.
 */
const PORTRAIT_TITLE_DEIXIS = /(?:那|这)[一二三四五六七八九十]?(?:个|些|种|样|句|半|层|步|面|条|件|位|点|次|回)|它/;

/**
 * Titles that are events rather than concepts. Across the 30 block headings on
 * sixteen 16personalities pages, not one is an event: every one names a kind of
 * tendency, state, relation or figure. The failure is not stylistic — an event
 * cannot be read cold and cannot be contradicted by the body, so it loses both
 * functions a title has.
 *
 * These lists catch the mechanically detectable half (time anchors and question
 * words). Subject-predicate clumps (`心里有本账`), verb-complement (`收不回来`)
 * and place pointers (`中间的位置`) still need a human, which is why the authoring
 * skill requires every title to be labelled with one of the five types first.
 */
const PORTRAIT_TITLE_TIME_MARKERS = ['之后', '以前', '以后', '最后', '现在', '随时', '一会儿', '当时'];
const PORTRAIT_TITLE_QUESTION_MARKERS = ['什么', '多少', '呢', '哪儿', '怎么', '吗', '吧'];
const PORTRAIT_TITLE_VAGUE_MARKERS = ['很多', '别的', '自己'];

export const PORTRAIT_TITLE_EVENT_MARKERS = [
  ...PORTRAIT_TITLE_TIME_MARKERS,
  ...PORTRAIT_TITLE_QUESTION_MARKERS,
  ...PORTRAIT_TITLE_VAGUE_MARKERS,
];

export function lintPortraitTitle(
  text: string,
  options: { minChars?: number; maxChars?: number } = {},
): ReadingLintResult {
  const minChars = options.minChars ?? PORTRAIT_TITLE_MIN_CHARS;
  const maxChars = options.maxChars ?? PORTRAIT_TITLE_MAX_CHARS;

  const issues = collectCopyIssues(text, {
    requireSecondPerson: false,
    requireTerminalStop: false,
    includeDeficitWords: true,
    includeJudgePatterns: false,
    includeMetaphorWords: false,
  });

  if (text.includes('你')) issues.push('portrait-title:has-you');

  const name = text.replace(PORTRAIT_TITLE_ORDINAL, '').trim();
  if (PORTRAIT_TITLE_SPLITTERS.test(name)) issues.push('portrait-title:has-splitter');
  if (PORTRAIT_TITLE_DEIXIS.test(name)) issues.push('portrait-title:deixis');
  for (const marker of PORTRAIT_TITLE_TIME_MARKERS) {
    if (name.includes(marker)) issues.push(`portrait-title:time-anchor:${marker}`);
  }
  for (const marker of PORTRAIT_TITLE_QUESTION_MARKERS) {
    if (name.includes(marker)) issues.push(`portrait-title:question:${marker}`);
  }
  for (const marker of PORTRAIT_TITLE_VAGUE_MARKERS) {
    if (name.includes(marker)) issues.push(`portrait-title:vague:${marker}`);
  }
  if (/[。！？]/.test(name)) issues.push('portrait-title:has-terminal-stop');

  const chars = countProseChars(name);
  if (chars < minChars) issues.push(`portrait-title:too-short:${chars}`);
  if (chars > maxChars) issues.push(`portrait-title:too-long:${chars}`);

  return { ok: issues.length === 0, issues };
}

