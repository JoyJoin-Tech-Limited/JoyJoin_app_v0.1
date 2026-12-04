import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync('src/pages/pool-registration/index.tsx', 'utf8')

// Wave 3A (2026-12-04): Step 0's three disclosures share one row below the
// letter. This lock keeps hero → letter → details as the only reading order and
// keeps the old sibling mounts from creeping back.
describe('Step 0 details row wiring', () => {
  it('mounts the details row after the letter and only when a child exists', () => {
    const letter = source.indexOf('<XiaoyueLetterCard')
    const details = source.indexOf('<PoolRegistrationStepZeroDetails')
    expect(letter).toBeGreaterThan(-1)
    expect(details).toBeGreaterThan(letter)
    expect(source).toContain(
      'const hasStepZeroDetails = showInclusions || personaSnapshotEnabled || duoRegistrationEnabled',
    )
    expect(source).toContain('expanded={stepZeroDetailsExpanded}')
    expect(source).toContain('onToggle={() => setStepZeroDetailsExpanded((prev) => !prev)}')
  })

  it('keeps the three disclosures inside the one row, in value → vibe → duo order', () => {
    const details = source.indexOf('<PoolRegistrationStepZeroDetails')
    const close = source.indexOf('</PoolRegistrationStepZeroDetails>')
    expect(close).toBeGreaterThan(details)
    const inside = source.slice(details, close)

    const inclusions = inside.indexOf('<PoolRegistrationInclusions')
    const vibe = inside.indexOf('<PoolRegistrationVibePeek')
    const duo = inside.indexOf('<PoolRegistrationDuoCard')
    expect(inclusions).toBeGreaterThan(-1)
    expect(vibe).toBeGreaterThan(inclusions)
    expect(duo).toBeGreaterThan(vibe)
    // The inner inclusions strip must not draw a second toggle row.
    expect(inside.slice(inclusions, inclusions + 400)).toContain('embedded')
  })

  it('does not mount any of the three disclosures outside the row', () => {
    expect(source.match(/<PoolRegistrationInclusions/g)?.length).toBe(1)
    expect(source.match(/<PoolRegistrationVibePeek/g)?.length).toBe(1)
    expect(source.match(/<PoolRegistrationDuoCard/g)?.length).toBe(1)
  })

  it('only claims the inclusions were viewed after the row opens', () => {
    const effect = source.slice(
      source.indexOf("discoverAnalytics.track('registration_inclusions_viewed'") - 600,
      source.indexOf("discoverAnalytics.track('registration_inclusions_viewed'"),
    )
    expect(effect).toContain('stepZeroDetailsExpanded')
  })
})
