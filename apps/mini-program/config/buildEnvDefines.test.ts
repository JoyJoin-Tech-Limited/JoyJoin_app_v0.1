import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Regression lock for `ReferenceError: Can't find variable: process` on device
 * (2026-11-30, personality-test results / slot stage blanked).
 *
 * WeChat has no Node `process` global. Every `process.env.X` in bundled runtime
 * code must be statically replaced by Taro's `defineConstants`; if a new key is
 * used in `src/**` (or `packages/shared/src/**`) without a matching define, the
 * identifier survives into the appservice bundle and throws during render.
 *
 * Root cause of the incident: `TARO_APP_ONBOARDING_LOGIN_TIMING_EXPERIMENT` was
 * read in the results page but never added to `defineConstants`.
 */

const miniProgramRoot = process.cwd()
const repoRoot = path.resolve(miniProgramRoot, '../..')
const configSource = readFileSync(path.join(miniProgramRoot, 'config/index.ts'), 'utf8')

const SCAN_ROOTS = [
  path.join(miniProgramRoot, 'src'),
  path.join(repoRoot, 'packages/shared/src'),
]

const IGNORED_DIRS = new Set(['node_modules', 'dist', '__tests__', '__mocks__', 'assets'])
const CODE_FILE = /\.[cm]?[jt]sx?$/
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/
const DEFINE_ENTRY = /'process\.env\.([A-Za-z_][A-Za-z0-9_]*)':/g
const ENV_USAGE = /process\.env\.([A-Za-z_][A-Za-z0-9_]*)/g

function collectCodeFiles(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue
      collectCodeFiles(path.join(dir, entry.name), files)
      continue
    }
    if (!entry.isFile()) continue
    if (!CODE_FILE.test(entry.name) || TEST_FILE.test(entry.name)) continue
    files.push(path.join(dir, entry.name))
  }
  return files
}

const definedKeys = new Set(
  Array.from(configSource.matchAll(DEFINE_ENTRY), (match) => match[1]),
)

const usages = new Map<string, Set<string>>()
for (const root of SCAN_ROOTS) {
  for (const file of collectCodeFiles(root)) {
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(ENV_USAGE)) {
      const key = match[1]
      const relative = path.relative(repoRoot, file)
      if (!usages.has(key)) usages.set(key, new Set())
      usages.get(key)!.add(relative)
    }
  }
}

describe('mini-program build-time env defines', () => {
  it('declares a defineConstants entry for every process.env key used in bundled code', () => {
    const missing = Array.from(usages.entries())
      .filter(([key]) => !definedKeys.has(key))
      .map(([key, files]) => `${key} (used in ${Array.from(files).join(', ')})`)

    expect(
      missing,
      'Add these keys to defineConstants in apps/mini-program/config/index.ts, ' +
        'otherwise WeChat throws "Can\'t find variable: process" at runtime.',
    ).toEqual([])
  })

  it('keeps the M2 login-timing experiment override defined', () => {
    expect(definedKeys.has('TARO_APP_ONBOARDING_LOGIN_TIMING_EXPERIMENT')).toBe(true)
  })
})
