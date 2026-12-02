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
