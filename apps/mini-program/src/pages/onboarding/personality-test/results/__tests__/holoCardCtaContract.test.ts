/**
 * Source-lock: A6 — the collectible card's labels are metadata, not actions.
 *
 * `全息卡面` used to be a full-width gold pill with a shadow and a pop
 * animation immediately above the real CTAs; the skill labels were white
 * pills too. Both read as tappable controls. The card now reserves button
 * treatment for `.joy-button`: the skill labels are plain eyebrows, and the
 * finish label is removed from the card body (the share poster keeps it as
 * a print mark).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(__dirname, '../FinalStage.tsx'), 'utf8')
const poster = readFileSync(resolve(__dirname, '../sharePoster.ts'), 'utf8')
const scss = readFileSync(resolve(__dirname, '../index.scss'), 'utf8')

function scssBlock(name: string): string {
  const start = scss.indexOf(`&__${name} {`)
  if (start < 0) return ''
  const end = scss.indexOf('\n  }', start)
  return end < 0 ? scss.slice(start) : scss.slice(start, end + 4)
}

describe('holo card labels are not CTAs', () => {
  it('renders the two skill labels as plain category eyebrows', () => {
    expect(source).toContain("personality-results__pokemon-skill-label'>主动技能")
    expect(source).toContain("personality-results__pokemon-skill-label'>自带效果")

    const label = scssBlock('pokemon-skill-label')
    expect(label).toContain('background: none')
    expect(label).toContain('border-radius: 0')
    expect(label).toContain('padding: 0')
    expect(label).not.toContain('999rpx')
    expect(label).not.toContain('rgba(255, 255, 255, 0.92)')
  })

  it('removes the finish label from the card body but keeps it on the poster', () => {
    expect(source).not.toContain('全息卡面')
    expect(source).not.toContain('pokemon-holo-stamp')
    expect(scss).not.toContain('pokemon-holo-stamp')
    expect(poster).toContain('全息卡面')
  })

  it('does not keep the old stamp pop keyframes', () => {
    expect(scss).not.toContain('personality-results-stamp-pop')
  })
})
