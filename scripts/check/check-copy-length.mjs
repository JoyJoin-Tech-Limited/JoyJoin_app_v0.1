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
 *   be burned down deliberately instead of blocking every PR;
 * - keeps a protected list of payment/refund/trust/compliance/personality/Flash
 *   copy that must never be deleted or rewritten;
 * - reports per-screen and per-file visible character counts, and can fail a
 *   PR whose net visible characters increased.
 *
 * Usage:
 *   node scripts/check/check-copy-length.mjs
 *   node scripts/check/check-copy-length.mjs --verbose
 *   node scripts/check/check-copy-length.mjs --report
 *   node scripts/check/check-copy-length.mjs --report --fail-on-net-increase
 *   node scripts/check/check-copy-length.mjs --write-baseline
 *   node scripts/check/check-copy-length.mjs --write-report-baseline
 *
 * The `--report` / `--fail-on-net-increase` pair is the per-PR net-character
 * gate in docs/design/2026-12-03-copy-compression-decision.md §6.1/§8. The
 * hard ceiling and protected list run on every guardrails invocation.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const ROOT = process.cwd()
export const HARD_LIMIT = 28
export const BASELINE_PATH = 'scripts/check/copy-length-baseline.json'
export const PROTECTED_PATH = 'scripts/check/copy-length-protected.json'
export const REPORT_BASELINE_PATH = 'scripts/check/copy-length-report-baseline.json'

const VERBOSE = process.argv.includes('--verbose')
const WRITE_BASELINE = process.argv.includes('--write-baseline')
const WRITE_REPORT_BASELINE = process.argv.includes('--write-report-baseline')
const REPORT = process.argv.includes('--report')
const FAIL_ON_NET_INCREASE = process.argv.includes('--fail-on-net-increase')

export const SCAN_TARGETS = [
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

/** Screen buckets used by `--report`; files outside the four screens stay visible as 报名/其他. */
export function screenFor(file) {
  if (file.includes('onboarding/extended-data')) return '兴趣'
  if (file.includes('onboarding/personality-test/results')) return '结果'
  if (file.includes('matching-status')) return '排桌中'
  if (file.includes('event-detail')) return '活动详情'
  if (file.includes('packages/shared/src/copy')) return '共享文案'
  return '报名/其他'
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

/**
 * Extracts visible CJK copy from a TS/TSX source string. Pure so the fixture
 * tests can exercise the same parser the CLI uses.
 */
export function extractFromSource(source, relative) {
  const sourceFile = ts.createSourceFile(
    relative,
    source,
    ts.ScriptTarget.Latest,
    true,
    relative.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const entries = []

  function add(text, line) {
    const normalized = text.replace(/\s+/g, ' ').trim()
    if (!normalized || !CJK.test(normalized)) return
    const length = [...normalized].length
    entries.push({ file: relative, line, text: normalized, length })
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
  return entries
}

export function extractFromFile(file, root = ROOT) {
  const source = fs.readFileSync(file, 'utf8')
  return extractFromSource(source, path.relative(root, file).split(path.sep).join('/'))
}

function walk(target, root = ROOT, files = []) {
  const absolute = path.join(root, target)
  if (!fs.existsSync(absolute)) {
    throw new Error(`${target}: scan target not found (update SCAN_TARGETS if the file moved)`)
  }
  const stat = fs.statSync(absolute)
  if (stat.isFile()) {
    files.push(absolute)
    return files
  }
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(path.join(target, entry.name), root, files)
      continue
    }
    if (!entry.name.endsWith('.ts') && !entry.name.endsWith('.tsx')) continue
    if (SKIP_FILE_SUFFIXES.some((suffix) => entry.name.endsWith(suffix))) continue
    if (SKIP_FILES.has(entry.name)) continue
    files.push(path.join(absolute, entry.name))
  }
  return files
}

/** Dedupe by file + text: one sentence repeated in a component counts once. */
export function dedupe(entries) {
  const byKey = new Map()
  for (const entry of entries) {
    const key = `${entry.file}\u0000${entry.text}`
    if (!byKey.has(key)) byKey.set(key, entry)
  }
  return [...byKey.values()]
}

/** Per-file and total visible copy counts. */
export function summarize(entries) {
  const byFile = new Map()
  for (const entry of entries) {
    const current = byFile.get(entry.file) ?? {
      file: entry.file,
      screen: screenFor(entry.file),
      strings: 0,
      chars: 0,
      maxLength: 0,
    }
    current.strings += 1
    current.chars += entry.length
    current.maxLength = Math.max(current.maxLength, entry.length)
    byFile.set(entry.file, current)
  }
  const files = [...byFile.values()].sort((a, b) => b.chars - a.chars || a.file.localeCompare(b.file))
  const screens = {}
  for (const file of files) {
    screens[file.screen] = (screens[file.screen] ?? 0) + file.chars
  }
  return {
    files,
    screens,
    totalStrings: entries.length,
    totalChars: files.reduce((sum, file) => sum + file.chars, 0),
  }
}

/** Deltas against a previous report baseline; removed files count as a decrease. */
export function diffSummary(summary, baseline) {
  const previousFiles = baseline?.files ?? {}
  const files = summary.files.map((file) => ({
    ...file,
    delta: file.chars - (previousFiles[file.file] ?? 0),
  }))
  const currentFiles = new Set(summary.files.map((file) => file.file))
  for (const [file, chars] of Object.entries(previousFiles)) {
    if (!currentFiles.has(file)) {
      files.push({ file, screen: screenFor(file), strings: 0, chars: 0, maxLength: 0, delta: -chars })
    }
  }
  for (const file of files) {
    if (file.delta === 0) continue
    file.screen = screenFor(file.file)
  }
  const previousScreens = baseline?.screens ?? {}
  const screens = {}
  for (const screen of new Set([...Object.keys(summary.screens), ...Object.keys(previousScreens)])) {
    screens[screen] = (summary.screens[screen] ?? 0) - (previousScreens[screen] ?? 0)
  }
  return {
    files: files.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.file.localeCompare(b.file)),
    screens,
    totalDelta: summary.totalChars - (baseline?.totalChars ?? 0),
    hasBaseline: Boolean(baseline),
  }
}

/**
 * Validates the hard-freeze list. Exact-match entries must still be present in
 * the extracted copy; `mode: "source"` entries are raw source fingerprints for
 * template strings (host duty line) and assets outside the AST scan scope.
 */
export function validateProtected(extracted, config, root = ROOT) {
  const problems = []
  const entries = config?.entries
  if (!Array.isArray(entries) || entries.length === 0) {
    return { problems: [`${PROTECTED_PATH}: entries array is missing or empty`], checked: 0 }
  }

  const extractedByFile = new Map()
  for (const entry of extracted) {
    if (!extractedByFile.has(entry.file)) extractedByFile.set(entry.file, new Set())
    extractedByFile.get(entry.file).add(entry.text)
  }

  const seen = new Set()
  for (const [index, entry] of entries.entries()) {
    const label = `${PROTECTED_PATH}[${index}]`
    if (!entry || typeof entry.file !== 'string' || typeof entry.text !== 'string') {
      problems.push(`${label}: needs string "file" and "text"`)
      continue
    }
    if (typeof entry.reason !== 'string' || entry.reason.trim() === '') {
      problems.push(`${label} (${entry.file}): needs a "reason" so the freeze stays reviewable`)
    }
    const key = `${entry.file}\u0000${entry.text}`
    if (seen.has(key)) {
      problems.push(`${label}: duplicate entry for ${entry.file}`)
      continue
    }
    seen.add(key)

    if (entry.mode === 'source') {
      const sourcePath = path.join(root, entry.file)
      if (!fs.existsSync(sourcePath)) {
        problems.push(`${label}: source file not found: ${entry.file}`)
        continue
      }
      const source = fs.readFileSync(sourcePath, 'utf8')
      if (!source.includes(entry.text)) {
        problems.push(`${label}: protected source copy is missing or rewritten in ${entry.file}: ${entry.text}`)
      }
      continue
    }

    if (!extractedByFile.get(entry.file)?.has(entry.text)) {
      problems.push(`${label}: protected copy is missing or rewritten in ${entry.file}: ${entry.text}`)
    }
  }

  return { problems, checked: entries.length }
}

/** Offenders that are neither grandfathered nor protected. */
export function findNewOffenders(offenders, baselineEntries, protectedEntries = []) {
  const baselineKeys = new Set((baselineEntries ?? []).map((entry) => `${entry.file}\u0000${entry.text}`))
  const protectedKeys = new Set(
    (protectedEntries ?? [])
      .filter((entry) => entry.mode !== 'source')
      .map((entry) => `${entry.file}\u0000${entry.text}`),
  )
  return offenders.filter((entry) => {
    const key = `${entry.file}\u0000${entry.text}`
    return !baselineKeys.has(key) && !protectedKeys.has(key)
  })
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'))
}

function writeJson(file, payload) {
  fs.writeFileSync(path.join(ROOT, file), `${JSON.stringify(payload, null, 2)}\n`)
}

function reportPayload(summary) {
  return {
    version: 1,
    note: 'Frozen visible-copy totals (post-Wave-1/2/3a, 2026-12-04). Do not regenerate in normal PRs: this file is the freeze reference that makes the per-PR gate monotonic (total chars delta <= 0). Regenerate only for a deliberate re-freeze, with PM/UIUX sign-off in the PR.',
    totalStrings: summary.totalStrings,
    totalChars: summary.totalChars,
    screens: summary.screens,
    files: Object.fromEntries(summary.files.map((file) => [file.file, file.chars])),
  }
}

function printReport(summary, diff) {
  const rows = Object.entries(summary.screens).sort((a, b) => b[1] - a[1])
  console.log('copy-length report (deduped visible CJK copy)')
  console.log('  screen          strings   chars    delta')
  for (const [screen, chars] of rows) {
    const screenFiles = summary.files.filter((file) => file.screen === screen)
    const strings = screenFiles.reduce((sum, file) => sum + file.strings, 0)
    const delta = diff?.screens?.[screen] ?? 0
    const sign = diff?.hasBaseline && delta !== 0 ? `${delta > 0 ? '+' : ''}${delta}` : '—'
    console.log(`  ${screen.padEnd(14)}  ${String(strings).padStart(7)}  ${String(chars).padStart(6)}  ${sign}`)
  }
  const totalSign = diff?.hasBaseline ? `${diff.totalDelta > 0 ? '+' : ''}${diff.totalDelta}` : '—'
  console.log(`  ${'total'.padEnd(14)}  ${String(summary.totalStrings).padStart(7)}  ${String(summary.totalChars).padStart(6)}  ${totalSign}`)

  const changed = diff?.files?.filter((file) => file.delta !== 0).slice(0, 12) ?? []
  if (changed.length > 0) {
    console.log('  largest changes:')
    for (const file of changed) {
      const sign = `${file.delta > 0 ? '+' : ''}${file.delta}`
      console.log(`    ${sign.padStart(6)}  ${file.chars}  ${file.file}`)
    }
  }
}

export function runChecks({ root = ROOT, report = REPORT, failOnNetIncrease = FAIL_ON_NET_INCREASE } = {}) {
  const problems = []
  const extracted = []
  for (const target of SCAN_TARGETS) {
    let files
    try {
      files = walk(target, root)
    } catch (error) {
      problems.push(error.message)
      continue
    }
    for (const file of files) extracted.push(...extractFromFile(file, root))
  }
  const unique = dedupe(extracted)
  const offenders = unique
    .filter((entry) => entry.length > HARD_LIMIT)
    .sort((a, b) => b.length - a.length || a.file.localeCompare(b.file))
  const summary = summarize(unique)

  if (WRITE_BASELINE) {
    writeJson(BASELINE_PATH, {
      version: 1,
      hardLimit: HARD_LIMIT,
      note: 'Grandfathered copy over the hard ceiling. Remove entries as copy is shortened; never add an entry to make a new sentence pass.',
      entries: offenders.map(({ file, text, length }) => ({ file, text, length })),
    })
    console.log(`copy-length: wrote ${offenders.length} baseline entr${offenders.length === 1 ? 'y' : 'ies'} to ${BASELINE_PATH}`)
    return { problems, offenders, summary, exitEarly: true }
  }

  if (WRITE_REPORT_BASELINE) {
    writeJson(REPORT_BASELINE_PATH, reportPayload(summary))
    console.log(`copy-length: wrote report baseline (${summary.totalStrings} strings / ${summary.totalChars} chars) to ${REPORT_BASELINE_PATH}`)
    return { problems, offenders, summary, exitEarly: true }
  }

  let baseline = { version: 1, hardLimit: HARD_LIMIT, entries: [] }
  if (fs.existsSync(path.join(root, BASELINE_PATH))) {
    baseline = readJson(BASELINE_PATH)
    if (baseline.hardLimit !== HARD_LIMIT) {
      problems.push(`${BASELINE_PATH}: hardLimit ${baseline.hardLimit} does not match ${HARD_LIMIT}; regenerate the baseline deliberately`)
    }
  } else {
    problems.push(`${BASELINE_PATH}: missing; run --write-baseline once and review the list`)
  }

  let protectedConfig
  if (fs.existsSync(path.join(root, PROTECTED_PATH))) {
    protectedConfig = readJson(PROTECTED_PATH)
  } else {
    problems.push(`${PROTECTED_PATH}: missing; the hard-freeze list is a required part of the copy contract`)
  }

  const protectedResult = protectedConfig
    ? validateProtected(unique, protectedConfig, root)
    : { problems: [], checked: 0 }
  problems.push(...protectedResult.problems)

  const newOffenders = findNewOffenders(offenders, baseline.entries, protectedConfig?.entries)
  if (newOffenders.length > 0) {
    for (const entry of newOffenders.slice(0, 20)) {
      console.log(`  NEW ${entry.length}  ${entry.file}:${entry.line}  ${entry.text}`)
    }
    if (newOffenders.length > 20) console.log(`  …and ${newOffenders.length - 20} more`)
    problems.push(`${newOffenders.length} new copy string(s) exceed the ${HARD_LIMIT}-character hard ceiling; split or shorten them, or write a deliberate baseline update`)
  }

  const reportBaselinePath = path.join(root, REPORT_BASELINE_PATH)
  const reportBaseline = fs.existsSync(reportBaselinePath) ? readJson(REPORT_BASELINE_PATH) : null
  const diff = diffSummary(summary, reportBaseline)

  if (report || failOnNetIncrease) printReport(summary, diff)

  if (failOnNetIncrease) {
    if (!reportBaseline) {
      problems.push(`${REPORT_BASELINE_PATH}: missing; run --write-report-baseline once and review the totals`)
    } else if (diff.totalDelta > 0) {
      const increases = diff.files.filter((file) => file.delta > 0).slice(0, 8)
      for (const file of increases) console.log(`  +${file.delta}  ${file.file}`)
      problems.push(`visible copy net +${diff.totalDelta} characters vs baseline; the per-PR gate is <= 0 (delete before add)`)
    }
  }

  console.log(
    `copy-length: ${unique.length} strings scanned, ${offenders.length} over ${HARD_LIMIT} chars, ${newOffenders.length} new, ${baseline.entries?.length ?? 0} baseline, ${protectedResult.checked} protected`,
  )
  if (VERBOSE) {
    for (const entry of offenders) {
      console.log(`  ${entry.length}  ${entry.file}:${entry.line}  ${entry.text}`)
    }
  }
  const staleEntries = (baseline.entries ?? []).filter(
    (entry) => !offenders.some((offender) => offender.file === entry.file && offender.text === entry.text),
  )
  if (staleEntries.length > 0) {
    console.log(`copy-length: ${staleEntries.length} baseline entr${staleEntries.length === 1 ? 'y is' : 'ies are'} no longer present; prune with --write-baseline when convenient`)
  }

  return { problems, offenders, newOffenders, summary, diff, protectedResult }
}

function main() {
  const result = runChecks()
  if (result.exitEarly) return
  if (result.problems.length > 0) {
    console.error('❌ copy-length guardrail failed')
    for (const problem of result.problems) console.error(`  - ${problem}`)
    process.exit(1)
  }
  console.log(`✓ copy-length: no new strings over ${HARD_LIMIT} characters; protected copy intact`)
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) main()
