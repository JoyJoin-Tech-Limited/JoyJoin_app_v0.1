import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// B 信息减法 (2026-12-02): on the intent step the stepper title already asks
// the question, and the coach bubble frames it. The field label repeated the
// question a third time, and the life-stage hint repeated the bubble's "排桌
// 会看这两项". Both are gone; actionable hints stay.

const here = dirname(fileURLToPath(import.meta.url))
const tsx = readFileSync(resolve(here, '..', 'index.tsx'), 'utf-8')

describe('essential-data layer contract (2026-12-02)', () => {
  it('does not ask the intent question three times', () => {
    expect(tsx).toContain("title: '这次聚会，你最想……'")
    expect(tsx).toContain('{intentGrid}')
    expect(tsx).not.toContain('这次更想收获什么')
  })

  it('keeps actionable hints and drops the life-stage explanation', () => {
    expect(tsx).toContain('可以多选；都感兴趣就选随缘。')
    expect(tsx).not.toContain('相同人生阶段的人更容易聊到一起')
  })
})
