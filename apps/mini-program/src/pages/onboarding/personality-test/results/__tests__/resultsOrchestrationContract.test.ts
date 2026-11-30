import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The orchestration layer moved into sibling hooks (2026-08-18 split, mirrors
// the icebreaker-session SessionPhaseViews/useSocialActions pattern); the page
// keeps data derivation, feature-flag profile selection, and the stage
// dispatch JSX. These contracts keep that boundary from eroding in either
// direction.
const pageSource = readFileSync(resolve(__dirname, '../index.tsx'), 'utf8')
const revealSource = readFileSync(resolve(__dirname, '../hooks/useResultsRevealSequence.ts'), 'utf8')
const loginSource = readFileSync(resolve(__dirname, '../hooks/useResultsLoginHandoff.ts'), 'utf8')
const handoffSource = readFileSync(resolve(__dirname, '../LoginHandoffOverlay.tsx'), 'utf8')
const handoffCopySource = readFileSync(resolve(__dirname, '../handoffCopy.ts'), 'utf8')
const resultsScss = readFileSync(resolve(__dirname, '../index.scss'), 'utf8')

describe('personality results orchestration split', () => {
  it('keeps the page as a thin composition root wired to the sibling hooks', () => {
    expect(pageSource).toContain('useResultsRevealSequence({')
    expect(pageSource).toContain('useResultsXiaoyueAnalysis({')
    expect(pageSource).toContain('useResultsLoginHandoff({')
    expect(pageSource).not.toContain('runResultFlow = useCallback')
    expect(pageSource).not.toContain('fetchXiaoyueAnalysis = useCallback')
    expect(pageSource).not.toContain('handleContinue = useCallback')
  })

  it('keeps the slot → reveal → bridge → result state machine in the reveal hook', () => {
    expect(revealSource).toContain("analytics.interaction('slot_animation_start'")
    expect(revealSource).toContain("analytics.interaction('slot_near_miss'")
    expect(revealSource).toContain("analytics.errorOccurred('results_loading_stuck'")
    // Flow markers must not drift back into the page.
    expect(pageSource).not.toContain('slot_animation_start')
    expect(pageSource).not.toContain('slot_near_miss')
    expect(pageSource).not.toContain('slot_rare_variant')
  })

  it('keeps the login handoff dwell discipline in the login hook', () => {
    expect(loginSource).toContain('LOGIN_HANDOFF_MIN_VISIBLE_MS = 1200')
    expect(loginSource).toContain("analytics.errorOccurred('login_handoff_failed'")
    expect(pageSource).not.toContain('LOGIN_HANDOFF_MIN_VISIBLE_MS')
    expect(pageSource).not.toContain('authenticateMiniProgramUserWithTest')
  })

  it('threads referral attribution through the login handoff (2026-10-09)', () => {
    expect(loginSource).toContain('readPendingReferralCode')
    expect(loginSource).toContain('referralCode: pendingReferralCode || undefined')
    // The stored code must be cleared ONLY after a successful login response.
    const callIndex = loginSource.indexOf('await authenticateMiniProgramUserWithTest')
    const clearIndex = loginSource.indexOf('clearPendingReferralCode()')
    expect(callIndex).toBeGreaterThan(-1)
    expect(clearIndex).toBeGreaterThan(callIndex)
  })

  it('enters phase 2 before the nextStep round-trip it narrates (2026-11-30)', () => {
    // The stamp and「找到下一步」must describe the routing leg, not a timer
    // that starts after it already finished.
    const authIndex = loginSource.indexOf('await authenticateMiniProgramUserWithTest')
    // A retry can enter routing from the cached-destination branch before the
    // auth call, so the phase index must be searched after auth resolves.
    const phaseIndex = loginSource.indexOf("setLoginPhase('routing')", authIndex)
    const stateIndex = loginSource.indexOf('await getUserState()', authIndex)
    expect(authIndex).toBeGreaterThan(-1)
    expect(phaseIndex).toBeGreaterThan(authIndex)
    expect(stateIndex).toBeGreaterThan(phaseIndex)
  })

  it('keeps the results-stage login funnel events wired (2026-10-09)', () => {
    expect(loginSource).toContain("discoverAnalytics.track('login_cta_tap'")
    expect(loginSource).toContain("discoverAnalytics.track('login_handoff_duration'")
    // login_handoff_failed must carry the classified reason metadata.
    expect(loginSource).toContain("analytics.errorOccurred('login_handoff_failed', technicalMessage, { reason })")
  })

  it('wires the truthful auth fallback without synthetic result claims or referral rewards', () => {
    expect(pageSource).toContain('buildAuthUserResultState(auth.user)')
    expect(pageSource).not.toMatch(/score:\s*100|confidence:\s*1|archetypeConfidence:\s*1|isDecisive:\s*true/)
    expect(pageSource).not.toMatch(/getResultShareRewardHint|shareRewardHint/)
    expect(pageSource).toContain('buildPersonalityResultSharePath(shareReferralCode)')
    expect(pageSource).toContain('buildPersonalityResultTimelineQuery(shareReferralCode)')
  })

  it('composes card metadata without inventing serial, rank, skills, or mixed-auth identity', () => {
    expect(pageSource).toContain('buildResultCardComposition({')
    expect(pageSource).toContain('archetype: displayArchetype')
    expect(pageSource).toContain('sessionId: sessionSnapshot?.sessionId')
    expect(pageSource).toContain('authUserArchetype: authUserResult?.result.primaryArchetype ?? null')
    expect(pageSource).not.toContain("?? 'unknown'")
    expect(pageSource).not.toContain('return 1')
    expect(pageSource).toContain('skillSet={skillSet}')
    expect(pageSource).toContain('archetypeRank={archetypeRank}')
    expect(pageSource).toContain('serialNumber={serialNumber}')
  })

  it('keeps the login handoff takeover opaque (2026-11-30 regression lock)', () => {
    // The old takeover reused the page-level gradient, whose middle/end stops
    // are ~transparent, so the finished result card bled through the overlay.
    const handoffBlock = resultsScss.match(/\.personality-results__handoff \{[\s\S]*?\n\}/)?.[0] ?? ''
    expect(handoffBlock).toContain('$color-bg')
    expect(handoffBlock).not.toContain('page-gradient-bg')
    expect(handoffBlock).toContain('position: fixed')
    // Opaque from frame 0: the veil-in animation made the surface translucent
    // while the card rose, recreating the original bleed-through.
    expect(handoffBlock).not.toContain('veil-in')
    expect(handoffBlock).not.toContain('opacity: 0')
    expect(resultsScss).toContain(
      '.personality-results__handoff--exiting .personality-results__handoff-content',
    )
  })

  it('renders the archive-card handoff with two real phases and no fake whisper loop', () => {
    expect(handoffSource).toContain('气场档案')
    expect(handoffSource).toContain('已收好')
    expect(handoffSource).toContain('收好答案')
    expect(handoffSource).toContain('找到下一步')
    // The destination line is resolved from the server's nextStep, not a
    // single hard-coded promise (a retesting returning user can land on
    // Discover instead of profile completion).
    expect(handoffSource).not.toContain('下一步：补全资料')
    expect(handoffCopySource).toContain('下一步：补全资料')
    expect(handoffCopySource).toContain('下一步：去看看你的局')
    expect(handoffSource).not.toContain('getRandomWhisper')
    expect(handoffSource).not.toContain('handoff-dots')
    expect(pageSource).toContain('archetypeAsset={displayAsset}')
    expect(pageSource).toContain('accentBorder={visual.accentBorder}')
  })

  it('uses the deep ink for the stamp and the server nextStep for the footnote', () => {
    expect(pageSource).toContain('getDeepContrastArchetypeColor(displayArchetype)')
    expect(pageSource).toContain('stampInk={stampInk}')
    expect(pageSource).toContain('nextStepNote={handoffNextStepNote}')
    expect(pageSource).toContain('errorStage={loginErrorStage}')
    expect(pageSource).toContain('isSlow={isSlow}')
    expect(pageSource).toContain('stampDelayMs={stampDelayMs}')
    expect(handoffSource).toContain('animationDelay: `${stampDelayMs}ms`')
    expect(loginSource).toContain('LOGIN_HANDOFF_SLOW_HINT_MS = 4200')
    expect(loginSource).toContain('LOGIN_HANDOFF_PHASE_TWO_MIN_MS = 760')
  })

  it('keeps the handoff failure inside the card and drops the false matching toast', () => {
    // Same surface, same context: the overlay stays mounted on failure and
    // offers retry/dismiss; FinalStage only sees the inline error afterwards.
    expect(loginSource).not.toContain('showToast')
    expect(loginSource).toContain("setLoginErrorReason(reason)")
    expect(loginSource).toMatch(/outcome: 'failure',\s+reason,/)
    expect(loginSource).toContain('LOGIN_HANDOFF_PHASE_TWO_MIN_MS')
    expect(loginSource).toContain('handleRetryLogin')
    expect(loginSource).toContain('dismissHandoff')
    expect(handoffSource).toContain("role='alert'")
    // Human copy by reason/stage, never a raw API message or a dev hint.
    expect(loginSource).toContain('getHandoffFailureCopy(reason)')
    expect(loginSource).not.toContain('setLoginError(error.message)')
    expect(loginSource).toContain('setLoginErrorStage(errorStage)')
    expect(loginSource).toContain("typedError?.statusCode === 401 ? 'save'")
    // A failed navigation happens after the save was already recorded.
    expect(loginSource).toContain('const isNavigationFailure = successRecorded')
    expect(loginSource).toContain('if (!isNavigationFailure)')
    // The consent modal must not promise a destination the footnote might
    // contradict one second later.
    expect(loginSource).not.toContain('并看看为你准备的局')
  })

  it('keeps the stage dispatch JSX and hidden canvases on the page', () => {
    expect(pageSource).toContain("case 'slot':")
    expect(pageSource).toContain("case 'reveal':")
    expect(pageSource).toContain("case 'bridge':")
    expect(pageSource).toContain("case 'result':")
    expect(pageSource).toContain('PERSONALITY_SHARE_POSTER_CANVAS_ID')
    expect(pageSource).toContain('personality-results__skip-button')
  })

  it('stays under the harness gate warn threshold (1200 lines)', () => {
    expect(pageSource.split('\n').length).toBeLessThan(1200)
  })
})
