import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Structural invariants for the extended-data gesture-feedback polish pass
// (2026-10 sweep). These lock the subtle, easy-to-silently-regress details:
// the --demo/--popping cascade order, per-level pop escalation, the demo exit
// crossfade, haptic arbitration, and reduced-motion coverage.

const SRC_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')

const TSX = readFileSync(
  path.join(SRC_ROOT, 'pages/onboarding/extended-data/index.tsx'),
  'utf8',
)
const SCSS = readFileSync(
  path.join(SRC_ROOT, 'pages/onboarding/extended-data/index.scss'),
  'utf8',
)

const norm = (source: string) => source.replace(/\s+/g, ' ')
const TSX_N = norm(TSX)
const SCSS_N = norm(SCSS)

describe('extended-data gesture feedback invariants', () => {
  it('declares pop rules AFTER --demo so the first-tap pop replaces the demo dip on equal specificity', () => {
    const demoIndex = SCSS_N.indexOf('&--demo {')
    const popIndex = SCSS_N.indexOf('&--popping-l1 {')
    expect(demoIndex, '&--demo rule not found').toBeGreaterThan(-1)
    expect(popIndex, '&--popping-l1 rule not found').toBeGreaterThan(-1)
    expect(popIndex).toBeGreaterThan(demoIndex)
  })

  it('escalates pop scale 1.04 → 1.06 → 1.09 across per-level keyframes', () => {
    expect(SCSS_N).toContain(
      '@keyframes interest-pop-l1 { 0% { transform: scale(1); } 40% { transform: scale(1.04); }',
    )
    expect(SCSS_N).toContain(
      '@keyframes interest-pop-l2 { 0% { transform: scale(1); } 40% { transform: scale(1.06); }',
    )
    expect(SCSS_N).toContain(
      '@keyframes interest-pop-l3 { 0% { transform: scale(1); } 40% { transform: scale(1.09); }',
    )
  })

  it('ships static pop class literals resolvable by the class-coverage guard', () => {
    expect(TSX).toContain("'extended-data__interest-card--popping-l1'")
    expect(TSX).toContain("'extended-data__interest-card--popping-l2'")
    expect(TSX).toContain("'extended-data__interest-card--popping-l3'")
  })

  it('keeps the demo overlay mounted through its 200ms exit fade', () => {
    expect(SCSS_N).toContain(
      '&--exiting { opacity: 0; transition: opacity 0.2s ease; }',
    )
    expect(TSX_N).toContain('(selectedCount === 0 || tapDemoFading)')
  })

  it('arbitrates the milestone haptic synchronously in the tap handler', () => {
    expect(TSX_N).toContain('(prevCount < MIN_INTERESTS && nextCount >= MIN_INTERESTS)')
    expect(TSX_N).toContain('if (!milestoneFiresOnThisTap) {')
  })

  it('keeps the milestone toast centred by animating only its inner box', () => {
    const toastStart = SCSS_N.indexOf('&__milestone-toast {')
    const toastEnd = SCSS_N.indexOf('&__milestone-toast-inner {', toastStart)
    expect(toastStart, 'milestone toast wrapper not found').toBeGreaterThan(-1)
    expect(toastEnd).toBeGreaterThan(toastStart)
    const wrapper = SCSS_N.slice(toastStart, toastEnd)
    expect(wrapper).toContain('transform: translate(-50%, -50%);')
    // The keyframes redeclare `transform`, so animating the fixed wrapper
    // drops the centring mid-flight and the toast visibly jumps. Only the
    // inner box (base transform: none) may carry the entrance/exit animation.
    expect(wrapper).not.toContain('animation:')

    const innerEnd = SCSS_N.indexOf('&__milestone-toast-art {', toastEnd)
    expect(innerEnd).toBeGreaterThan(toastEnd)
    const inner = SCSS_N.slice(toastEnd, innerEnd)
    expect(inner).toContain('animation: extended-data-milestone-in 0.35s')
    expect(inner).toContain('extended-data-milestone-out 0.25s ease-in 1.95s forwards')
  })

  it('renders achievement-tier Lovart art in the milestone toast', () => {
    expect(TSX_N).toContain("unlocked: { emoji: '🔍', tier: 'achievement' }")
    expect(TSX_N).toContain("'first-priority': { emoji: '🎯', tier: 'achievement' }")
    expect(TSX_N).toContain("'all-categories': { emoji: '✨', tier: 'achievement' }")
    expect(TSX_N).toContain('tier={milestoneArt.tier}')
    expect(TSX).not.toContain('extended-data__milestone-toast-emoji')
  })

  it('resets the inner animation, not the centring transform, under reduced motion', () => {
    const reducedMotion = SCSS_N.slice(SCSS_N.indexOf('prefers-reduced-motion'))
    expect(reducedMotion).toContain(
      '&__milestone-toast-inner { animation: none; opacity: 1; transform: none; }',
    )
  })

  it('escalates tap haptics light/medium and gates the pop to heat gain', () => {
    expect(TSX_N).toContain(
      "if (reachedLevel === 3) { haptics('medium') } else if (reachedLevel != null) { haptics('light') }",
    )
    expect(TSX_N).toContain('if (reachedLevel != null) { setPoppingCardId(topicId)')
  })

  it('keeps the two-layer contract: one Xiaoyue bubble and the footer CTA', () => {
    expect(TSX_N).not.toContain('THERMOMETER_FILL_COLOR')
    expect(TSX_N).not.toContain('extended-data__footer-summary')
    expect(TSX_N).not.toContain('extended-data__footer-thermometer')
    expect(TSX_N).not.toContain('extended-data__footer-combined-stat')

    // Wave 1 (2026-12-03): the H1 repeated the bubble's instruction, so the
    // bubble is now the only instruction on the screen.
    expect(TSX_N).not.toContain('extended-data__title')
    expect(TSX_N).not.toContain('把兴趣热度标出来')
    expect(TSX_N).toContain('extended-data__coach')
    expect(TSX_N).toContain('点1次感兴趣')
    expect(TSX_N).toContain('extended-data__footer')
  })

  it('keeps the custom-interest tile, inline composer, and draft labels wired', () => {
    expect(TSX).toContain('+ 其他')
    expect(TSX_N).toContain('commitCustomInterest')
    expect(TSX_N).toContain('buildCustomInterestTopicId')
    expect(TSX_N).toContain('customLabelsById')
    expect(TSX_N).toContain('customCategoriesById')
    expect(SCSS).toContain('&__custom-composer')
    expect(SCSS).toContain('&__interest-card--add')
  })

  it('kills every new animation under prefers-reduced-motion', () => {
    const reducedMotionIndex = SCSS_N.indexOf('prefers-reduced-motion')
    expect(reducedMotionIndex, 'reduced-motion block not found').toBeGreaterThan(-1)
    const reducedMotion = SCSS_N.slice(reducedMotionIndex)
    expect(reducedMotion).toContain(
      '&--popping-l1, &--popping-l2, &--popping-l3 { animation: none; }',
    )
    expect(reducedMotion).toContain(
      '&__tier-indicator-segment { transition: none; animation: none; }',
    )
  })
})
