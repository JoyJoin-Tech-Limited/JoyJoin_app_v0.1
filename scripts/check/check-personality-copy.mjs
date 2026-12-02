#!/usr/bin/env node
/**
 * Unified personality copy gate — REPORT MODE (C1-1 + C1-2, 2026-12-02).
 *
 * What it covers
 * --------------
 * The personality surfaces carry four different copy families, each written to a
 * different bar, and until now only one of them had a mechanical gate:
 *
 *   1. reading        气场精读 eight-beat copy  → delegated to check-reading-copy.mjs
 *   2. atmosphere     the 12 `hiddenStrength` signature lines
 *   3. skills         the 12 passive `shortEffect` card lines
 *   4. question bank  the questionsV4* banks (scenario / prompt / 2–5 options)
 *
 * This script does NOT restate the reading rules — `check-reading-copy.mjs` owns
 * them and is invoked as a child process, so a rule change lands in one place.
 * Everything else is linted here against `docs/design/2026-12-02-copy-charter.md`
 * §5–§9 (one action per line, concrete nouns, no `不是…而是`, no ornament) and
 * the WeChat review posture (排桌/合拍度 vocabulary, never 匹配/社交/灵魂/撮合/AI
 * in visible copy).
 *
 * Report mode by default
 * ----------------------
 * Copy is not touched by this task, and the banks are large, so the default run
 * always exits 0 and prints a grouped table. `--fail` exits 1 when at least one
 * HARD violation exists. SOFT findings (WeChat vocabulary, the option-spread
 * heuristic) never fail the run — they need a human read first.
 *
 * The option-spread heuristic is scoped to the `*_Pure*` calibration items
 * ---------------------------------------------------------------------
 * The literal rule from the first pass ("every primaryTrait must fan by >= 2
 * across the options") fired on 146 of 161 questions, because this bank loads a
 * DIFFERENT trait per option (A -> O:4, B -> C:2, ...) instead of fanning one
 * trait across a scale. That is 91%, i.e. a rule problem, not a copy problem.
 * The default therefore runs the gap rule only on the calibration items whose id
 * contains `Pure` (Q51_PureX / Q52_PureO / Q53_PureC / Q54_PureP), which are the
 * only items authored as a single-axis ladder, and counts every other question
 * as `skipped (not Pure)`. `--gap-all` restores the all-question diagnostic for
 * future question-bank redesign.
 *
 * Guardrail mode
 * --------------
 * `npm run guardrails` runs this file with `--fail` immediately after
 * `check-reading-copy.mjs`. The reading check is therefore executed twice in
 * that chain (once directly, once through this delegation); it is pure and fast,
 * and keeping the delegation means the two gates can never disagree about what
 * "reading" means.
 *
 * Usage:
 *   node scripts/check/check-personality-copy.mjs            # report, exit 0
 *   node scripts/check/check-personality-copy.mjs --fail     # exit 1 on HARD
 *   node scripts/check/check-personality-copy.mjs --gap-all  # gap rule on all items
 *   node scripts/check/check-personality-copy.mjs --verbose  # per-question detail
 */

import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = process.cwd();
const PERSONALITY_DIR = 'packages/shared/src/personality';
const REGISTRY_FILE = `${PERSONALITY_DIR}/archetypeRegistry.ts`;
const SKILLS_FILE = `${PERSONALITY_DIR}/archetypeSkills.ts`;
const READING_GATE = 'scripts/check/check-reading-copy.mjs';

const FAIL_MODE = process.argv.includes('--fail');
const VERBOSE = process.argv.includes('--verbose');
/** Opt into the all-question spread diagnostic (default: `*_Pure*` items only). */
const GAP_ALL = process.argv.includes('--gap-all');

/** Calibration items are the only ones authored as a single-axis ladder. */
const CALIBRATION_ID_MARKER = 'Pure';

const EXPECTED_ARCHETYPES = 12;
const EXPECTED_PASSIVE_SKILLS = 12;

/** Line-level budgets. Charter §6 sets 20 chars for body copy; a question prompt is
 *  allowed 40 because it carries the whole ask, and an option is a button (12 in the
 *  charter) with a little headroom for the two-clause options the banks already use. */
const QUESTION_TEXT_CEILING = 40;
const OPTION_TEXT_CEILING = 18;
/** `archetypeSkills.ts` documents its own card budget: "max 15 Chinese characters". */
const PASSIVE_EFFECT_CEILING = 15;
/** Heuristic floor for option spread on a scored primaryTrait. */
const MIN_ADJACENT_GAP = 2;

// ── Charter §7 —— banned frames and words ────────────────────────────────────
/** Fixed strings. `其实是` is the atmosphere frame; bare `其实` is banned bank-wide. */
const ATMOSPHERE_BANNED_FRAMES = [
  '你比想象中',
  '其实是',
  '很多人',
  '天生',
  '核心要素',
  '核心技能',
  '极具魅力',
  '甚至当事人',
];
/** Contrarian pivot the charter deletes unless a real contrast exists. */
const NOT_BUT_PATTERN = /不是[^。！？；]{0,20}?而是/;
const QUESTION_BANNED_PHRASES = ['其实', '往往', '某种程度上', '你会发现', '真正的'];
/** WeChat review posture — service vocabulary only. SOFT for now. */
const REVIEW_VOCABULARY = ['匹配', '社交', '灵魂', '撮合', 'AI'];
/** Game-mechanic leakage: card copy must read as behaviour, not as a stat block. */
const SKILL_MECHANIC_WORDS = ['速度', '能量', '+1', '分钟', '恢复'];
/** Same scanner `check-guardrails.mjs` uses, so one emoji vocabulary in the repo. */
const EMOJI_PATTERN = /[\u{1F300}-\u{1F9FF}\u{2300}-\u{23FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

// ── Finding collection ───────────────────────────────────────────────────────

/** @type {{category: string, severity: 'hard'|'soft', file: string, line: number|null, message: string, quote?: string}[]} */
const findings = [];
/** Structural problems: a table that could not be located. Always HARD. */
const gateErrors = [];

const CATEGORY_LABEL = {
  'gate:structure': 'HARD',
  'reading:delegated': 'HARD',
  'atmosphere:banned-frame': 'HARD',
  'atmosphere:missing': 'HARD',
  'skills:count': 'HARD',
  'skills:length': 'HARD',
  'skills:missing-you': 'HARD',
  'skills:mechanic': 'HARD',
  'skills:duplicate': 'HARD',
  'questions:question-length': 'HARD',
  'questions:option-length': 'HARD',
  'questions:banned-phrase': 'HARD',
  'questions:emoji': 'HARD',
  'questions:vocab-review': 'SOFT',
  'questions:gap-heuristic': 'SOFT',
  'questions:gap-no-axis': 'SOFT',
};

function record(category, file, line, message, quote, id) {
  const severity = CATEGORY_LABEL[category] === 'SOFT' ? 'soft' : 'hard';
  findings.push({ category, severity, file, line, message, quote, id });
}

function gateError(file, message) {
  gateErrors.push({ file, message });
}

// ── Source reading ───────────────────────────────────────────────────────────

function read(relative) {
  const absolute = path.join(ROOT, relative);
  if (!fs.existsSync(absolute)) {
    gateError(relative, 'file not found — the gate cannot lint a moved file');
    return '';
  }
  return fs.readFileSync(absolute, 'utf8');
}

/**
 * Blanks `//` and block comments while preserving length and newlines.
 * Strings are copied through untouched, so `lint`-relevant text survives and
 * bracket scanning still sees the quotes.
 */
function stripComments(source) {
  const out = [];
  let i = 0;
  let mode = null; // 'line' | 'block' | quote char
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (mode === null) {
      if (ch === '/' && next === '/') {
        mode = 'line';
        out.push('  ');
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        mode = 'block';
        out.push('  ');
        i += 2;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') mode = ch;
      out.push(ch);
      i += 1;
      continue;
    }
    if (mode === 'line') {
      if (ch === '\n') {
        mode = null;
        out.push(ch);
        i += 1;
        continue;
      }
      out.push(' ');
      i += 1;
      continue;
    }
    if (mode === 'block') {
      if (ch === '*' && next === '/') {
        mode = null;
        out.push('  ');
        i += 2;
        continue;
      }
      out.push(ch === '\n' ? '\n' : ' ');
      i += 1;
      continue;
    }
    // inside a string literal
    if (ch === '\\') {
      out.push(ch);
      if (next !== undefined) out.push(next);
      i += 2;
      continue;
    }
    if (ch === mode) mode = null;
    out.push(ch);
    i += 1;
  }
  return out.join('');
}

/** Index just past the closing quote of the string that starts at `quoteIndex`. */
function skipString(source, quoteIndex) {
  const quote = source[quoteIndex];
  let i = quoteIndex + 1;
  while (i < source.length) {
    if (source[i] === '\\') {
      i += 2;
      continue;
    }
    if (source[i] === quote) return i;
    i += 1;
  }
  return source.length - 1;
}

/** Index of the bracket that closes the one at `openIndex` (`{`/`[`/`(`). */
function findClosing(source, openIndex) {
  const open = source[openIndex];
  const close = open === '{' ? '}' : open === '[' ? ']' : open === '(' ? ')' : null;
  if (!close) throw new Error(`findClosing called on "${open}" at ${openIndex}`);
  let depth = 0;
  for (let i = openIndex; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      i = skipString(source, i);
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Absolute 1-based line number of an index in `source`. */
function lineAt(source, index) {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i += 1) if (source[i] === '\n') line += 1;
  return line;
}

/** Character count (code points), so an emoji counts as one glyph. */
function len(text) {
  return [...text].length;
}

/**
 * Direct `{ … }` children of the array that starts at `arrayStart`.
 * Each child carries its absolute start offset so callers can report line numbers.
 */
function directObjects(source, arrayStart) {
  const arrayEnd = findClosing(source, arrayStart);
  if (arrayEnd === -1) throw new Error(`unbalanced array at ${arrayStart}`);
  const children = [];
  let depth = 0;
  let childStart = -1;
  for (let i = arrayStart; i < arrayEnd; i += 1) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      i = skipString(source, i);
      continue;
    }
    if (ch === '{') {
      depth += 1;
      if (depth === 1) childStart = i;
      continue;
    }
    if (ch === '}') {
      if (depth === 1 && childStart !== -1) {
        children.push({ start: childStart, end: i, text: source.slice(childStart, i + 1) });
        childStart = -1;
      }
      depth -= 1;
    }
  }
  return { children, arrayEnd };
}

/** First double-quoted string assigned to `field` inside `text`, or null. */
function readStringField(text, field) {
  const match = text.match(new RegExp(`\\b${field}:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
  return match ? { value: match[1], index: match.index } : null;
}

/** Reads `field: { A: 1, C: -2 }` into a Map of single-letter trait → number. */
function readScoreMap(text, field) {
  const at = text.search(new RegExp(`\\b${field}:\\s*\\{`));
  if (at === -1) return null;
  const open = text.indexOf('{', at);
  const close = findClosing(text, open);
  if (close === -1) return null;
  const body = text.slice(open + 1, close);
  const scores = new Map();
  for (const match of body.matchAll(/([A-Z]):\s*(-?\d+)/g)) {
    scores.set(match[1], Number(match[2]));
  }
  return { scores, index: at };
}

/** Reads `field: ["X", "C", "E"]` into an array of strings. */
function readStringArrayField(text, field) {
  const at = text.search(new RegExp(`\\b${field}:\\s*\\[`));
  if (at === -1) return null;
  const open = text.indexOf('[', at);
  const close = findClosing(text, open);
  if (close === -1) return null;
  const body = text.slice(open + 1, close);
  return { values: [...body.matchAll(/"([^"]*)"/g)].map((m) => m[1]), index: at };
}

// ── 1. Reading gate (delegated) ──────────────────────────────────────────────
// The rules live in check-reading-copy.mjs + readingBeats.ts. This script only
// reports its verdict, so the two can never disagree about what "reading" means.

function runReadingGate() {
  if (!fs.existsSync(path.join(ROOT, READING_GATE))) {
    gateError(READING_GATE, 'reading gate not found — the delegation target moved');
    return { status: 'missing', detail: [] };
  }
  const result = spawnSync(process.execPath, [READING_GATE], { cwd: ROOT, encoding: 'utf8' });
  const stdout = result.stdout ?? '';
  const stderr = result.stderr ?? '';
  const combined = `${stdout}\n${stderr}`.trim();
  const lines = combined.split('\n').filter((line) => line.trim().length > 0);

  if (result.error) {
    gateError(READING_GATE, `could not run as a child process: ${result.error.message}`);
    return { status: 'error', detail: [] };
  }
  if (result.status === 0) {
    const headline = lines.find((line) => line.startsWith('✅')) ?? lines[0] ?? '';
    return { status: 'pass', detail: [headline] };
  }

  // Failure: keep the headline and the individual problems, drop the trailer.
  const problems = lines.filter((line) => line.trimStart().startsWith('- '));
  const headline = lines.find((line) => line.startsWith('❌')) ?? lines[0] ?? '';
  const shown = problems.slice(0, 12);
  const detail = [headline, ...shown.map((line) => line.trim())];
  if (problems.length > shown.length) detail.push(`… ${problems.length - shown.length} more problem(s) in the reading gate output`);
  return { status: 'fail', detail, count: problems.length };
}

// ── 2. Atmosphere: hiddenStrength ────────────────────────────────────────────

function checkAtmosphere() {
  const source = read(REGISTRY_FILE);
  if (!source) return { parsed: 0, archetypes: 0 };
  const code = stripComments(source);

  const declaration = code.search(/export const archetypeRegistry\b[^=]*=\s*\{/);
  if (declaration === -1) {
    gateError(REGISTRY_FILE, 'could not find `export const archetypeRegistry = {` — table structurally changed');
    return { parsed: 0, archetypes: 0 };
  }
  const open = code.indexOf('{', declaration);
  const close = findClosing(code, open);
  if (close === -1) {
    gateError(REGISTRY_FILE, 'unbalanced archetypeRegistry object');
    return { parsed: 0, archetypes: 0 };
  }

  // Direct children of the registry object = one entry per archetype.
  const entries = [];
  let depth = 0;
  let keyStart = -1;
  for (let i = open; i <= close; i += 1) {
    const ch = code[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      i = skipString(code, i);
      continue;
    }
    if (ch === '{') {
      depth += 1;
      if (depth === 2) keyStart = i;
      continue;
    }
    if (ch === '}') {
      if (depth === 2 && keyStart !== -1) {
        const text = code.slice(keyStart, i + 1);
        // Key lives immediately before the child object: "corgi": {
        const keyMatch = code.slice(Math.max(open, keyStart - 40), keyStart).match(/"([a-z_]+)"\s*:\s*$/);
        entries.push({ id: keyMatch ? keyMatch[1] : '(unknown)', start: keyStart, text });
        keyStart = -1;
      }
      depth -= 1;
    }
  }

  if (entries.length !== EXPECTED_ARCHETYPES) {
    gateError(
      REGISTRY_FILE,
      `archetypeRegistry parsed ${entries.length} entries, expected ${EXPECTED_ARCHETYPES} — refusing to lint a partial table`,
    );
  }

  let parsed = 0;
  for (const entry of entries) {
    const field = readStringField(entry.text, 'hiddenStrength');
    if (!field) {
      record(
        'atmosphere:missing',
        REGISTRY_FILE,
        lineAt(code, entry.start),
        `archetype "${entry.id}" has no hiddenStrength — the signature line is missing`,
      );
      continue;
    }
    parsed += 1;
    const line = lineAt(code, entry.start + field.index);
    const text = field.value;

    if (text.trim().length === 0) {
      record('atmosphere:missing', REGISTRY_FILE, line, `archetype "${entry.id}" hiddenStrength is empty`);
      continue;
    }
    for (const frame of ATMOSPHERE_BANNED_FRAMES) {
      if (text.includes(frame)) {
        record(
          'atmosphere:banned-frame',
          REGISTRY_FILE,
          line,
          `${entry.id}.hiddenStrength uses banned frame "${frame}"`,
          text,
        );
      }
    }
    const pivot = text.match(NOT_BUT_PATTERN);
    if (pivot) {
      record(
        'atmosphere:banned-frame',
        REGISTRY_FILE,
        line,
        `${entry.id}.hiddenStrength uses the 不是…而是 pivot ("${pivot[0]}")`,
        text,
      );
    }
  }

  const lengths = entries
    .map((entry) => readStringField(entry.text, 'hiddenStrength'))
    .filter(Boolean)
    .map((field) => len(field.value));
  return {
    parsed,
    archetypes: entries.length,
    range: lengths.length > 0 ? [Math.min(...lengths), Math.max(...lengths)] : null,
  };
}

// ── 3. Skills: passive shortEffect ───────────────────────────────────────────

function checkSkills() {
  const source = read(SKILLS_FILE);
  if (!source) return { parsed: 0, archetypes: 0 };
  const code = stripComments(source);

  const declaration = code.search(/export const archetypeSkills\b[^=]*=\s*\{/);
  if (declaration === -1) {
    gateError(SKILLS_FILE, 'could not find `export const archetypeSkills = {` — table structurally changed');
    return { parsed: 0, archetypes: 0 };
  }
  const open = code.indexOf('{', declaration);
  const close = findClosing(code, open);
  if (close === -1) {
    gateError(SKILLS_FILE, 'unbalanced archetypeSkills object');
    return { parsed: 0, archetypes: 0 };
  }

  const entries = [];
  let depth = 0;
  let keyStart = -1;
  for (let i = open; i <= close; i += 1) {
    const ch = code[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      i = skipString(code, i);
      continue;
    }
    if (ch === '{') {
      depth += 1;
      if (depth === 2) keyStart = i;
      continue;
    }
    if (ch === '}') {
      if (depth === 2 && keyStart !== -1) {
        const text = code.slice(keyStart, i + 1);
        const keyMatch = code.slice(Math.max(open, keyStart - 40), keyStart).match(/"([a-z_]+)"\s*:\s*$/);
        entries.push({ id: keyMatch ? keyMatch[1] : '(unknown)', start: keyStart, text });
        keyStart = -1;
      }
      depth -= 1;
    }
  }

  if (entries.length !== EXPECTED_PASSIVE_SKILLS) {
    gateError(
      SKILLS_FILE,
      `archetypeSkills parsed ${entries.length} entries, expected ${EXPECTED_PASSIVE_SKILLS}`,
    );
  }

  let parsed = 0;
  const seen = new Map();
  for (const entry of entries) {
    const passiveAt = entry.text.search(/passiveSkill:\s*\{/);
    if (passiveAt === -1) {
      record('skills:count', SKILLS_FILE, lineAt(code, entry.start), `archetype "${entry.id}" has no passiveSkill block`);
      continue;
    }
    const passiveOpen = entry.text.indexOf('{', passiveAt);
    const passiveClose = findClosing(entry.text, passiveOpen);
    if (passiveClose === -1) {
      record('skills:count', SKILLS_FILE, lineAt(code, entry.start), `archetype "${entry.id}" passiveSkill block is unbalanced`);
      continue;
    }
    const passiveText = entry.text.slice(passiveOpen, passiveClose + 1);
    const effect = readStringField(passiveText, 'shortEffect');
    if (!effect) {
      record(
        'skills:count',
        SKILLS_FILE,
        lineAt(code, entry.start + passiveAt),
        `archetype "${entry.id}" passiveSkill has no shortEffect`,
      );
      continue;
    }
    parsed += 1;
    const line = lineAt(code, entry.start + passiveAt + effect.index);
    const text = effect.value;
    const skillName = readStringField(passiveText, 'name')?.value ?? '(unnamed)';

    if (text.trim().length === 0) {
      record('skills:count', SKILLS_FILE, line, `${entry.id}.${skillName} passive shortEffect is empty`);
      continue;
    }
    if (len(text) > PASSIVE_EFFECT_CEILING) {
      record(
        'skills:length',
        SKILLS_FILE,
        line,
        `${entry.id}.${skillName} passive shortEffect is ${len(text)} chars (card budget ${PASSIVE_EFFECT_CEILING})`,
        text,
      );
    }
    if (!text.includes('你')) {
      record(
        'skills:missing-you',
        SKILLS_FILE,
        line,
        `${entry.id}.${skillName} passive shortEffect never addresses the reader (no 你)`,
        text,
      );
    }
    for (const word of SKILL_MECHANIC_WORDS) {
      if (text.includes(word)) {
        record(
          'skills:mechanic',
          SKILLS_FILE,
          line,
          `${entry.id}.${skillName} passive shortEffect leaks a game mechanic ("${word}")`,
          text,
        );
      }
    }
    if (seen.has(text)) {
      record(
        'skills:duplicate',
        SKILLS_FILE,
        line,
        `${entry.id}.${skillName} passive shortEffect duplicates ${seen.get(text)}`,
        text,
      );
    } else {
      seen.set(text, `${entry.id}.${skillName}`);
    }
  }

  return { parsed, archetypes: entries.length };
}

// ── 4. Question bank ─────────────────────────────────────────────────────────

function listQuestionFiles() {
  const dir = path.join(ROOT, PERSONALITY_DIR);
  if (!fs.existsSync(dir)) {
    gateError(PERSONALITY_DIR, 'personality directory not found');
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((name) => /^questionsV4.*\.ts$/.test(name))
    .sort()
    .map((name) => `${PERSONALITY_DIR}/${name}`);
}

/**
 * Parses one bank file into questions. Returns null when the file has no
 * `questionsV4*` array at all (a real structural failure).
 */
function parseQuestionFile(relative) {
  const source = read(relative);
  if (!source) return null;
  const code = stripComments(source);

  const declarations = [...code.matchAll(/export const \w+\s*:\s*AdaptiveQuestion\[\]\s*=\s*\[/g)];
  if (declarations.length !== 1) {
    gateError(
      relative,
      `expected exactly one \`AdaptiveQuestion[]\` declaration, found ${declarations.length}`,
    );
    return null;
  }
  // The declaration text itself contains `AdaptiveQuestion[]`, so anchor on the
  // trailing `[` of the match rather than the first `[` after its start.
  const arrayStart = declarations[0].index + declarations[0][0].lastIndexOf('[');
  const { children } = directObjects(code, arrayStart);

  // The aggregator file spreads the other banks; it holds no literal items.
  const spreadCount = [...code.slice(arrayStart, findClosing(code, arrayStart)).matchAll(/\.\.\.\w+/g)].length;
  if (children.length === 0) {
    if (spreadCount === 0) {
      gateError(relative, 'question array parsed as empty with no spreads — refusing to lint nothing');
    }
    return { relative, code, questions: [], aggregator: spreadCount > 0, spreadCount };
  }

  const questions = [];
  for (const child of children) {
    const idField = readStringField(child.text, 'id');
    if (!idField) {
      gateError(relative, `question object at line ${lineAt(code, child.start)} has no id`);
      continue;
    }
    const questionText = readStringField(child.text, 'questionText');
    const scenarioText = readStringField(child.text, 'scenarioText');
    const primaryTraits = readStringArrayField(child.text, 'primaryTraits');
    const questionType = readStringField(child.text, 'questionType');
    const isAttentionCheck = /\bisAttentionCheck:\s*true/.test(child.text);

    const optionsAt = child.text.search(/\boptions:\s*\[/);
    if (optionsAt === -1) {
      gateError(relative, `question ${idField.value} has no options array`);
      continue;
    }
    const optionsArray = child.text.indexOf('[', optionsAt);
    const { children: optionObjects } = directObjects(child.text, optionsArray);
    const options = optionObjects.map((option) => {
      const value = readStringField(option.text, 'value');
      const text = readStringField(option.text, 'text');
      const scores = readScoreMap(option.text, 'traitScores');
      // `option.start` is already relative to the question object, so the
      // absolute offset is child.start + option.start + offset-inside-option.
      const textLine = text ? lineAt(code, child.start + option.start + text.index) : null;
      return {
        value: value?.value ?? null,
        text: text?.value ?? null,
        textLine,
        scores: scores?.scores ?? null,
      };
    });

    questions.push({
      id: idField.value,
      line: lineAt(code, child.start + idField.index),
      questionText,
      questionTextLine: questionText ? lineAt(code, child.start + questionText.index) : null,
      scenarioText,
      scenarioTextLine: scenarioText ? lineAt(code, child.start + scenarioText.index) : null,
      primaryTraits: primaryTraits?.values ?? [],
      questionType: questionType?.value ?? null,
      isAttentionCheck,
      options,
    });
  }
  return { relative, code, questions, aggregator: false };
}

function checkQuestionBank(parsedFiles) {
  let totals = { questions: 0, options: 0, gapChecked: 0, gapSkipped: 0 };
  const skipReasons = new Map();
  const skip = (reason, relative, questionId) => {
    totals.gapSkipped += 1;
    if (!skipReasons.has(reason)) skipReasons.set(reason, []);
    skipReasons.get(reason).push(`${relative.split('/').pop()}:${questionId}`);
  };

  for (const parsed of parsedFiles) {
    const { relative, code, questions } = parsed;
    if (questions.length === 0) continue;

    for (const question of questions) {
      totals.questions += 1;

      // --- length: the prompt carries the ask, so it gets the larger budget ---
      if (question.questionText) {
        const length = len(question.questionText.value);
        if (length > QUESTION_TEXT_CEILING) {
          record(
            'questions:question-length',
            relative,
            question.questionTextLine,
            `${question.id} questionText is ${length} chars (ceiling ${QUESTION_TEXT_CEILING})`,
            question.questionText.value,
          );
        }
      } else {
        record('gate:structure', relative, question.line, `${question.id} has no questionText`);
      }

      // --- length: every option is a button ---
      for (const option of question.options) {
        if (option.text === null) {
          record('gate:structure', relative, question.line, `${question.id} option ${option.value ?? '?'} has no text`);
          continue;
        }
        totals.options += 1;
        const length = len(option.text);
        if (length > OPTION_TEXT_CEILING) {
          record(
            'questions:option-length',
            relative,
            option.textLine,
            `${question.id} option ${option.value ?? '?'} is ${length} chars (ceiling ${OPTION_TEXT_CEILING})`,
            option.text,
          );
        }
      }

      // --- visible-copy lint: scenario + prompt + options ---
      const visible = [];
      if (question.scenarioText) {
        visible.push({ field: 'scenarioText', text: question.scenarioText.value, line: question.scenarioTextLine });
      }
      if (question.questionText) {
        visible.push({ field: 'questionText', text: question.questionText.value, line: question.questionTextLine });
      }
      for (const option of question.options) {
        if (option.text !== null) visible.push({ field: `option ${option.value ?? '?'}`, text: option.text, line: option.textLine });
      }

      for (const entry of visible) {
        for (const phrase of QUESTION_BANNED_PHRASES) {
          if (entry.text.includes(phrase)) {
            record(
              'questions:banned-phrase',
              relative,
              entry.line,
              `${question.id} ${entry.field} contains banned phrase "${phrase}"`,
              entry.text,
            );
          }
        }
        // 不是…而是 is a structural frame; one hit per field is enough.
        const pivot = entry.text.match(NOT_BUT_PATTERN);
        if (pivot) {
          record(
            'questions:banned-phrase',
            relative,
            entry.line,
            `${question.id} ${entry.field} uses the 不是…而是 pivot ("${pivot[0]}")`,
            entry.text,
          );
        }
        if (EMOJI_PATTERN.test(entry.text)) {
          record(
            'questions:emoji',
            relative,
            entry.line,
            `${question.id} ${entry.field} carries an inline emoji (use an asset or CSS)`,
            entry.text,
          );
        }
        for (const word of REVIEW_VOCABULARY) {
          if (entry.text.includes(word)) {
            record(
              'questions:vocab-review',
              relative,
              entry.line,
              `${question.id} ${entry.field} contains "${word}" (WeChat review posture — needs a human read)`,
              entry.text,
            );
          }
        }
      }

      // --- option spread heuristic -------------------------------------------
      // Scope first: only the `*_Pure*` calibration items are authored as a
      // single-axis ladder. Every other item loads a different trait per option,
      // which makes a per-trait adjacency floor meaningless (91% fire rate on the
      // full bank). `--gap-all` restores the diagnostic for redesign work.
      const isCalibrationItem = question.id.includes(CALIBRATION_ID_MARKER);
      if (!GAP_ALL && !isCalibrationItem) {
        skip('not Pure', relative, question.id);
        continue;
      }
      if (question.isAttentionCheck) {
        skip('attention-check', relative, question.id);
        continue;
      }
      if (question.questionType === 'slider') {
        skip('slider instrument', relative, question.id);
        continue;
      }
      if (question.questionType === 'emoji_tap') {
        skip('emoji_tap instrument', relative, question.id);
        continue;
      }
      if (question.options.length < 3) {
        skip(`${question.options.length}-option forced choice`, relative, question.id);
        continue;
      }
      if (question.primaryTraits.length === 0) {
        skip('no primaryTraits', relative, question.id);
        continue;
      }

      const allZero = question.options.every((option) =>
        [...(option.scores?.values() ?? [])].every((score) => score === 0),
      );
      if (allZero) {
        skip('all-zero scoring (self-report)', relative, question.id);
        continue;
      }

      totals.gapChecked += 1;
      const flatTraits = [];
      const scoredTraits = [];
      for (const trait of question.primaryTraits) {
        const carried = question.options.filter((option) => option.scores?.has(trait)).length;
        if (carried === 0) {
          // Never scored on this trait: absence is not a flat spread.
          skip(`trait ${trait} unscored`, relative, question.id);
          continue;
        }
        scoredTraits.push(trait);
        const scores = question.options
          .map((option) => option.scores?.get(trait) ?? 0)
          .sort((a, b) => b - a);
        const gaps = [];
        for (let i = 1; i < scores.length; i += 1) gaps.push(scores[i - 1] - scores[i]);
        const flat = gaps.filter((gap) => gap < MIN_ADJACENT_GAP).length;
        if (flat > 0) {
          flatTraits.push(trait);
          record(
            'questions:gap-heuristic',
            relative,
            question.line,
            `${question.id} trait ${trait} spreads [${scores.join(', ')}] — ${flat}/${gaps.length} adjacent gap(s) < ${MIN_ADJACENT_GAP} (heuristic)`,
            question.options.map((option) => `${option.value}:${option.scores?.get(trait) ?? 0}`).join(' '),
            question.id,
          );
        }
      }
      // Derived cut: the per-trait rule above fires on most items because
      // secondary primaryTraits are rarely the axis. A question where EVERY
      // scored primaryTrait is flat has no discriminating axis at all, and that
      // is the only version of this heuristic worth acting on.
      if (scoredTraits.length > 0 && flatTraits.length === scoredTraits.length) {
        record(
          'questions:gap-no-axis',
          relative,
          question.line,
          `${question.id} has no fanned axis — every primaryTrait (${scoredTraits.join(', ')}) has an adjacent gap < ${MIN_ADJACENT_GAP} (heuristic)`,
          null,
          question.id,
        );
      }
    }
  }

  return { totals, skipReasons };
}

// ── Run ──────────────────────────────────────────────────────────────────────

const reading = runReadingGate();
const atmosphere = checkAtmosphere();
const skills = checkSkills();

const files = listQuestionFiles();
const parsedFiles = [];
for (const relative of files) {
  const parsed = parseQuestionFile(relative);
  if (parsed) parsedFiles.push(parsed);
}
const bankFiles = parsedFiles.filter((parsed) => parsed.questions.length > 0);
const { totals, skipReasons } = checkQuestionBank(bankFiles);

if (files.length === 0) {
  gateError(PERSONALITY_DIR, 'no questionsV4*.ts files found — the gate would lint nothing');
}
if (totals.questions === 0 && gateErrors.length === 0) {
  gateError(PERSONALITY_DIR, 'question banks parsed as zero questions — refusing to report a clean run');
}

// A file with items but without questionText/options would report zero strings.
for (const parsed of parsedFiles) {
  if (parsed.questions.length > 0 && parsed.questions.every((question) => !question.questionText)) {
    gateError(parsed.relative, 'parsed questions but found no questionText — field name likely changed');
  }
}

// ── Output ───────────────────────────────────────────────────────────────────

console.log('🔍 personality copy gate — report mode (no copy is modified)');
console.log(
  `   ${bankFiles.length} question bank(s) · ${totals.questions} questions · ${totals.options} options · ` +
    `${atmosphere.parsed} hiddenStrength · ${skills.parsed} passive skills`,
);
console.log('');

/** Section rule, padded to a fixed width so every header ends on the same column. */
const RULE_WIDTH = 78;
function section(title) {
  const head = `── ${title} `;
  console.log(head + '─'.repeat(Math.max(3, RULE_WIDTH - head.length)));
}

// 1. reading
section('reading · delegated to check-reading-copy.mjs');
if (reading.status === 'pass') {
  console.log(`   PASS  ${reading.detail[0] ?? ''}`);
} else if (reading.status === 'fail') {
  console.log(`   FAIL  ${reading.count ?? 0} problem(s) reported by the reading gate`);
  for (const line of reading.detail) console.log(`   ${line}`);
  record('reading:delegated', READING_GATE, null, `reading gate failed with ${reading.count ?? 0} problem(s)`);
} else {
  console.log('   ERROR the reading gate could not be run');
}
if (reading.status === 'pass') {
  for (const line of reading.detail.slice(1)) console.log(`   ${line.trim()}`);
}
console.log('');

// 2. atmosphere
section(`atmosphere · hiddenStrength (${path.basename(REGISTRY_FILE)})`);
console.log(
  `   ${atmosphere.parsed}/${atmosphere.archetypes} parsed` +
    (atmosphere.range ? ` · ${atmosphere.range[0]}–${atmosphere.range[1]} chars` : '') +
    ` · ${findings.filter((entry) => entry.category.startsWith('atmosphere:')).length} violation(s)`,
);
console.log('');

// 3. skills
section(`skills · passive shortEffect (${path.basename(SKILLS_FILE)})`);
console.log(
  `   ${skills.parsed}/${skills.archetypes} parsed · ceiling ${PASSIVE_EFFECT_CEILING} chars · ` +
    `${findings.filter((entry) => entry.category.startsWith('skills:')).length} violation(s)`,
);
console.log('');

// 4. question bank
section(`question bank · ${bankFiles.length} file(s)`);
for (const parsed of parsedFiles) {
  if (parsed.aggregator) {
    console.log(`   ${path.basename(parsed.relative).padEnd(30)} aggregator (${parsed.spreadCount} spread) — no literal items`);
    continue;
  }
  const optionCount = parsed.questions.reduce((sum, question) => sum + question.options.length, 0);
  console.log(`   ${path.basename(parsed.relative).padEnd(30)} ${String(parsed.questions.length).padStart(3)} questions · ${String(optionCount).padStart(3)} options`);
}
const gapMode = GAP_ALL ? '--gap-all, every item' : `default, only ids containing "${CALIBRATION_ID_MARKER}"`;
console.log(
  `   option-spread heuristic [${gapMode}]: ${totals.gapChecked} checked · ${totals.gapSkipped} skipped`,
);
for (const [reason, ids] of skipReasons) {
  console.log(`      skipped (${reason}): ${ids.length}${VERBOSE ? ` — ${ids.join(', ')}` : ''}`);
}
// Report the discrimination rate, not just the finding count: a rule that fires
// on most of the bank is a rule problem, and a reader needs to see that.
const flatPerTrait = findings.filter((entry) => entry.category === 'questions:gap-heuristic');
const flatDistinct = new Set(flatPerTrait.map((entry) => `${entry.file}#${entry.id}`)).size;
if (totals.gapChecked > 0 && flatDistinct > 0) {
  const share = Math.round((flatDistinct / totals.gapChecked) * 100);
  const note = GAP_ALL
    ? share >= 50
      ? '— the bank loads a different trait per option instead of fanning one trait, so the all-item form is a diagnostic, not a gate'
      : '— spot check the flagged items'
    : '— calibration items use a deliberate gentle ladder, so the 2-point floor flags them by design; read the spread, not the count';
  console.log(`   ↳ fires on ${flatDistinct}/${totals.gapChecked} checked question(s) (${share}%) ${note}`);
}
console.log('');

// 5. findings, grouped by category
section('findings');
if (findings.length === 0 && gateErrors.length === 0) {
  console.log('   (none)');
}

const byCategory = new Map();
for (const entry of findings) {
  if (!byCategory.has(entry.category)) byCategory.set(entry.category, []);
  byCategory.get(entry.category).push(entry);
}
// HARD first, then SOFT; within a severity, alphabetical so runs are comparable.
const ordered = [...byCategory.entries()].sort((a, b) => {
  const severity = CATEGORY_LABEL[a[0]] === 'SOFT' ? 1 : 0;
  const otherSeverity = CATEGORY_LABEL[b[0]] === 'SOFT' ? 1 : 0;
  if (severity !== otherSeverity) return severity - otherSeverity;
  return a[0].localeCompare(b[0]);
});

/**
 * Per-trait spread findings number in the hundreds on the current bank, so
 * printing every row would bury the findings that need a decision. The whole
 * list is always printed under --verbose; the default shows the distribution
 * plus examples. Nothing is dropped from the totals.
 */
const CONDENSED = new Set(['questions:gap-heuristic']);
const SUMMARY_ONLY = new Set(['questions:gap-no-axis']);

for (const [category, entries] of ordered) {
  const severity = CATEGORY_LABEL[category] ?? 'HARD';
  const sorted = entries.slice().sort((a, b) =>
    a.file === b.file ? (a.line ?? 0) - (b.line ?? 0) : a.file.localeCompare(b.file),
  );
  const condensed = CONDENSED.has(category) && !VERBOSE && entries.length > 5;
  // Summary-only exists to keep a long heuristic list readable; once the default
  // scope trims it to a handful of calibration items, rows are more useful.
  const summaryOnly = SUMMARY_ONLY.has(category) && !VERBOSE && entries.length > 10;
  const questionCount = new Set(entries.map((entry) => `${entry.file}#${entry.id ?? entry.line}`)).size;
  const suffix = condensed
    ? ` — ${entries.length} findings across ${questionCount} questions`
    : summaryOnly
      ? ` — ${questionCount} question(s)`
      : '';
  console.log(`   ▸ ${category} [${severity}]${suffix}`);
  if (condensed) console.log('     (per-trait spread heuristic — full list with --verbose)');

  if (summaryOnly) {
    const perFile = new Map();
    for (const entry of sorted) perFile.set(entry.file, (perFile.get(entry.file) ?? 0) + 1);
    for (const [file, count] of perFile) console.log(`     ${file.padEnd(72)} ${count}`);
    console.log('     (per-question list with --verbose)');
    continue;
  }

  for (const [index, entry] of sorted.entries()) {
    if (condensed && index >= 5) break;
    const location = entry.line === null ? entry.file : `${entry.file}:${entry.line}`;
    console.log(`     ${location}`);
    console.log(`       ${entry.message}`);
    if (entry.quote) console.log(`       «${entry.quote}»`);
  }
  if (condensed && sorted.length > 5) {
    console.log(`     … ${sorted.length - 5} more finding(s), use --verbose`);
  }
}

if (gateErrors.length > 0) {
  console.log(`   ▸ gate:structure [HARD] — ${gateErrors.length}`);
  for (const error of gateErrors) {
    console.log(`     ${error.file}`);
    console.log(`       ${error.message}`);
  }
}
console.log('');

// 6. totals
// Counted here, after every section has recorded (the reading delegation adds a
// HARD finding only when it fails), so --fail sees the complete set.
const hardCount = findings.filter((entry) => entry.severity === 'hard').length + gateErrors.length;
const softCount = findings.filter((entry) => entry.severity === 'soft').length;

section('totals');
if (byCategory.size === 0) {
  console.log('   no category findings');
}
for (const [category, entries] of ordered) {
  const severity = CATEGORY_LABEL[category] ?? 'HARD';
  console.log(`   ${category.padEnd(28)} ${String(entries.length).padStart(4)}  ${severity}`);
}
if (gateErrors.length > 0) {
  console.log(`   ${'gate:structure'.padEnd(28)} ${String(gateErrors.length).padStart(4)}  HARD`);
}
console.log(`   ${'HARD total'.padEnd(28)} ${String(hardCount).padStart(4)}`);
console.log(`   ${'SOFT total'.padEnd(28)} ${String(softCount).padStart(4)}`);
console.log('');
console.log(
  `   HARD = charter violation (length / banned frame / missing field / structure). ` +
    `SOFT = WeChat vocabulary + option-spread heuristic, needs a human read.`,
);
console.log(
  `   Mode: ${FAIL_MODE ? '--fail (exit 1 on HARD)' : 'report (always exit 0)'} · ` +
    `reading gate: ${reading.status.toUpperCase()}`,
);

if (FAIL_MODE && hardCount > 0) {
  console.error(`\n❌ personality copy: ${hardCount} hard violation(s)`);
  process.exit(1);
}
process.exit(0);
