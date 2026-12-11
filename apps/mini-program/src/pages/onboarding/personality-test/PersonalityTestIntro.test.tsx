import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import PersonalityTestIntro from './PersonalityTestIntro'

vi.mock('@tarojs/components', () => ({
  View: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  Text: ({ children, ...props }: React.HTMLAttributes<HTMLSpanElement>) => <span {...props}>{children}</span>,
  ScrollView: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  Image: ({ mode: _mode, lazyLoad: _lazyLoad, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & {
    mode?: string
    lazyLoad?: boolean
  }) => <img {...props} />,
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
}))

vi.mock('../../../components/mascot/XiaoyueInlineError', () => ({
  default: ({ message }: { message: string }) => <span>{message}</span>,
}))

const BASE_PROPS = {
  isPageExiting: false,
  isDegradation: false,
  isSubmitting: false,
  error: '',
  hasStoredIncompleteSession: false,
  introImgError: false,
  introImgLoaded: true,
  introReducedMotion: false,
  onStart: () => {},
  onIntroImgLoad: () => {},
  onIntroImgError: () => {},
}

describe('PersonalityTestIntro', () => {
  it('renders the 12-archetype icon row under the entry-card tease copy', () => {
    const { container } = render(<PersonalityTestIntro {...BASE_PROPS} />)

    const icons = container.querySelectorAll('.personality-test__intro-tease-icon')
    expect(icons).toHaveLength(12)

    // Bundled subpackage WebPs — zero new package bytes, and every one of the
    // 12 must resolve locally before the CDN twin is needed.
    const sources = Array.from(icons).map(
      (icon) => icon.querySelector('img')?.getAttribute('src') ?? '',
    )
    expect(new Set(sources).size).toBe(12)
    for (const src of sources) {
      expect(src).toMatch(/^\/pages\/onboarding\/assets\/archetypes\/archetype-.+\.webp$/)
    }
  })

  it('keeps the entry-card promise and the 12-archetype punchline together', () => {
    const { getByText } = render(<PersonalityTestIntro {...BASE_PROPS} />)

    expect(getByText('完成后，你会拿到自己的入场卡')).toBeTruthy()
    expect(getByText('12 种聚会气场，答完就知道你是哪一种')).toBeTruthy()
  })

  it('keeps the pre-start reassurance to one claim + one support line', () => {
    const { container, getByText } = render(<PersonalityTestIntro {...BASE_PROPS} />)

    expect(getByText('不用登录，也能先答完')).toBeTruthy()
    expect(getByText('中途退出，回来能接着答')).toBeTruthy()

    // 2026-12-11: the 「开始前，三件事」 list (heading + numerals + dots +
    // hairlines) was the page's largest block and diluted the hero card, the
    // page's only intended visual peak. Do not regrow it.
    expect(container.querySelector('.personality-test__intro-trust-title')).toBeNull()
    expect(container.querySelector('.personality-test__intro-trust-item')).toBeNull()
    expect(container.querySelector('.personality-test__intro-trust-icon')).toBeNull()
    expect(container.textContent).not.toContain('开始前，三件事')
  })
})
