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
// The island's own sheet is @use'd into the page WXSS; these locks guard the
// rules that live in the component file.
const INSIGHT_STYLES = readFileSync(
  resolve(process.cwd(), 'src/components/onboarding/InsightRevealCard.scss'),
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

// 2026-12-08: the profession prior sentence moved to the profession confirm
// card (`ProfessionChatOverlay` P2). The entry card keeps exactly one claim
// The card states the 相处方式 line (measured) and, when the prior engine can
// say something, the profession comparison. Both live here because this is the
// only surface that holds the reader's scores — the profession card upstream
// speaks about the trade, never about this person.
describe('profile-review · persona line + 相处方式 (P2/P4)', () => {
  it('computes the prior from the shared engine, keyed on the persisted profile', () => {
    expect(PAGE_SOURCE).toContain('resolvePersonaPrior({')
    expect(PAGE_SOURCE).toContain('buildPersonaLine(verdict)')
    expect(PAGE_SOURCE).toContain('acoexpToPersonaScores(entryCardTraits)')
  })

  it('keeps C7: the two claims never coexist', () => {
    expect(PAGE_SOURCE).toContain(
      'personaClaim.line ? null : buildEntryCardPersonalityLine(entryCardTraits)',
    )
  })

  it('renders nothing at all when the verdict is silent', () => {
    expect(PAGE_SOURCE).toContain('{personaLine ? (')
    expect(PAGE_STYLES).toContain('&__persona-line')
  })

  it('keys the veto on trait+band so a reworded sentence cannot return', () => {
    expect(PAGE_SOURCE).toContain('buildPersonaKey(verdict)')
    expect(PAGE_SOURCE).toContain('vetoedPersonaKeys.has(personaClaim.key)')
    expect(PAGE_SOURCE).toContain("path: '/api/profile/persona-vetoes'")
  })

  it('offers the correction affordance with a real tap target', () => {
    expect(PAGE_SOURCE).toContain('这不是我')
    expect(PAGE_SOURCE).toContain('profile-review__persona-row')
    expect(PAGE_STYLES).toMatch(/&__persona-veto\s*\{[^}]*min-height:\s*88rpx/s)
  })

  it('reads the shared assessment cache entry, not a private key', () => {
    expect(PAGE_SOURCE).toContain('ENTRY_CARD_ASSESSMENT_QUERY_KEY')
    expect(PAGE_SOURCE).toContain('toEntryCardTraitScores(assessmentResult)')
  })
})

describe('profession card · group traits ownership (群体特质)', () => {
  const OVERLAY_SOURCE = readFileSync(
    resolve(process.cwd(), 'src/components/ProfessionChatOverlay.tsx'),
    'utf8',
  )
  const OVERLAY_STYLES = readFileSync(
    resolve(process.cwd(), 'src/components/ProfessionChatOverlay.scss'),
    'utf8',
  )

  it('derives the row from the shared work-structure + label tables', () => {
    expect(OVERLAY_SOURCE).toContain('lookupWorkStructure(')
    expect(OVERLAY_SOURCE).toContain('deriveGroupTraitPills(')
    // same source as `toPersistedClassificationFields`, so row == storage
    expect(OVERLAY_SOURCE).toContain('ladderState?.standardizedOccupationId')
  })

  it('never states a comparison — that premise only holds where scores live', () => {
    expect(OVERLAY_SOURCE).not.toContain('resolvePersonaPrior(')
    expect(OVERLAY_SOURCE).not.toContain('personaClaim')
    expect(OVERLAY_SOURCE).not.toContain('这不是我')
  })

  it('stays silent on a fallback classification', () => {
    expect(OVERLAY_SOURCE).toContain('if (isFallbackSource) return []')
  })

  it('renders nothing when no work structure was resolved', () => {
    expect(OVERLAY_SOURCE).toContain('groupTraitPills.length > 0 && (')
    expect(OVERLAY_STYLES).toContain('&__group-trait-pill')
  })
})

describe('profile-review · entry card density grammar (2026-12-01)', () => {
  it('gives every self-declared fact one shared label track', () => {
    // 行业 / 相处方式 / 想找 share a 96rpx key column, so three short values
    // stop being three rows that each waste their right half.
    expect(PAGE_SOURCE).toContain('profile-review__fact-row')
    expect(PAGE_SOURCE).toContain('profile-review__fact-label')
    expect(PAGE_SOURCE).toContain("profile-review__fact-label'>想找")
    expect(PAGE_STYLES).toMatch(/&__fact-label\s*\{[^}]*flex:\s*0 0 96rpx/s)
  })

  it('keeps 想找 inside 小档案 instead of paying for its own chapter', () => {
    expect(PAGE_SOURCE).not.toContain("aria-label='想找'")
    expect(PAGE_SOURCE).not.toContain('profile-review__intent-line')
  })

  it('keeps the chapter eyebrow quieter than the value beneath it', () => {
    expect(PAGE_STYLES).toMatch(/&__chapter-title\s*\{[^}]*font-size:\s*\$font-size-xs/s)
    expect(PAGE_STYLES).toMatch(
      /&__chapter-title\s*\{[^}]*color:\s*\$color-text-secondary-on-light/s,
    )
  })

  it('passes the contrast-clamped accent to the reveal row', () => {
    expect(PAGE_SOURCE).toContain('accentColor={archiveAccentText}')
  })
})

describe('profile-review · entry card density floor', () => {
  it('keeps the chapter seam at 24rpx and the head at 8rpx', () => {
    expect(PAGE_STYLES).toMatch(/&__chapter\s*\{[^}]*padding:\s*\$spacing-md \$spacing-md 0/s)
    expect(PAGE_STYLES).toMatch(/&__chapter-head\s*\{[^}]*margin-bottom:\s*\$spacing-xs/s)
  })

  it('keeps the heat grid on two 40rpx columns, skeleton included', () => {
    expect(PAGE_STYLES).toMatch(/&__heat-row\s*\{[^}]*flex:\s*0 0 50%/s)
    expect(PAGE_STYLES).toMatch(/&__heat-row\s*\{[^}]*min-height:\s*\$spacing-lg/s)
    expect(PAGE_STYLES).toMatch(/&__heat-skeleton-row\s*\{[^}]*flex:\s*0 0 50%/s)
  })

  it('lets an odd last heat row take the whole track instead of leaving a hole', () => {
    // 3 items = 2 + 1 full-width row, so the tier word lands on the card's right
    // rail and no ~300rpx gap opens above the island.
    expect(PAGE_STYLES).toMatch(
      /&:last-child:nth-child\(odd\)\s*\{[^}]*flex-basis:\s*100%/s,
    )
  })

  it('never lets the hairline wrap or shrink below 48rpx', () => {
    expect(PAGE_STYLES).toMatch(/&__section-label\s*\{[^}]*flex-wrap:\s*nowrap/s)
    expect(PAGE_STYLES).toMatch(/&__section-label-rule\s*\{[^}]*min-width:\s*48rpx/s)
  })

  it('carries no 26rpx declaration and no orphaned intent/personality rows', () => {
    // The entry-card ladder is 48/32/28/24/22/20 (PM spec §4).
    expect(PAGE_STYLES).not.toMatch(/font-size:\s*26rpx/)
    expect(PAGE_STYLES).not.toContain('&__intent-line')
    expect(PAGE_STYLES).not.toContain('&__personality-line')
  })

  it('keeps exactly one hairline: the facts → inference rule', () => {
    expect(PAGE_STYLES).toContain('&__section-label-rule')
    // The AIGC footer border was the wrong seam; a rule there would make two.
    expect(INSIGHT_STYLES).not.toContain('border-top')
  })

  it('keeps the reveal line on the AA-safe dark step', () => {
    expect(INSIGHT_STYLES).toMatch(
      /&__row--reveal &__row-text\s*\{[^}]*color:\s*\$color-primary-dark/s,
    )
  })
})
