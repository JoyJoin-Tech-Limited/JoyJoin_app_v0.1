import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getAttributeIconPath, normalizeAttributeName } from '../../../../../lib/utils/attributeIcons'

const ICON_DIR = resolve(__dirname, '../../../../../pages/onboarding/assets/icons/attribute')
const finalStageSource = readFileSync(resolve(__dirname, '../FinalStage.tsx'), 'utf8')
const resultsScss = readFileSync(resolve(__dirname, '../index.scss'), 'utf8')
const projectConfig = readFileSync(resolve(__dirname, '../../../../../../project.config.json'), 'utf8')

const ATTRIBUTES: Array<[string, string]> = [
  ['🕸️ 连接', 'connection'],
  ['🔥 热情', 'passion'],
  ['🧭 探索', 'exploration'],
  ['🫂 共情', 'empathy'],
  ['🔍 洞察', 'insight'],
  ['🌗 调和', 'harmony'],
  ['✨ 鼓舞', 'inspiration'],
  ['🌅 暖意', 'warmth'],
  ['⚓ 安定', 'stability'],
  ['📖 真知', 'truth'],
  ['💡 灵感', 'creativity'],
  ['🌙 陪伴', 'companionship'],
]

describe('attribute icon wiring', () => {
  it('strips the emoji prefix from an attribute label', () => {
    expect(normalizeAttributeName('🕸️ 连接')).toBe('连接')
    expect(normalizeAttributeName('连接')).toBe('连接')
    expect(normalizeAttributeName(undefined)).toBe('')
    expect(normalizeAttributeName(null)).toBe('')
  })

  it('maps all twelve attributes to bundled onboarding-subpackage icons', () => {
    for (const [attribute, slug] of ATTRIBUTES) {
      const path = getAttributeIconPath(attribute)
      expect(path, attribute).toBe(`/pages/onboarding/assets/icons/attribute/${slug}.webp`)
      expect(existsSync(resolve(ICON_DIR, `${slug}.webp`)), slug).toBe(true)
    }
  })

  it('returns undefined for unknown or missing attributes so the card omits the row', () => {
    expect(getAttributeIconPath('未知')).toBeUndefined()
    expect(getAttributeIconPath('')).toBeUndefined()
    expect(getAttributeIconPath(undefined)).toBeUndefined()
  })

  it('keeps the icons inside the upload allow-list', () => {
    expect(projectConfig).toContain('pages/onboarding/assets/icons/.*\\\\.webp$')
  })

  it('renders the class row on the in-app collectible card', () => {
    expect(finalStageSource).toContain("from '../../../../lib/utils/attributeIcons'")
    expect(finalStageSource).toContain('personality-results__pokemon-class')
    expect(finalStageSource).toContain('personality-results__pokemon-class-icon')
    expect(finalStageSource).toContain('personality-results__pokemon-class-text')
    // The row is metadata: it must sit under the tagline, not between name and tagline.
    expect(finalStageSource.indexOf('pokemon-tagline')).toBeLessThan(
      finalStageSource.indexOf('pokemon-class'),
    )
    for (const selector of ['&__pokemon-class {', '&__pokemon-class-icon {', '&__pokemon-class-text {']) {
      expect(resultsScss, selector).toContain(selector)
    }
  })

  it('prints the attribute alone and demotes the catalogue number', () => {
    // The archetype nickname already carries a role noun; pairing 属性 · 职业名
    // duplicated it and read as padding (UIUX review 2026-12-01).
    expect(finalStageSource).not.toContain('cardTitle')
    expect(finalStageSource).toContain('const attributeName = normalizeAttributeName(')
    // Identity must not ride the skill-copy gate: an incomplete shortEffect
    // hides the skill tiles, but the attribute still names the card.
    expect(finalStageSource).toContain('normalizeAttributeName(skillSet?.attribute)')
    expect(finalStageSource).toContain('getAttributeIconPath(skillSet?.attribute)')

    const classText = resultsScss.slice(resultsScss.indexOf('&__pokemon-class-text {'))
    expect(classText).toContain('color: $color-text-primary;')
    expect(classText).toContain('font-weight: $font-weight-bold;')

    const rankChip = resultsScss.slice(resultsScss.indexOf('&__pokemon-rank-chip {'))
    expect(rankChip.slice(0, 400)).toContain('color: $color-text-secondary;')
    expect(rankChip.slice(0, 400)).toContain('flex: 0 0 auto;')
  })
})
