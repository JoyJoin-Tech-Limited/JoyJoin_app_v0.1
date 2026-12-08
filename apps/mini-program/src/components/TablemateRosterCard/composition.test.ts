// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const tsx = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8')
const scss = readFileSync(new URL('./index.scss', import.meta.url), 'utf8')

describe('TablemateRosterCard terminal composition', () => {
  it('renders identity on the face and relationship in the inline panel', () => {
    expect(tsx).toContain('member.displayName || \'匿名\'')
    expect(tsx).toContain('你们的合拍点')
    expect(tsx).toContain('TA 的兴趣')
    expect(tsx).toContain('展开查看')
    expect(tsx).toContain('收起')
    expect(tsx).not.toContain('现场见')
    expect(tsx).not.toContain('tablemate-roster-card__collapse')
  })

  it('never shortens connection points inside the expanded panel', () => {
    expect(tsx).toContain('stripConnectionPointParens')
    expect(tsx).not.toContain('shortenConnectionPointForPill')
  })

  it('gates age and industry on the member privacy flags', () => {
    expect(tsx).toContain('const ageVisible = member.ageVisible !== false')
    expect(tsx).toContain("member.industryVisible === false")
    expect(tsx).toContain('const genderPart = !ageVisible')
  })

  it('exposes the expand/collapse state to assistive technology', () => {
    expect(tsx).toContain("role='listitem'")
    expect(tsx).toContain("role={canExpand ? 'button' : undefined}")
    expect(tsx).toContain('aria-expanded={canExpand ? expanded : undefined}')
    expect(tsx).toContain('aria-hidden={!expanded}')
  })

  it('never offers a relationship panel on the viewer\'s own card', () => {
    expect(tsx).toContain('const canExpand = !isCurrentUser')
    expect(tsx).toContain('{canExpand ? (')
  })

  it('renders the chemistry tier through the branded icon, not raw emoji', () => {
    expect(tsx).toContain('CHEMISTRY_TIER_EMOJI[chemistryTier].emoji')
    expect(tsx).toContain('<JoyJoinIcon')
    expect(tsx).not.toContain('`${CHEMISTRY_TIER_EMOJI[chemistryTier]} `')
  })

  it('uses the deep contrast archetype ink for 24rpx names on white', () => {
    expect(tsx).toContain('getDeepContrastArchetypeColor(archetypeId)')
    expect(tsx).not.toContain('getContrastSafeArchetypeColor(archetypeId)')
  })

  it('animates height/opacity but respects reduced motion', () => {
    expect(scss).toContain('&__panel--open {')
    expect(scss).toContain('max-height: 3000rpx;')
    expect(scss).toContain('&--reduce-motion &__panel,')
  })
})
