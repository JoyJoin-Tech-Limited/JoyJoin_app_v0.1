import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// B 信息减法 (2026-12-02): the page kept a title, a coach bubble and a CTA,
// but also restated the CTA in a subtitle. One screen, one task — the title
// names the state, the bubble explains what to look at, the CTA is the only
// instruction. The subtitle is gone; this lock keeps it from coming back.

const here = dirname(fileURLToPath(import.meta.url))
const tsx = readFileSync(resolve(here, '..', 'index.tsx'), 'utf-8')
const scss = readFileSync(resolve(here, '..', 'index.scss'), 'utf-8')

describe('profile-review layer contract (2026-12-02)', () => {
  it('keeps the identity title, coach bubble and single CTA', () => {
    expect(tsx).toContain('profile-review__title')
    expect(tsx).toContain('你的 <Text')
    expect(tsx).toContain('<XiaoyueChatBubble')
    expect(tsx).toContain('确认，去挑一场合拍的局')
  })

  it('does not restate the CTA in a subtitle', () => {
    expect(tsx).not.toContain('profile-review__subtitle')
    expect(tsx).not.toContain('确认后，去看看有哪些局正在报名。')
    expect(scss).not.toContain('&__subtitle')
  })
})

// UIUX signoff P3-A/P3-C (2026-12-02): the 720ms success dwell counted the
// same two facts six times and left a ghosted 修改资料 / 完整小档案 action under
// the scrim. Keep one state line, one motion line, and no tappable controls
// during the redirect.
describe('profile-review completion contract (2026-12-02 UIUX signoff)', () => {
  it('states 入场卡已生效 once and 前往下一步 once', () => {
    expect(tsx.match(/入场卡已生效/g)?.length).toBe(1)
    expect(tsx.match(/前往下一步/g)?.length).toBe(1)
  })

  it('does not render the retired completion title', () => {
    expect(tsx).not.toContain('profile-review__completion-title')
    expect(scss).not.toContain('&__completion-title')
  })

  it('hides edit and archive controls while celebrating', () => {
    expect(tsx.match(/if \(isCelebrating\) return/g)?.length).toBeGreaterThanOrEqual(2)
    expect(tsx).toMatch(/!isCelebrating \? \([\s\S]{0,400}?profile-review__chapter-action/)
    expect(tsx).toMatch(/!isCelebrating \? \([\s\S]{0,400}?profile-review__archive-entry/)
  })
})
