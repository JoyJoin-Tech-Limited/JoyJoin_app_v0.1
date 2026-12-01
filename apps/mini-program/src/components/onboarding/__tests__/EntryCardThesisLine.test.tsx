import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import EntryCardThesisLine from '../EntryCardThesisLine'
import {
  ENTRY_CARD_FACT_SEPARATOR,
  buildEntryCardThesis,
} from '../../../lib/onboarding/entryCardThesis'

vi.mock('@tarojs/components', () => ({
  View: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  Text: ({ children, ...props }: any) => <span {...props}>{children}</span>,
}))

const SCSS_SOURCE = readFileSync(
  resolve(process.cwd(), 'src/components/onboarding/EntryCardThesisLine.scss'),
  'utf8',
)

function renderThesis(input: Parameters<typeof buildEntryCardThesis>[0]) {
  const thesis = buildEntryCardThesis(input)
  return {
    thesis,
    view: render(<EntryCardThesisLine thesis={thesis} />),
  }
}

const facts = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.entry-card-thesis__fact')).map((el) => el.textContent)
const separators = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.entry-card-thesis__separator')).map((el) => el.textContent)

describe('EntryCardThesisLine · render states (spec §9 / V1–V3)', () => {
  it('facts = 3 — three facts, two separators, the full usage sentence', () => {
    const { view } = renderThesis({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
      topInterest: '电影',
    })

    expect(facts(view.container)).toEqual(['投行(IBD)', '靠谱大象', '电影必聊'])
    expect(separators(view.container)).toEqual([
      ENTRY_CARD_FACT_SEPARATOR.trim(),
      ENTRY_CARD_FACT_SEPARATOR.trim(),
    ])
    expect(view.container.querySelector('.entry-card-thesis__usage')?.textContent).toBe(
      '三件事都能直接拿来开场',
    )
  })

  it('facts = 2 — one separator and the shorter usage sentence', () => {
    const { view } = renderThesis({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
    })

    expect(facts(view.container)).toEqual(['投行(IBD)', '靠谱大象'])
    expect(separators(view.container)).toHaveLength(1)
    expect(view.container.querySelector('.entry-card-thesis__usage')?.textContent).toBe(
      '两件事，够开个头了',
    )
  })

  it('facts = 1 — no separator at all and no usage sentence (V2)', () => {
    const { view } = renderThesis({ archetypeName: '靠谱大象' })

    expect(facts(view.container)).toEqual(['靠谱大象'])
    expect(separators(view.container)).toHaveLength(0)
    expect(view.container.querySelector('.entry-card-thesis__usage')).toBeNull()
  })

  it('facts = 0 — renders nothing, not an empty row (V3)', () => {
    const { view } = renderThesis({ occupationLabel: '  ', archetypeName: '' })

    expect(view.container.querySelector('.entry-card-thesis')).toBeNull()
    expect(view.container.innerHTML).toBe('')
  })

  it('keeps the separator out of the accessible text (aria-hidden chrome)', () => {
    const { view, thesis } = renderThesis({
      occupationLabel: '投行(IBD)',
      archetypeName: '靠谱大象',
      topInterest: '电影',
    })

    const group = view.container.querySelector('.entry-card-thesis')
    expect(group?.getAttribute('aria-label')).toBe('入场卡要点')
    // Visual spacing lives in SCSS margins, so the text run has no literal
    // spaces around the dot — screen readers read three facts, not punctuation.
    const factsRun = view.container.querySelector('.entry-card-thesis__facts')
    expect(factsRun?.textContent).toBe(
      thesis.facts.join(ENTRY_CARD_FACT_SEPARATOR.trim()),
    )
    for (const separator of Array.from(
      view.container.querySelectorAll('.entry-card-thesis__separator'),
    )) {
      expect(separator.getAttribute('aria-hidden')).toBe('true')
    }
  })
})

describe('EntryCardThesisLine · typography contract (spec §9 / V6)', () => {
  it('uses 32rpx/600 for the fact line and the tertiary colour for the dot', () => {
    expect(SCSS_SOURCE).toMatch(
      /&__fact\s*\{[\s\S]*?font-size: \$font-size-md;[\s\S]*?font-weight: \$font-weight-semibold;[\s\S]*?color: \$color-text-primary;/,
    )
    expect(SCSS_SOURCE).toMatch(
      /&__separator\s*\{[\s\S]*?margin: 0 12rpx;[\s\S]*?color: \$color-text-tertiary;/,
    )
  })

  it('uses the 24rpx body token for the usage sentence with an 8rpx gap above it', () => {
    expect(SCSS_SOURCE).toMatch(
      /&__usage\s*\{[\s\S]*?margin-top: \$spacing-xs;[\s\S]*?font-size: \$font-size-sm;/,
    )
  })

  it('wraps CJK with break-word only — never overflow-wrap: anywhere', () => {
    expect(SCSS_SOURCE).toContain('overflow-wrap: break-word;')
    expect(SCSS_SOURCE).not.toContain('overflow-wrap: anywhere')
  })

  it('carries no off-grid magic numbers beyond the one spec separator', () => {
    // Comments name the spec sizes; only real declarations count.
    const declarations = SCSS_SOURCE.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
    const numeric = declarations.match(/\b\d+rpx\b/g) ?? []
    // 12rpx is the spec's separator gutter; every other size must be a token
    // (the retired 26rpx usage sentence now rides $font-size-sm).
    const allowed = new Set(['12rpx'])
    for (const value of numeric) {
      expect(allowed.has(value), `unexpected magic size ${value}`).toBe(true)
    }
  })
})
