#!/usr/bin/env node
/**
 * Brand-font coverage gate.
 *
 * The shipped Alimama woff2 is a generated subset. When user-facing copy gains
 * a character that the subset cannot render, the mini-program silently falls
 * back to PingFang mid-string — exactly the 2026-12-03 incident (`凝` was
 * missing while present in the source TTF).
 *
 * This gate scans the same trees the subsetting script scans and fails when a
 * scanned character exists in the original TTF but not in the shipped subset.
 * Characters missing from BOTH are reported as warnings: no regeneration can
 * fix them, only a copy change or a font change can.
 *
 * Manifest: apps/mini-program/src/assets/fonts/Alimama/*.manifest.json
 * Regenerate it with:
 *   python3 apps/mini-program/scripts/subset-brand-font.py --manifest-only
 * (the normal subsetting run also rewrites it).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const MANIFEST = join(
  ROOT,
  'apps/mini-program/src/assets/fonts/Alimama/AlimamaFangYuanTiVF-Thin.manifest.json',
)
const SCAN_PATHS = ['apps/mini-program/src', 'packages/shared/src']
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.scss', '.css', '.json'])
const SKIP_DIRS = new Set(['node_modules', 'assets', 'native-custom-tab-bar', '__tests__', '__mocks__'])
// Same ranges as subset-brand-font.py: CJK unified + extension A + CJK punctuation.
const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u3000-\u303f]/gu

function walk(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(join(dir, entry.name), out)
      continue
    }
    if (!entry.isFile()) continue
    const dot = entry.name.lastIndexOf('.')
    if (dot === -1 || !EXTENSIONS.has(entry.name.slice(dot))) continue
    out.push(join(dir, entry.name))
  }
}

function main() {
  let manifest
  try {
    manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  } catch (error) {
    console.error(`✗ brand-font-coverage: cannot read manifest at ${relative(ROOT, MANIFEST)}`)
    console.error(`  ${error.message}`)
    console.error('  Regenerate: python3 apps/mini-program/scripts/subset-brand-font.py --manifest-only')
    process.exit(1)
  }

  const subset = new Set(manifest.subset ?? [])
  const source = new Set(manifest.source ?? [])
  if (subset.size === 0) {
    console.error('✗ brand-font-coverage: manifest has no subset codepoints')
    process.exit(1)
  }

  const files = []
  for (const scanPath of SCAN_PATHS) walk(join(ROOT, scanPath), files)

  const used = new Set()
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(CJK_RE)) used.add(match[0].codePointAt(0))
  }

  const missing = [...used].filter((cp) => !subset.has(cp)).sort((a, b) => a - b)
  const fixable = missing.filter((cp) => source.has(cp))
  const unfixable = missing.filter((cp) => !source.has(cp))

  const fmt = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')} ${String.fromCodePoint(cp)}`

  if (unfixable.length > 0) {
    console.warn(
      `⚠ brand-font-coverage: ${unfixable.length} character(s) are in neither the subset nor the source TTF ` +
        '(regeneration cannot help; fix copy or the font):',
    )
    console.warn(`  ${unfixable.slice(0, 20).map(fmt).join('  ')}`)
  }

  if (fixable.length > 0) {
    console.error(
      `✗ brand-font-coverage: ${fixable.length} character(s) are used by copy, present in the source TTF, ` +
        'but missing from the shipped subset:',
    )
    console.error(`  ${fixable.slice(0, 40).map(fmt).join('  ')}`)
    console.error('  Regenerate: python3 apps/mini-program/scripts/subset-brand-font.py --aggressive')
    process.exit(1)
  }

  console.log(
    `✓ brand-font-coverage: ${used.size} characters scanned, ${files.length} files, ` +
      `0 fixable gaps (${unfixable.length} known source-font gaps)`,
  )
}

main()
