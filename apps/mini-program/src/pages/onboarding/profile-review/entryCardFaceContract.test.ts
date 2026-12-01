import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Source lock for the entry card face (profession-persona P1, spec §8/§9).
 *
 * The page has no render harness (it boots auth, five queries and a canvas), so
 * the render behaviour lives in `EntryCardThesisLine.test.tsx` +
 * `entryCardFace.test.ts`, and this file locks the wiring and the deletions.
 * A future "nice card" refactor cannot quietly bring back a block whose only
 * justification was that it looked like data.
 */
const PAGE_SOURCE = readFileSync(
  resolve(process.cwd(), 'src/pages/onboarding/profile-review/index.tsx'),
  'utf8',
)
const PAGE_STYLES = readFileSync(
  resolve(process.cwd(), 'src/pages/onboarding/profile-review/index.scss'),
  'utf8',
)

describe('profile-review · entry card face wiring', () => {
  it('builds the claim line through the shared builder, never inline', () => {
    expect(PAGE_SOURCE).toContain('buildEntryCardFace({')
    expect(PAGE_SOURCE).toContain('<EntryCardThesisLine')
    // S5: the page must not hand-roll its own fact list.
    expect(PAGE_SOURCE).not.toContain('ENTRY_CARD_FACT_SEPARATOR')
  })

  it('keeps the promoted interest out of the heat list', () => {
    expect(PAGE_SOURCE).toContain('entryCardFace.heatRows.map(')
    expect(PAGE_SOURCE).not.toContain('entryCardInterestFacts.items.map(')
  })

  it('hides the heat chapter when every interest became a fact', () => {
    expect(PAGE_SOURCE).toContain('entryCardFace.interestsFullyPromoted')
    expect(PAGE_SOURCE).toContain('{showHeatChapter ? (')
  })

  it('uses the identity run for lifeStage instead of the industry row', () => {
    expect(PAGE_SOURCE).toContain('entryCardFace.identityLine')
    expect(PAGE_SOURCE).not.toContain('profile-review__profile-meta')
  })
})

describe('profile-review · deleted claim blocks stay deleted', () => {
  it('renders no rarity, no 共 N 个 and no archetype seal', () => {
    expect(PAGE_SOURCE).not.toContain('稀有度')
    expect(PAGE_SOURCE).not.toContain('rarityPercentage')
    expect(PAGE_SOURCE).not.toContain('共 {entryCardInterestFacts.total}')
    expect(PAGE_SOURCE).not.toContain('profile-review__chapter-meta')
    expect(PAGE_SOURCE).not.toContain('identity-strip')
    expect(PAGE_SOURCE).not.toContain('archetype-seal')
  })

  it('renders no interest bar graphics — the text tier label carries the row', () => {
    expect(PAGE_SOURCE).not.toContain('profile-review__heat-track')
    expect(PAGE_SOURCE).not.toContain('profile-review__heat-fill')
    expect(PAGE_SOURCE).toContain('INTEREST_LEVEL_LABELS[item.level]')
  })

  it('renders no chemistry banner, 特质 chips or social-proof claim', () => {
    expect(PAGE_SOURCE).not.toContain('吃香')
    expect(PAGE_SOURCE).not.toContain('你的特质')
    expect(PAGE_SOURCE).not.toContain('小伙伴')
  })

  it('leaves no orphaned styles behind for the deleted blocks', () => {
    for (const klass of [
      '&__rarity',
      '&__archetype-seal',
      '&__identity-strip',
      '&__chapter-meta',
      '&__profile-meta',
      '&__heat-track',
      '&__heat-fill',
      '&__heat-skeleton-track',
    ]) {
      expect(PAGE_STYLES).not.toContain(klass)
    }
    expect(PAGE_STYLES).not.toContain('profile-review-heat-grow')
  })
})

describe('profile-review · P0 occupation chain is not regressed', () => {
  it('keeps canonical → 原话 → 待补充 and never borrows the industry', () => {
    expect(PAGE_SOURCE).toContain('resolveOccupationDisplayLabel({')
    expect(PAGE_SOURCE).toContain('standardizedOccupationId: canonicalOccupationId')
    expect(PAGE_SOURCE).toContain(': \'职业待补充\'')
    // the retired helper accepted a raw occupationId and silently returned ''
    expect(PAGE_SOURCE).not.toContain('getOccupationDisplayLabel')
    expect(PAGE_SOURCE).not.toMatch(/archiveRolePrimary\s*=\s*[^\n]*occupationLabel\s*\|\|/)
  })

  it('keeps the industry out of the thesis line and in 小档案', () => {
    // D3: occupation lives in the thesis line, so 小档案 shows the industry.
    expect(PAGE_SOURCE).toContain('occupationLabel\n      ? profileIndustryLabel')
    expect(PAGE_SOURCE).toContain('const archiveRoleSecondary =')
  })
})

describe('profile-review · subpackage style wiring', () => {
  it('co-compiles the thesis line into the page WXSS', () => {
    expect(PAGE_STYLES).toContain(
      "@use '../../../components/onboarding/EntryCardThesisLine.scss' as *;",
    )
  })
})

describe('profile-review · persona line (P2) wiring', () => {
  it('computes the prior from shared tables, not inline heuristics', () => {
    expect(PAGE_SOURCE).toContain('resolvePersonaPrior({')
    expect(PAGE_SOURCE).toContain('buildPersonaLine(verdict)')
    expect(PAGE_SOURCE).toContain('acoexpToPersonaScores(entryCardTraits)')
    // the category must be the taxonomy id, never the display label
    expect(PAGE_SOURCE).toContain('industryCategory: (user?.industryCategory')
  })

  it('lets the persona line replace 相处方式 instead of stacking both (C7)', () => {
    expect(PAGE_SOURCE).toContain(
      'personaClaim.line ? null : buildEntryCardPersonalityLine(entryCardTraits)',
    )
  })

  it('renders nothing at all when the verdict is silent', () => {
    expect(PAGE_SOURCE).toContain('{personaLine ? (')
    expect(PAGE_SOURCE).toContain('profile-review__persona-line')
    // no empty placeholder slot may survive a silent verdict
    expect(PAGE_SOURCE).not.toContain('persona-line--empty')
    expect(PAGE_STYLES).toContain('&__persona-line')
  })
})

describe('profile-review · persona veto (P4) wiring', () => {
  it('reads the persisted veto list instead of trusting local state alone', () => {
    expect(PAGE_SOURCE).toContain("path: '/api/profile/persona-vetoes'")
    expect(PAGE_SOURCE).toContain('personaVetoQuery')
  })

  it('keys the veto on trait+band so a reworded sentence cannot return', () => {
    expect(PAGE_SOURCE).toContain('buildPersonaKey(verdict)')
    expect(PAGE_SOURCE).toContain('vetoedPersonaKeys.has(personaClaim.key)')
  })

  it('persists the veto and reports both funnel steps', () => {
    expect(PAGE_SOURCE).toContain("path: '/api/profile/persona-vetoes'")
    expect(PAGE_SOURCE).toContain("method: 'POST'")
    expect(PAGE_SOURCE).toContain("profileAnalytics.track('persona_line_view'")
    expect(PAGE_SOURCE).toContain("profileAnalytics.track('persona_line_veto'")
  })

  it('offers the correction affordance with a real tap target', () => {
    expect(PAGE_SOURCE).toContain('这不是我')
    expect(PAGE_STYLES).toContain('&__persona-veto')
    expect(PAGE_STYLES).toMatch(/&__persona-veto\s*\{[^}]*min-height:\s*48rpx/s)
  })

  it('does not resurrect 相处方式 right after the user rejects a claim', () => {
    // C7 is keyed on the would-be claim, not the visible line.
    expect(PAGE_SOURCE).not.toContain(
      '(personaLine ? null : buildEntryCardPersonalityLine',
    )
  })
})
