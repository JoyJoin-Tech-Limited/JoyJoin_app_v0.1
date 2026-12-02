import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import PixelAvatarComposite from './PixelAvatarComposite'

vi.mock('@tarojs/components', () => ({
  View: ({ children, catchMove: _catchMove, hoverClass: _hoverClass, ...props }: any) => (
    <div {...props}>{children}</div>
  ),
  Text: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  Image: ({ mode: _mode, lazyLoad: _lazyLoad, ...props }: any) => <img {...props} />,
}))

describe('PixelAvatarComposite — canonical display look', () => {
  it('renders the archetype design look and never equipment layers', () => {
    const { container } = render(<PixelAvatarComposite archetypeId='corgi' />)

    const body = container.querySelector('.pixel-avatar-composite__body')
    expect(body).toBeTruthy()
    expect(body?.getAttribute('src')).toMatch(/profile-pixel/)
    expect(container.querySelectorAll('.pixel-avatar-composite__layer')).toHaveLength(0)
    expect(container.querySelector('.pixel-avatar-composite__hotspot')).toBeNull()
  })

  it('keeps the byte-approved spider art', () => {
    const { container } = render(<PixelAvatarComposite archetypeId='spider' />)

    expect(container.querySelector('.pixel-avatar-composite__body--approved-starter'))
      .toHaveAttribute('src', expect.stringContaining('/profile-pixel/archetypes/spider/base-v1.webp'))
  })

  it('normalizes an unknown archetype and says so in the accessible label', () => {
    const { container } = render(<PixelAvatarComposite archetypeId='not-an-archetype' />)

    const canvas = container.querySelector('.pixel-avatar-composite__canvas')
    expect(canvas?.getAttribute('aria-label')).toContain('已使用默认形象')
    expect(canvas?.getAttribute('aria-label')).not.toContain('穿着')
  })

  it('degrades body → base art → placeholder when art fails twice', () => {
    const { container } = render(<PixelAvatarComposite archetypeId='corgi' />)
    const body = container.querySelector('.pixel-avatar-composite__body') as HTMLImageElement

    fireEvent.error(body)
    const base = container.querySelector('.pixel-avatar-composite__body') as HTMLImageElement
    expect(base.getAttribute('src')).toMatch(/body-front-v2/)

    fireEvent.error(base)
    expect(container.querySelector('.pixel-avatar-composite__fallback-shell')).toBeTruthy()
    expect(container.textContent).toContain('形象图未加载')
  })

  it('locks the surface: the component cannot render an outfit again', () => {
    const source = readFileSync(resolve(__dirname, 'PixelAvatarComposite.tsx'), 'utf8')

    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

    expect(code).not.toContain('itemsById')
    expect(code).not.toContain('getPixelEquipmentAsset')
    expect(code).not.toMatch(/\boutfit\b/)
  })
})
