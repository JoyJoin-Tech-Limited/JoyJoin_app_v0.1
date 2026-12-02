#!/usr/bin/env node
/**
 * Reading-copy guardrail — curated 气场精读 copy must satisfy the same rules the
 * runtime linter enforces (2026-12-01).
 *
 * Why this exists
 * ---------------
 * `最费劲` used to be the loudest span on the card because the *client* guessed
 * emphasis from a keyword list, and a cost matched the same rule as a strength.
 * The copy that produced it was also written to a lower bar than the LLM prompt:
 * the deterministic fallback used phrasings the prompt explicitly bans
 * (`同一个走向`, `按场合调度`), so whichever path a reader hit decided whether the
 * reading respected them.
 *
 * The rules now live in `packages/shared/src/personality/readingBeats.ts` and are
 * applied at runtime. This script applies them to the *curated tables* at build
 * time, where a bad sentence can still be stopped before it ships.
 *
 * Dependency note: `scripts/check/*.mjs` cannot import TypeScript (root has no
 * devDependencies, and the guardrail chain runs plain `node`). The word lists are
 * therefore read out of the shared module's source — one source, two readers —
 * and the script asserts it actually found them, so a rename fails loudly instead
 * of silently linting nothing.
 *
 * Usage: node scripts/check/check-reading-copy.mjs [--verbose]
 */

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const SHARED_MODULE = 'packages/shared/src/personality/readingBeats.ts';
const ARCHETYPE_NAMES = 'packages/shared/src/personality/archetypeNames.ts';
const COPY_SOURCE = 'apps/server/src/xiaoyueAnalysisService.ts';
const VERBOSE = process.argv.includes('--verbose');

const problems = [];
const checked = { blocks: 0, strings: 0 };

function fail(message) {
  problems.push(message);
}

function read(relative) {
  const absolute = path.join(ROOT, relative);
  if (!fs.existsSync(absolute)) {
    fail(`${relative}: file not found (the guardrail cannot lint a moved file)`);
    return '';
  }
  return fs.readFileSync(absolute, 'utf8');
}

/** Extracts a `export const NAME = [ ... ] as const;` string array. */
function readStringArray(source, name) {
  const pattern = new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const;`);
  const match = source.match(pattern);
  if (!match) {
    fail(`${SHARED_MODULE}: could not find ${name} — the guardrail reads its words from here`);
    return [];
  }
  const values = [...match[1].matchAll(/'([^']*)'/g)].map((entry) => entry[1]);
  if (values.length === 0) {
    fail(`${SHARED_MODULE}: ${name} parsed as empty — refusing to lint with no words`);
  }
  return values;
}

/** Extracts the regex literals listed in `export const NAME: RegExp[] = [ ... ];`. */
function readPatternArray(source, name) {
  const pattern = new RegExp(`export const ${name}: RegExp\\[\\] = \\[([\\s\\S]*?)\\];`);
  const match = source.match(pattern);
  if (!match) {
    fail(`${SHARED_MODULE}: could not find ${name}`);
    return [];
  }
  const regexes = [];
  for (const line of match[1].split('\n')) {
    const literal = line.trim().match(/^\/(.+)\/([a-z]*),$/);
    if (!literal) continue;
    try {
      regexes.push(new RegExp(literal[1], literal[2]));
    } catch (error) {
      fail(`${SHARED_MODULE}: unparseable pattern in ${name}: ${line.trim()} (${error.message})`);
    }
  }
  if (regexes.length === 0) fail(`${SHARED_MODULE}: ${name} parsed as empty`);
  return regexes;
}

/**
 * Cuts a top-level-ish declaration out of a source file: from the declaration
 * to the first closing brace that starts a line on its own. Good enough for the
 * curated tables here, and it never swallows the next declaration.
 */
function readObjectBlock(source, declaration) {
  const at = source.indexOf(declaration);
  if (at === -1) {
    fail(`${COPY_SOURCE}: could not find ${declaration.slice(0, 40)}…`);
    return null;
  }
  const rest = source.slice(at);
  const end = rest.search(/^\s*\};?\s*$/m);
  if (end === -1) {
    fail(`${COPY_SOURCE}: unbalanced block starting at "${declaration.slice(0, 40)}…"`);
    return null;
  }
  return { text: rest.slice(0, end), offset: at };
}

/** Absolute 1-based line number of an index in `source`. */
function lineAt(source, index) {
  return (source.slice(0, index).match(/\n/g)?.length ?? 0) + 1;
}

/** CJK-bearing single-quoted literals inside a block. Comments are stripped first. */
function extractCopy(blockText, offset, source) {
  const withoutComments = blockText
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, (comment) => ' '.repeat(comment.length));

  const results = [];
  for (const match of withoutComments.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) {
    const value = match[1];
    if (!/[\u4e00-\u9fff]/.test(value)) continue;
    const after = withoutComments.slice(match.index + match[0].length);
    results.push({
      text: value,
      line: lineAt(source, offset + match.index),
      isKey: /^\s*:/.test(after),
    });
  }
  return results;
}

const shared = read(SHARED_MODULE);
const DEFICIT_WORDS = readStringArray(shared, 'READING_DEFICIT_WORDS');
const TEMPLATE_SMELLS = readStringArray(shared, 'READING_TEMPLATE_SMELLS');
const TEMPLATE_PATTERNS = readPatternArray(shared, 'READING_TEMPLATE_PATTERNS');
const JUDGE_PATTERNS = readPatternArray(shared, 'READING_JUDGE_PATTERNS');

/** Mirrors `lintReadingCopy` in the shared module; the words themselves come from it. */
function lintCopy(text, { strict = false } = {}) {
  const issues = [];
  for (const word of DEFICIT_WORDS) if (text.includes(word)) issues.push(`deficit:${word}`);
  for (const smell of TEMPLATE_SMELLS) if (text.includes(smell)) issues.push(`template:${smell}`);
  for (const pattern of TEMPLATE_PATTERNS) {
    const match = text.match(pattern);
    if (match) issues.push(`template-pattern:${match[0]}`);
  }
  for (const pattern of JUDGE_PATTERNS) {
    const match = text.match(pattern);
    if (match) issues.push(`judge:${match[0]}`);
  }
  if (/[!！]/.test(text)) issues.push('tone:exclamation');
  if (!strict) return issues;
  const terminal = text.replace(/[”」』）)]+$/g, '');
  if (!text.includes('你')) issues.push('subject:missing-you');
  if (/[；;]/.test(text)) issues.push('punct:semicolon');
  if (/——|--/.test(text)) issues.push('punct:dash-run');
  if (/[（(]/.test(text)) issues.push('punct:parenthetical');
  if (!/[。？?！!…]$/.test(terminal)) issues.push('punct:no-terminal-stop');
  return issues;
}

const copySource = read(COPY_SOURCE);
const BLOCKS = [
  'const ARCHETYPE_READINGS: Record<string, ArchetypeReading> = {',
  'const ARCHETYPE_NOTES: Record<string, string> = {',
  'const TRAIT_BEHAVIOUR: Record<TraitKey, Record<',
  'const practiceByState: Record<string, string> = {',
];

for (const declaration of BLOCKS) {
  const block = readObjectBlock(copySource, declaration);
  if (!block) continue;
  // TRAIT_BEHAVIOUR stores sentence fragments that the builder embeds before a
  // period; they are not standalone beats, so the sentence-level rules do not
  // apply. Object keys are labels: they keep the lexical checks, but not the
  // subject/punctuation rules.
  const strict = !declaration.includes('TRAIT_BEHAVIOUR');
  checked.blocks += 1;
  for (const entry of extractCopy(block.text, block.offset, copySource)) {
    checked.strings += 1;
    const issues = lintCopy(entry.text, { strict: strict && !entry.isKey });
    if (issues.length > 0) {
      fail(`${COPY_SOURCE}:${entry.line} ${issues.join(', ')}\n      ${entry.text.slice(0, 80)}`);
    }
  }
}

/**
 * Name consistency: the card is titled with the canonical name, so a definition
 * that opens with a different name explains something the reader is not seeing.
 */
const namesSource = read(ARCHETYPE_NAMES);
const canonical = new Map();
for (const match of namesSource.matchAll(/\{\s*id: '([a-z_]+)',\s*nameCn: '([^']+)'/g)) {
  canonical.set(match[1], match[2]);
}
if (canonical.size === 0) fail(`${ARCHETYPE_NAMES}: could not read canonical names`);

const readings = readObjectBlock(copySource, 'const ARCHETYPE_READINGS: Record<string, ArchetypeReading> = {');
/** @type {{id: string, body: string}[]} */
const readingEntries = [];
if (readings) {
  const entryPattern = /\n  ([a-z_]+): \{\n([\s\S]*?)\n  \},/g;
  for (const match of readings.text.matchAll(entryPattern)) {
    const [, id, body] = match;
    readingEntries.push({ id, body });
    const expected = canonical.get(id);
    if (!expected) {
      fail(`${COPY_SOURCE}: ARCHETYPE_READINGS has an entry for "${id}" that is not in the canonical registry`);
      continue;
    }
    const definition = body.match(/definition:\s*'((?:[^'\\]|\\.)*)'/);
    if (!definition) {
      fail(`${COPY_SOURCE}: ${id} has no definition line`);
      continue;
    }
    const quoted = [...definition[1].matchAll(/「([^」]{1,12})」/g)].map((entry) => entry[1]);
    for (const name of quoted) {
      if (name !== expected) {
        fail(`${COPY_SOURCE}: ${id} definition names 「${name}」 but the card title is 「${expected}」`);
      }
    }
  }
}

/**
 * Beat completeness: the fallback maps these seven fields onto eight beats
 * (name / scene / reason = mechanism + traitLens / misread / condition / shape /
 * order / practice). A missing field silently deletes a beat on the card, so the
 * table must stay whole.
 */
const REQUIRED_FIELDS = ['verdict', 'definition', 'signal', 'mechanism', 'misread', 'condition', 'practice'];
const BEAT_CEILING = 60;
const OPENER_FIELDS = ['definition', 'condition', 'practice'];
const OPENER_LIMIT = 3;
const openerCounts = new Map();
const report = [];
const allSentences = new Map();

for (const { id, body } of readingEntries) {
  const fields = {};
  for (const field of REQUIRED_FIELDS) {
    const match = body.match(new RegExp(`${field}:\\s*'((?:[^'\\\\]|\\\\.)*)'`));
    if (!match) {
      fail(`${COPY_SOURCE}: ARCHETYPE_READINGS.${id} is missing "${field}" — that deletes a beat on the card`);
      continue;
    }
    fields[field] = match[1];
  }

  for (const field of OPENER_FIELDS) {
    const text = fields[field];
    if (!text) continue;
    const stripped = field === 'definition' ? text.replace(/^「[^」]{1,12}」/, '') : text;
    const opener = [...stripped.replace(/^[“”"']/, '').trim()].slice(0, 4).join('');
    if (opener.length < 4) continue;
    const key = `${field}:${opener}`;
    if (!openerCounts.has(key)) openerCounts.set(key, []);
    openerCounts.get(key).push(id);
  }

  const lengths = Object.values(fields).map((text) => text.length);
  const over = Object.entries(fields)
    .filter(([, text]) => text.length > BEAT_CEILING)
    .map(([field, text]) => `${field}:${text.length}`);

  for (const [field, text] of Object.entries(fields)) {
    for (const sentence of text.split(/[。！？]/)) {
      const trimmed = sentence.trim();
      if (trimmed.length < 12) continue;
      if (!allSentences.has(trimmed)) allSentences.set(trimmed, []);
      allSentences.get(trimmed).push(`${id}.${field}`);
    }
  }

  report.push({
    id,
    total: lengths.reduce((sum, length) => sum + length, 0),
    longest: Math.max(...lengths),
    over,
  });
}

for (const [key, ids] of openerCounts) {
  if (ids.length <= OPENER_LIMIT) continue;
  const [field, opener] = key.split(':');
  fail(
    `${COPY_SOURCE}: ${ids.length} archetypes open "${field}" with "${opener}" (${ids.join(', ')}) — vary the opening`,
  );
}

/** Readability summary (G6): length distribution + duplicated sentences across archetypes. */
function printReadabilityReport(verbose) {
  const totals = report.map((entry) => entry.total).sort((a, b) => a - b);
  const longest = report.slice().sort((a, b) => b.total - a.total)[0];
  const shortest = totals.length > 0 ? totals[0] : 0;
  const average = totals.length > 0 ? Math.round(totals.reduce((sum, n) => sum + n, 0) / totals.length) : 0;
  const overCount = report.reduce((sum, entry) => sum + entry.over.length, 0);

  console.log(
    `   readability: ${average} chars/archetype (avg), ${shortest}–${longest?.total ?? 0} range, ` +
      `${overCount} field(s) over ${BEAT_CEILING} chars`,
  );
  if (verbose) {
    for (const entry of report) {
      const flag = entry.over.length > 0 ? ` over: ${entry.over.join(', ')}` : '';
      console.log(`   ${entry.id.padEnd(14)} ${String(entry.total).padStart(3)} chars${flag}`);
    }
  }
}

const duplicates = [...allSentences.entries()].filter(([, places]) => places.length > 1);
if (duplicates.length > 0) {
  for (const [sentence, places] of duplicates) {
    fail(`${COPY_SOURCE}: sentence reused across ${places.join(' / ')}\n      ${sentence}`);
  }
}

if (problems.length > 0) {
  console.error(`❌ reading copy: ${problems.length} problem(s)\n`);
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error(
    '\nRules: positives may describe a cost, never score the reader. ' +
      `See ${SHARED_MODULE} (R1–R10).`,
  );
  process.exit(1);
}

console.log(
  `✅ reading copy clean — ${checked.strings} curated strings across ${checked.blocks} tables ` +
    `(${DEFICIT_WORDS.length} deficit words, ${TEMPLATE_SMELLS.length} template smells, ` +
    `${TEMPLATE_PATTERNS.length} template frames, ${JUDGE_PATTERNS.length} judge patterns, ` +
    `${canonical.size} canonical names)`,
);
printReadabilityReport(VERBOSE);
if (VERBOSE) {
  console.log(`   deficit: ${DEFICIT_WORDS.join(' / ')}`);
  console.log(`   smells:  ${TEMPLATE_SMELLS.join(' / ')}`);
}
