#!/usr/bin/env node
/**
 * Copy-length guardrail — protect the 2026-12-02 copy charter from regressing
 * back into long, explanatory UI copy.
 *
 * The charter sets per-surface budgets (title 14 / body 20 / button 12 /
 * status 18 / loading 14 / toast 20). A blanket 20-character gate would also
 * reject trust copy, FAQ answers, legal lines and dynamic error messages, so
 * this guardrail uses a deliberately conservative *hard ceiling* of 28
 * characters and grandfathers existing offenders in a baseline.
 *
 * What it does:
 * - parses the configured user-facing copy files with the TypeScript parser
 *   (not regex), so object blocks / code / comments are never mistaken for copy;
 * - extracts JSX text nodes and static string literals containing CJK;
 * - skips className/id/test ids, analytics, imports and object keys;
 * - fails only on NEW strings over the hard ceiling, so the existing copy can
 *   be burned down deliberately instead of blocking every PR.
 *
 * Usage:
 *   node scripts/check/check-copy-length.mjs
 *   node scripts/check/check-copy-length.mjs --verbose
 *   node scripts/check/check-copy-length.mjs --write-baseline
 */

import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const ROOT = process.cwd()
const BASELINE_PATH = 'scripts/check/copy-length-baseline.json'
const HARD_LIMIT = 28
const VERBOSE = process.argv.includes('--verbose')
const WRITE_BASELINE = process.argv.includes('--write-baseline')

const SCAN_TARGETS = [
  'apps/mini-program/src/pages/onboarding/extended-data/index.tsx',
  'apps/mini-program/src/pages/onboarding/essential-data/index.tsx',
  'apps/mini-program/src/pages/onboarding/profile-review/index.tsx',
  'apps/mini-program/src/pages/onboarding/personality-test/results/FinalStage.tsx',
  'apps/mini-program/src/pages/matching-status',
  'apps/mini-program/src/pages/event-detail/index.tsx',
  'apps/mini-program/src/pages/event-feedback',
  'packages/shared/src/copy',
  'packages/shared/src/features/matching-status/viewModels.ts',
]

const SKIP_DIRS = new Set(['__tests__', 'node_modules', 'fixtures'])
const SKIP_FILE_SUFFIXES = ['.test.ts', '.test.tsx', '.spec.ts', '.spec.tsx']
// Admin flag descriptions / exception catalogs / tone metadata are not
// mini-program user copy. Scanning them would turn a copy ratchet into a
// 185-character admin-string audit.
const SKIP_FILES = new Set([
  'featureFlags.ts',
  'exceptions.ts',
  'toneMap.ts',
  'index.ts',
  // Developer-facing metadata only; the runtime imports it for
  // findReviewBlockedVocab, not for rendered copy.
  'terms.ts',
])
const SKIP_ATTRIBUTES = new Set([
  'className',
  'id',
  'testId',
  'testid',
  'data-testid',
  'role',
  'src',
  'href',
  'key',
  'style',
  'placeholderClass',
  'mode',
  'type',
  'confirmType',
  'maxlength',
  'duration',
  'icon',
  'size',
  'tier',
  'variant',
  'pose',
  'emotion',
])
const SKIP_CALLEES = new Set(['require', 'import'])
const SKIP_CALLEE_PREFIXES = ['track', 'log', 'report', 'record']

const CJK = /[\u4e00-\u9fa5]/
const problems = []
const extracted = []

function fail(message) {
  problems.push(message)
}

function walk(target, files = []) {
  const absolute = path.join(ROOT, target)
  if (!fs.existsSync(absolute)) {
    fail(`${target}: scan target not found (update SCAN_TARGETS if the file moved)`)
    return files
  }
  const stat = fs.statSync(absolute)
  if (stat.isFile()) {
    files.push(absolute)
    return files
  }
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(path.join(target, entry.name), files)
      continue
    }
    if (!entry.name.endsWith('.ts') && !entry.name.endsWith('.tsx')) continue
    if (SKIP_FILE_SUFFIXES.some((suffix) => entry.name.endsWith(suffix))) continue
    if (SKIP_FILES.has(entry.name)) continue
    files.push(path.join(absolute, entry.name))
  }
  return files
}

function attributeName(node) {
  return ts.isJsxAttribute(node) ? node.name.getText() : ''
}

function shouldSkipString(node) {
  const parent = node.parent
  if (!parent) return false
  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) return true
  if (ts.isExternalModuleReference(parent)) return true
  if (ts.isPropertyAssignment(parent) && parent.name === node) return true
  if (ts.isJsxAttribute(parent) && SKIP_ATTRIBUTES.has(attributeName(parent))) return true
  if (ts.isJsxAttribute(parent) && attributeName(parent).startsWith('data-')) return true
  if (ts.isCallExpression(parent)) {
    const callee = parent.expression.getText()
    if (SKIP_CALLEES.has(callee)) return true
    if (SKIP_CALLEE_PREFIXES.some((prefix) => callee.startsWith(prefix))) return true
  }
  return false
}

function collect(file) {
  const source = fs.readFileSync(file, 'utf8')
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const relative = path.relative(ROOT, file).split(path.sep).join('/')

  function add(text, line) {
    const normalized = text.replace(/\s+/g, ' ').trim()
    if (!normalized || !CJK.test(normalized)) return
    const length = [...normalized].length
    extracted.push({ file: relative, line, text: normalized, length })
  }

  function visit(node) {
    if (ts.isJsxText(node)) {
      add(node.getText(sourceFile), sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1)
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!shouldSkipString(node)) {
        add(node.text, sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1)
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
}

for (const target of SCAN_TARGETS) {
  for (const file of walk(target)) collect(file)
}

const byKey = new Map()
for (const entry of extracted) {
  const key = `${entry.file}\u0000${entry.text}`
  if (!byKey.has(key)) byKey.set(key, entry)
}
const offenders = [...byKey.values()]
  .filter((entry) => entry.length > HARD_LIMIT)
  .sort((a, b) => b.length - a.length || a.file.localeCompare(b.file))

if (WRITE_BASELINE) {
  const payload = {
    version: 1,
    hardLimit: HARD_LIMIT,
    note: 'Grandfathered copy over the hard ceiling. Remove entries as copy is shortened; never add an entry to make a new sentence pass.',
    entries: offenders.map(({ file, text, length }) => ({ file, text, length })),
  }
  fs.writeFileSync(path.join(ROOT, BASELINE_PATH), `${JSON.stringify(payload, null, 2)}\n`)
  console.log(`copy-length: wrote ${offenders.length} baseline entr${offenders.length === 1 ? 'y' : 'ies'} to ${BASELINE_PATH}`)
  process.exit(0)
}

let baseline = { version: 1, hardLimit: HARD_LIMIT, entries: [] }
if (fs.existsSync(path.join(ROOT, BASELINE_PATH))) {
  baseline = JSON.parse(fs.readFileSync(path.join(ROOT, BASELINE_PATH), 'utf8'))
  if (baseline.hardLimit !== HARD_LIMIT) {
    fail(`${BASELINE_PATH}: hardLimit ${baseline.hardLimit} does not match ${HARD_LIMIT}; regenerate the baseline deliberately`)
  }
} else {
  fail(`${BASELINE_PATH}: missing; run --write-baseline once and review the list`)
}

const baselineKeys = new Set((baseline.entries ?? []).map((entry) => `${entry.file}\u0000${entry.text}`))
const newOffenders = offenders.filter((entry) => !baselineKeys.has(`${entry.file}\u0000${entry.text}`))
const offenderKeys = new Set(offenders.map((entry) => `${entry.file}\u0000${entry.text}`))
const staleEntries = (baseline.entries ?? []).filter((entry) => !offenderKeys.has(`${entry.file}\u0000${entry.text}`))

console.log(
  `copy-length: ${extracted.length} strings scanned, ${offenders.length} over ${HARD_LIMIT} chars, ${newOffenders.length} new, ${baselineKeys.size} baseline`,
)
if (VERBOSE) {
  for (const entry of offenders) {
    console.log(`  ${entry.length}  ${entry.file}:${entry.line}  ${entry.text}`)
  }
}
if (staleEntries.length > 0) {
  console.log(`copy-length: ${staleEntries.length} baseline entr${staleEntries.length === 1 ? 'y is' : 'ies are'} no longer present; prune with --write-baseline when convenient`)
}
if (newOffenders.length > 0) {
  for (const entry of newOffenders.slice(0, 20)) {
    console.log(`  NEW ${entry.length}  ${entry.file}:${entry.line}  ${entry.text}`)
  }
  if (newOffenders.length > 20) console.log(`  …and ${newOffenders.length - 20} more`)
  fail(`${newOffenders.length} new copy string(s) exceed the ${HARD_LIMIT}-character hard ceiling; split or shorten them, or write a deliberate baseline update`)
}

if (problems.length > 0) {
  console.error('❌ copy-length guardrail failed')
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(`✓ copy-length: no new strings over ${HARD_LIMIT} characters`)
