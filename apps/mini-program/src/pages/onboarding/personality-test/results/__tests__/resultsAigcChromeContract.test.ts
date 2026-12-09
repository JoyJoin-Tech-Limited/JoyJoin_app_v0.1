/**
 * Source-lock: 气场揭晓 visual refresh + AIGC chrome (2026-11-26, revised 2026-12-08).
 *
 * The results page carries no "AI 生成内容" label at all: the hero-quote and
 * reading-masthead disclosures were removed on 2026-12-08 because they read as
 * awkward chips glued to the Xiaoyue avatar. The detail-sheet footer keeps only
 * the report affordance, meta-gated so it still appears for AI-generated copy.
 * Global AIGC disclosure stays in place on other surfaces via AIGCLabel.
 *
 * The reading is an executive summary: one display verdict followed by indexed
 * highlight rows (精读要点) separated by hairlines. Every beat renders — the
 * whole reading is short enough that a fold control cost more than it saved.
 * The six-dimension cover sits outside the ScrollView, so it stays on screen
 * while the highlights move (2026-12-01 reading pass).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const STAGE_PATH = resolve(__dirname, '../FinalStage.tsx')
const SCSS_PATH = resolve(__dirname, '../index.scss')
const source = readFileSync(STAGE_PATH, 'utf8')
const scss = readFileSync(SCSS_PATH, 'utf8')

describe('personality results AIGC + reading chrome source-lock', () => {
  it('renders no AIGC label chip anywhere on the results page', () => {
    expect(source).not.toContain('<AIGCLabel')
    expect(source).not.toContain('hero-quote-aigc')
    expect(source).not.toContain('detail-reading-aigc')
    expect(source).not.toContain('detail-footer-aigc')
    expect(scss).not.toContain('hero-quote-aigc')
    expect(scss).not.toContain('detail-reading-aigc')
  })

  it('keeps the report affordance meta-gated and drops the masthead badge wrapper', () => {
    expect(source).toContain('<AIContentReportButton')
    expect(source).toContain('shouldShowAIGCLabel(xiaoyueAnalysis?.meta?.aigc)')
    expect(source).toContain('举报“人格测试结果解读”AI 生成内容')
    expect(source).not.toContain('detail-reading-badge')
    expect(scss).not.toContain('detail-reading-badge')
  })

  it('renders every reading beat with no expand toggle', () => {
    expect(source).toContain('readingBeats.slice(1).map')
    expect(source).not.toContain('isDetailExpanded')
    expect(source).not.toContain('展开全文')
    expect(scss).not.toContain('detail-reading-toggle')
  })

  it('pins the six-dimension cover above the scrolling highlights', () => {
    const coverIdx = source.indexOf("className='personality-results__detail-cover'")
    const traitsIdx = source.indexOf('personality-results__detail-cover-traits')
    const scrollIdx = source.indexOf('personality-results__detail-scroll-wrap')
    const readingIdx = source.indexOf('personality-results__detail-reading-head')
    expect(coverIdx).toBeGreaterThan(-1)
    expect(traitsIdx).toBeGreaterThan(coverIdx)
    // Cover outside the ScrollView: the scores never scroll away.
    expect(scrollIdx).toBeGreaterThan(traitsIdx)
    expect(readingIdx).toBeGreaterThan(scrollIdx)
  })

  it('labels the insight with expression tags above the quote', () => {
    const labelIdx = source.indexOf('为什么这么说')
    const tagsIdx = source.indexOf('personality-results__detail-insight-tags')
    const quoteIdx = source.indexOf('personality-results__detail-insight-text')
    expect(labelIdx).toBeGreaterThan(-1)
    expect(tagsIdx).toBeGreaterThan(labelIdx)
    expect(quoteIdx).toBeGreaterThan(tagsIdx)
    expect(source).toContain('insightTags.map')
    expect(scss).toContain('&__detail-insight-tag-text')
  })

  it('never lets keep-all clip CJK reading copy', () => {
    const pointAt = scss.indexOf('&__detail-reading-point-text')
    const leadAt = scss.indexOf('&__detail-reading-lead')
    expect(pointAt).toBeGreaterThan(-1)
    expect(leadAt).toBeGreaterThan(-1)
    expect(scss.slice(pointAt, pointAt + 320)).not.toMatch(/word-break:\s*keep-all/)
    expect(scss.slice(leadAt, leadAt + 320)).not.toMatch(/word-break:\s*keep-all/)
  })

  it('renders highlights as indexed rows instead of a decorative rail', () => {
    expect(source).toContain('detail-reading-points-label')
    expect(source).toContain('detail-reading-point-index')
    expect(scss).toContain('&__detail-reading-point')
    expect(scss).toContain('& + &')
    expect(scss).not.toContain('detail-reading-body')
  })

  it('keeps the footer report readable now that the disclosure chips are gone', () => {
    // 0,3,0 so the page override wins over the component's 0,2,0 text rule
    // regardless of stylesheet import order.
    expect(scss).toContain('&__detail-footer &__detail-footer-report')
    expect(scss).toContain('.aigc-report-button__text')
    expect(scss).not.toContain('&__hero-quote-aigc')
    expect(scss).not.toContain('&__detail-reading-aigc')
  })
})
