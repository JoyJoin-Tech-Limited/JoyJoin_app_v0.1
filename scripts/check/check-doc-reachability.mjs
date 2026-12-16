#!/usr/bin/env node
/**
 * check-doc-reachability.mjs — docs index reachability guardrail
 *
 * `docs/README.md` is a CURATED index: it never owes a link to all 400+ docs
 * (archive/, proposals/, reports/, deliverables/, handoffs/, hiring/ and most
 * `lovart-brief-*` files are deliberately excluded). What it does owe is
 * REACHABILITY: any doc that `AGENTS.md`, `apps/mini-program/AGENTS.md` or
 * `DEVELOPER_QUICK_REFERENCE.md` sends a worker to must be one click away,
 * and every link it does publish must resolve.
 *
 * Origin: 2026-12-15 docs sync. 36 docs cited from those three files were
 * unreachable from the index — including the entire `docs/agent-context/`
 * tree, which agents are instructed to load on demand. Nothing failed,
 * because nothing checked. See `docs/deliberations/2026-12-15-ten-day-practice-retro.md` §3/M8.
 *
 * Checks:
 *   1. Every `docs/…md` path cited in a source doc exists on disk.
 *   2. Every such path is linked from `docs/README.md` (or is the index itself).
 *   3. Every `](./…)` link published in `docs/README.md` resolves on disk.
 *
 * Globs (`docs/agent-context/*.md`) and directory references are skipped —
 * a glob cannot be clicked, so an enumerated index row is the requirement.
 *
 * Exit codes:
 *   0 — index is reachable and internally sound
 *   1 — at least one unreachable citation or broken link
 *
 * Usage:
 *   node scripts/check/check-doc-reachability.mjs
 *   node scripts/check/check-doc-reachability.mjs --verbose
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.JOYJOIN_DOC_CHECK_ROOT
  ? path.resolve(process.env.JOYJOIN_DOC_CHECK_ROOT)
  : path.resolve(__dirname, '../..');

const INDEX = 'docs/README.md';

/** Documents that route workers; anything they cite must be reachable. */
const SOURCES = [
  'AGENTS.md',
  'apps/mini-program/AGENTS.md',
  'DEVELOPER_QUICK_REFERENCE.md',
];

// ═══════════════════════════════════════════════════════════════════════════════
// Intentional exceptions — each needs a reason, or it is not an exception
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Cited docs that are allowed to be absent from the index.
 * Keys are repo-relative paths (`docs/…`).
 * @type {Record<string, string>}
 */
const REACHABILITY_ALLOWLIST = {
  // none yet — add only with a reason, and prefer fixing the index instead.
};

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

const verbose = process.argv.includes('--verbose');

const read = (rel) => {
  try {
    return fs.readFileSync(path.join(root, rel), 'utf8');
  } catch {
    return null;
  }
};

const exists = (rel) => fs.existsSync(path.join(root, rel));

/** @returns {string[]} repo-relative `docs/…md` paths cited in `text` */
function collectCitations(text) {
  const found = new Set();
  const push = (raw) => {
    if (!raw) return;
    let p = raw.trim();
    if (p.includes('*')) return;         // globs cannot be clicked
    if (p.endsWith('/')) return;         // directory reference
    if (!p.endsWith('.md')) return;
    // Normalise `./docs/x.md`, `/docs/x.md`, `docs/x.md`
    p = p.replace(/^\.?\//, '').replace(/^\//, '');
    if (!p.startsWith('docs/')) return;
    // Strip anchors and queries
    p = p.split('#')[0].split('?')[0];
    if (!p) return;
    found.add(p);
  };

  // 1. Backticked paths: `docs/agent-context/onboarding.md`
  for (const m of text.matchAll(/`([^`\n]+?\.md)`/g)) push(m[1]);
  // 2. Markdown links: [label](./docs/x.md) or [label](docs/x.md)
  for (const m of text.matchAll(/\]\(([^)\s]+?\.md)(?:#[^)]*)?\)/g)) push(m[1]);

  return [...found];
}

/** @returns {{ target: string, line: number }[]} `./…` links published by the index */
function collectIndexLinks(text) {
  const out = [];
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/\]\(\.\/([^)\s]+)\)/g)) {
      out.push({ target: m[1].split('#')[0].split('?')[0], line: i + 1 });
    }
  });
  return out;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Run
// ═══════════════════════════════════════════════════════════════════════════════

const indexText = read(INDEX);
if (indexText === null) {
  console.error(`❌ ${INDEX} not found.`);
  process.exit(1);
}

/** repo-relative targets the index publishes, e.g. `docs/agent-context/onboarding.md` */
const indexed = new Set();
const brokenLinks = [];
for (const { target, line } of collectIndexLinks(indexText)) {
  const repoRel = path.posix.normalize(path.posix.join('docs', target));
  indexed.add(repoRel);
  if (!exists(repoRel)) {
    brokenLinks.push({ target, line });
  }
}

const missingOnDisk = [];
const unreachable = [];
let citationCount = 0;

for (const src of SOURCES) {
  const text = read(src);
  if (text === null) {
    console.warn(`⚠️  source doc missing, skipped: ${src}`);
    continue;
  }
  for (const rel of collectCitations(text)) {
    citationCount += 1;
    if (!exists(rel)) {
      missingOnDisk.push({ rel, src });
      continue;
    }
    if (rel === INDEX) continue; // the index need not link to itself
    if (indexed.has(rel)) continue;
    if (rel in REACHABILITY_ALLOWLIST) continue;
    unreachable.push({ rel, src });
  }
}

const violations = [];

for (const { rel, src } of missingOnDisk) {
  violations.push(`Cited but missing on disk: ${rel}  (cited by ${src})`);
}

const unreachableUnique = new Map();
for (const { rel, src } of unreachable) {
  if (!unreachableUnique.has(rel)) unreachableUnique.set(rel, new Set());
  unreachableUnique.get(rel).add(src);
}
for (const [rel, srcs] of unreachableUnique) {
  violations.push(
    `Cited but not reachable from ${INDEX}: ${rel}  (cited by ${[...srcs].join(', ')})`,
  );
}

for (const { target, line } of brokenLinks) {
  violations.push(`Broken index link: ./${target}  (${INDEX}:${line})`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Output
// ═══════════════════════════════════════════════════════════════════════════════

if (verbose) {
  console.log(`Sources: ${SOURCES.join(', ')}`);
  console.log(`Citations collected: ${citationCount}`);
  console.log(`Index links published: ${indexed.size}`);
}

if (violations.length > 0) {
  console.log('❌ Doc reachability violations:');
  for (const v of violations) console.log(`  - ${v}`);
  console.log(
    `\nFound ${violations.length} violation(s).\n` +
      'Fix by either adding the doc to the right section of ' +
      `${INDEX}, or correcting the citing path.\n` +
      'The index is curated — do NOT bulk-index archive/, proposals/,\n' +
      'reports/, deliverables/, handoffs/ or hiring/. Reachability for\n' +
      'docs a worker is sent to, not completeness.',
  );
  process.exit(1);
}

console.log(
  `✓ doc-reachability: ${citationCount} citation(s) from ${SOURCES.length} routing docs all resolve and are indexed; ` +
    `${indexed.size} index link(s) resolve`,
);
process.exit(0);
