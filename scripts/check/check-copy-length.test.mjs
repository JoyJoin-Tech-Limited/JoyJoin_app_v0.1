import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  HARD_LIMIT,
  dedupe,
  extractFromSource,
  findNewOffenders,
  screenFor,
  summarize,
  validateProtected,
} from './check-copy-length.mjs'

const ROOT = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')

const SCREEN_SOURCE = `
export function Screen() {
  return (
    <View className='copy-length-fixture' data-track='screen'>
      <Text>坚持每周去一次健身房</Text>
      <Text>{'已经选好两个兴趣'}</Text>
      <Text>{trackEvent('点击了很长很长的分析事件名称')}</Text>
    </View>
  )
}
`

test('extracts JSX text and CJK strings but skips classes and analytics', () => {
  const entries = extractFromSource(SCREEN_SOURCE, 'fixtures/Screen.tsx')
  assert.deepEqual(
    entries.map((entry) => entry.text),
    ['坚持每周去一次健身房', '已经选好两个兴趣'],
  )
})

test('dedupes repeated copy inside one file', () => {
  const entries = extractFromSource(
    `
export function A() { return <Text>同一句文案</Text> }
export function B() { return <Text>同一句文案</Text> }
`,
    'fixtures/Repeat.tsx',
  )
  assert.equal(entries.length, 2)
  assert.equal(dedupe(entries).length, 1)
})

test('summarize groups characters by file and screen', () => {
  const entries = [
    { file: 'apps/mini-program/src/pages/event-detail/index.tsx', text: '活动详情', length: 4 },
    { file: 'apps/mini-program/src/pages/event-detail/index.tsx', text: '查看场地', length: 4 },
    { file: 'packages/shared/src/copy/eventFaqCopy.ts', text: '退款说明', length: 4 },
  ]
  const summary = summarize(entries)
  assert.equal(summary.totalStrings, 3)
  assert.equal(summary.totalChars, 12)
  assert.equal(summary.screens['活动详情'], 8)
  assert.equal(summary.screens['共享文案'], 4)
  assert.equal(summary.files[0].screen, '活动详情')
})

test('screenFor maps the four decision screens and shared copy', () => {
  assert.equal(screenFor('apps/mini-program/src/pages/onboarding/extended-data/index.tsx'), '兴趣')
  assert.equal(screenFor('apps/mini-program/src/pages/onboarding/personality-test/results/FinalStage.tsx'), '结果')
  assert.equal(screenFor('apps/mini-program/src/pages/matching-status/MatchingStatusSections.tsx'), '排桌中')
  assert.equal(screenFor('apps/mini-program/src/pages/event-detail/index.tsx'), '活动详情')
  assert.equal(screenFor('packages/shared/src/copy/errorBaselines.ts'), '共享文案')
  assert.equal(screenFor('apps/mini-program/src/pages/payments/event-ticket-payment/index.tsx'), '报名/其他')
})

test('protected copy passes when the exact sentence is still present', () => {
  const config = {
    entries: [{ file: 'fixtures/Screen.tsx', text: '退款说明', reason: '退款条件' }],
  }
  const result = validateProtected([{ file: 'fixtures/Screen.tsx', text: '退款说明' }], config, ROOT)
  assert.deepEqual(result.problems, [])
  assert.equal(result.checked, 1)
})

test('protected copy fails when it is deleted', () => {
  const config = {
    entries: [{ file: 'fixtures/Screen.tsx', text: '退款说明', reason: '退款条件' }],
  }
  const result = validateProtected([{ file: 'fixtures/Screen.tsx', text: '全额退款' }], config, ROOT)
  assert.equal(result.problems.length, 1)
  assert.match(result.problems[0], /missing or rewritten/)
})

test('protected copy fails when it is rewritten', () => {
  const config = {
    entries: [{ file: 'fixtures/Screen.tsx', text: '活动开始前 24 小时确认场地', reason: '24h 承诺' }],
  }
  const result = validateProtected(
    [{ file: 'fixtures/Screen.tsx', text: '活动开始前确认场地' }],
    config,
    ROOT,
  )
  assert.equal(result.problems.length, 1)
})

test('shortening an unprotected sentence does not false-positive', () => {
  const config = {
    entries: [{ file: 'fixtures/Screen.tsx', text: '退款说明', reason: '退款条件' }],
  }
  // The protected sentence is intact; an unrelated sentence was shortened.
  const result = validateProtected(
    [
      { file: 'fixtures/Screen.tsx', text: '退款说明' },
      { file: 'fixtures/Screen.tsx', text: '退款' },
    ],
    config,
    ROOT,
  )
  assert.deepEqual(result.problems, [])
})

test('protected entries require a reviewable reason', () => {
  const config = { entries: [{ file: 'fixtures/Screen.tsx', text: '退款说明' }] }
  const result = validateProtected([{ file: 'fixtures/Screen.tsx', text: '退款说明' }], config, ROOT)
  assert.equal(result.problems.length, 1)
  assert.match(result.problems[0], /reason/)
})

test('source-mode protection fingerprints template strings outside the AST scan', () => {
  const config = {
    entries: [
      {
        file: 'scripts/check/fixtures/copy-length/host-duty.ts',
        text: '开始与推进由你点按',
        mode: 'source',
        reason: '主持推进义务句',
      },
    ],
  }
  const present = validateProtected([], config, ROOT)
  assert.deepEqual(present.problems, [])

  const missingConfig = {
    entries: [{ ...config.entries[0], text: '开始与推进由主持人点按 ' }],
  }
  const missing = validateProtected([], missingConfig, ROOT)
  assert.equal(missing.problems.length, 1)
})

test('new offenders exclude baseline and protected sentences', () => {
  const offenders = [
    { file: 'a.tsx', text: '这是一条新建的很长很长的文案', length: 29 },
    { file: 'b.tsx', text: '这是一条已在基线里的长文案', length: 28 },
    { file: 'c.tsx', text: '这是一条受保护的很长很长的文案', length: 30 },
  ]
  const result = findNewOffenders(
    offenders,
    [{ file: 'b.tsx', text: '这是一条已在基线里的长文案' }],
    [{ file: 'c.tsx', text: '这是一条受保护的很长很长的文案', reason: 'trust' }],
  )
  assert.deepEqual(result.map((entry) => entry.file), ['a.tsx'])
})

test('the hard ceiling stays at the charter hard-freeze value', () => {
  assert.equal(HARD_LIMIT, 28)
})
