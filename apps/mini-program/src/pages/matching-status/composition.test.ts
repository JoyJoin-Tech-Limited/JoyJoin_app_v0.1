// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const pageSource = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8')
const sectionsSource = readFileSync(new URL('./MatchingStatusSections.tsx', import.meta.url), 'utf8')
const controllerSource = readFileSync(new URL('./useMatchingStatusController.ts', import.meta.url), 'utf8')
const revealCardSource = readFileSync(new URL('./UnifiedRevealCard.tsx', import.meta.url), 'utf8')
const matchCompassSource = readFileSync(new URL('./MatchCompassSections.tsx', import.meta.url), 'utf8')
const heroStylesSource = readFileSync(new URL('./styles/_hero.scss', import.meta.url), 'utf8')

describe('matching-status page composition', () => {
  it('delegates the largest waiting and reveal branches to local sections', () => {
    expect(pageSource).toContain("from './MatchingStatusSections'")
    expect(pageSource).toContain('<MatchingStatusPendingSection')
    expect(pageSource).toContain('<MatchingStatusDetailSections')
    expect(pageSource).toContain('<MatchingStatusLiveOverlay')
    expect(pageSource).not.toContain("className='matching-status__waiting-seat-core'")
    expect(pageSource).not.toContain("className='matching-status__overlay-member-carousel'")

    expect(sectionsSource).toContain("className='matching-status__waiting-seat-core'")
    // Q3 2026-12-03: the pre-reveal carousel was removed; squad-unboxing is the
    // only surface that deals member cards. The waiting preview still uses
    // TablemateCard, so the component import remains valid.
    expect(sectionsSource).not.toContain("className='matching-status__overlay-member-carousel'")
    expect(sectionsSource).toContain("去揭晓小队")
    expect(sectionsSource).toContain('<TablemateCard')
  })

  it('moves page-local helper ownership into the shared view-model module', () => {
    expect(pageSource).toContain("from '@shared/features/matching-status'")
    expect(pageSource).not.toContain('function getWaitingStateCopy')
    expect(pageSource).not.toContain('function getChemistryTokens')
    expect(pageSource).not.toContain('function getCountdownState')
  })

  it('delegates orchestration to useMatchingStatusController', () => {
    expect(pageSource).toContain("from './useMatchingStatusController'")
    expect(pageSource).toContain('useMatchingStatusController(')
    expect(pageSource).not.toContain('useWebSocket(')
    expect(pageSource).not.toContain("queryKey: ['mini-program', 'pool-registration'")
  })

  it('routes unrevealed match CTA into the squad unboxing flow', () => {
    expect(pageSource).toContain('onStartSquadUnboxing={handleStartSquadUnboxing}')
    expect(sectionsSource).toContain('onStartSquadUnboxing()')
    expect(controllerSource).toContain('const handleStartSquadUnboxing = useCallback')
    expect(controllerSource).toContain('navigateToMatchedDestination(resolvedGroupId)')
    expect(controllerSource).toContain('if (!hasRevealed && resolvedGroupId)')
  })

  it('routes main matched CTA to the event detail page', () => {
    const openJourneyStart = controllerSource.indexOf('const handleOpenMatchedJourney = useCallback')
    const openJourneyEnd = controllerSource.indexOf('const handleStartSquadUnboxing = useCallback')
    const openJourneySource = controllerSource.slice(openJourneyStart, openJourneyEnd)

    expect(openJourneyStart).toBeGreaterThanOrEqual(0)
    expect(openJourneyEnd).toBeGreaterThan(openJourneyStart)
    expect(openJourneySource).toContain('MINI_PROGRAM_ROUTES.eventDetail')
    expect(openJourneySource).not.toContain('navigateToMatchedDestination')
  })

  it('keeps top-level screen-state ownership in the controller', () => {
    expect(pageSource).toContain('screenState')
    expect(pageSource).not.toContain('authLoading || isLoading')
    expect(pageSource).not.toContain('fetchError || !registration')
    expect(pageSource).not.toContain('if (!currentRegistration)')
    expect(controllerSource).toContain('getMatchingStatusScreenState(')
    expect(controllerSource).toContain('resolveMatchingStatusAuthBootstrap(')
    expect(controllerSource).not.toContain('MATCH_PROGRESS_UPDATE')
  })

  it('puts the waiting table before preference tuning and trims the waiting hero', () => {
    const pendingIndex = pageSource.indexOf('<MatchingStatusPendingSection')
    const compassIndex = pageSource.indexOf('<MatchCompassShell')
    expect(pendingIndex).toBeGreaterThanOrEqual(0)
    expect(compassIndex).toBeGreaterThan(pendingIndex)

    // Pending already explains the wait inside the waiting card; the header
    // dots and countdown hint repeated it above the fold.
    expect(pageSource).not.toContain("className='matching-status__dots'")
    expect(heroStylesSource).toMatch(/&--waiting \{[\s\S]*?height:\s*240rpx/)
  })

  it('renders deterministic shared highlights above the LLM prose, hidden when empty', () => {
    // Guarded by a non-empty check so legacy payloads (no sharedHighlights) render nothing
    expect(revealCardSource).toContain('spotlight.sharedHighlights.length > 0')
    expect(revealCardSource).toContain("className='unified-reveal__highlights'")
    expect(revealCardSource).toContain("className='unified-reveal__highlight-text'")
    // Highlights block must sit between the headline and the prose body
    const headlineIndex = revealCardSource.indexOf("className='unified-reveal__headline'")
    const highlightsIndex = revealCardSource.indexOf("className='unified-reveal__highlights'")
    const bodyIndex = revealCardSource.indexOf("className='unified-reveal__body'")
    expect(headlineIndex).toBeGreaterThanOrEqual(0)
    expect(highlightsIndex).toBeGreaterThan(headlineIndex)
    expect(bodyIndex).toBeGreaterThan(highlightsIndex)
  })

  it('keeps the compass subtitle on the outcome instead of a 对味 benefit clause', () => {
    expect(matchCompassSource).toContain('调整偏好，排桌会更合拍。')
    expect(matchCompassSource).not.toContain('更对味的人')
  })

  it('renders one waiting state line (Wave 1, 2026-12-03)', () => {
    const viewModelsSource = readFileSync(
      new URL('../../../../../packages/shared/src/features/matching-status/viewModels.ts', import.meta.url),
      'utf8',
    )
    expect(sectionsSource).not.toContain('waiting-badge')
    expect(sectionsSource).not.toContain('waitingCopy.badge')
    expect(sectionsSource.match(/matching-status__waiting-title/g)?.length).toBe(1)
    // The field is deleted, not just unused — a caller cannot re-add the badge.
    expect(viewModelsSource).not.toContain('badge:')
  })
})
