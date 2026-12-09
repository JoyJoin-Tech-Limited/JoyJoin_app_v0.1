import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 入场卡 review mode (2026-12-08). `profile-review` is an ONBOARDING_STEP, so a
// completed user who opens their own card must be protected from three separate
// machines that all assume "a visit to this page means onboarding continues":
//
//   B1  useAuthGuard ejects the page (nextStep === 'discover' → 发现 tab)
//   B2  the onboarding funnel records a step_enter with no step_completed,
//       which onboardingTerminalRepo reads as churn / 卡壳
//   B3  the existing 修改资料 destination (essential-data) is itself an
//       onboarding page, so it ejects too
//
// The mode switch is `?mode=review` and it is only a *request*: the page
// disposes with the server's nextStep, so no client flag can fake completion.

const here = dirname(fileURLToPath(import.meta.url))
const tsx = readFileSync(resolve(here, '..', 'index.tsx'), 'utf-8')
const scss = readFileSync(resolve(here, '..', 'index.scss'), 'utf-8')
const config = readFileSync(resolve(here, '..', 'index.config.ts'), 'utf-8')

describe('profile-review review mode (2026-12-08)', () => {
  it('lets the server disposition the request, not the param', () => {
    expect(tsx).toContain("router?.params?.mode === 'review'")
    expect(tsx).toContain("(!authNextStep || authNextStep === 'discover')")
  })

  it('suspends the onboarding redirect so the card is not ejected (B1)', () => {
    expect(tsx).toMatch(/suspendOnboardingRedirect:[\s\S]{0,140}isReviewMode/)
  })

  it('emits zero onboarding-funnel rows from a review visit (B2)', () => {
    // `enabled` only gates the auto step_start, so every emitting call site
    // has to be gated explicitly.
    expect(tsx).toContain('enabled: !isLoading && !isReviewMode')
    expect(tsx).toMatch(/if \(isLoading \|\| isReviewMode\) return\n\s*analytics\.stepEnter/)
    expect(tsx).toMatch(/if \(isLoading \|\| isReviewMode\) return\n\s*analytics\.stepAbandoned/)
    expect(tsx).toMatch(/const trackInteraction = useCallback\([\s\S]{0,220}if \(isReviewMode\) return/)
  })

  it('routes the review-mode edit to the profile editor, not essential-data (B3)', () => {
    expect(tsx).toContain('MINI_PROGRAM_ROUTES.editProfile')
    expect(tsx).toMatch(/if \(!isRevealReady \|\| isReviewMode\) return/)
    expect(tsx).toMatch(/enabled: isRevealReady && Boolean\(user\) && !isReviewMode/)
  })

  it('settles instead of replaying the ceremony', () => {
    expect(tsx).toContain('useState(isReviewMode)')
    expect(tsx).toMatch(/const resetRevealOnShow = useCallback\([\s\S]{0,160}if \(isReviewMode\) return/)
    expect(tsx).toContain("{isReviewMode ? '入场卡' : '入场卡已就绪'}")
    expect(tsx).toMatch(/\{!isReviewMode \? \(\n\s*<BoxJourneySpine/)
    // UIUX sign-off B1 (2026-12-08): the reading is part of the printed card,
    // so it paints complete on the first frame and its first-reading feedback
    // ask is suppressed (the page gates the write, so an ask would lie).
    expect(tsx).toContain('settled={isReviewMode}')
    expect(tsx).toContain('allowFeedback={!isReviewMode}')
  })

  it('replaces the completion bar with one solid verb and one quiet verb', () => {
    expect(tsx).toContain("variant='primary'")
    expect(tsx).toContain('profile-review__cta-quiet')
    // One verb per destination: the bar opens the profile editor, so it uses
    // the editor's own name. The onboarding chapter action keeps 修改资料 for
    // essential-data — a different destination.
    expect(tsx).toMatch(/profile-review__cta-primary[\s\S]{0,160}编辑资料/)
    expect(tsx).toContain('重新测一次')
    // AC-11: nothing to redo without an archetype, so the verb is absent
    // rather than inert.
    expect(tsx).toMatch(/\{archetype \? \([\s\S]{0,300}重新测一次/)
    // Retest never bypasses the shared destructive gate.
    expect(tsx).toMatch(/confirmPersonalityRetest\(\{\s*source: 'card'/)
  })

  it('splits the bar with an explicit basis, not a content-sized flex item', () => {
    // 2026-12-08 render catch: Taro's `taro-button-core` is block-width, so
    // `flex: 1 1 auto` fed the whole row to the quiet verb and collapsed the
    // primary to 0px. The H5 capture showed only 重新测一次; DOM text
    // assertions had passed. Basis 0 + one fixed quiet width is the fix.
    expect(scss).toMatch(/&__cta-row \{[\s\S]{0,120}display: flex;[\s\S]{0,120}gap: 16rpx;/)
    expect(scss).toMatch(/&__cta-primary \{[\s\S]{0,200}flex: 1 1 0;/)
    expect(scss).toMatch(/&__cta-primary \{[\s\S]{0,260}margin: 0;/)
    expect(scss).toMatch(/&__cta-quiet\.joy-button--secondary \{[\s\S]{0,500}width: 208rpx;/)
  })

  it('names the page 入场卡', () => {
    expect(config).toContain("navigationBarTitleText: '入场卡'")
  })
})
