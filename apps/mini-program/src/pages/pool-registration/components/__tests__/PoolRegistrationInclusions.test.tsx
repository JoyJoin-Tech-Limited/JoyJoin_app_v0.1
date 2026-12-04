import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import PoolRegistrationInclusions, {
  InclusionTileIcon,
} from '../PoolRegistrationInclusions'
import { POOL_INCLUSION_TILES } from '@shared/copy/poolRegistrationInclusionsCopy'

const mockConfig = vi.hoisted(() => ({
  autoErrorAlt: null as string | null,
}))

vi.mock('../../../hooks/useDeviceTier', () => ({
  useDeviceTier: () => ({ isDegradation: false }),
}))

vi.mock('@tarojs/components', async () => {
  const actual = await vi.importActual<typeof import('@tarojs/components')>('@tarojs/components')
  return {
    ...actual,
    View: (props: Record<string, unknown>) => <div {...props} />,
    Text: (props: Record<string, unknown>) => <span {...props} />,
    Image: (props: Record<string, unknown>) => {
      useEffect(() => {
        if (
          mockConfig.autoErrorAlt &&
          props['aria-label'] === mockConfig.autoErrorAlt &&
          props.onError
        ) {
          ;(props.onError as () => void)()
        }
      }, [])
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          data-testid='taro-image'
          src={String(props.src)}
          alt={String(props['aria-label'] ?? '')}
        />
      )
    },
  }
})

describe('PoolRegistrationInclusions', () => {
  it('starts collapsed and opens the four tiles from the summary row (M8)', () => {
    mockConfig.autoErrorAlt = null
    render(<PoolRegistrationInclusions visible reduceMotion={false} />)

    const toggle = screen.getByRole('button', { name: '查看费用包含' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText(POOL_INCLUSION_TILES[0].title)).toBeNull()

    fireEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAttribute('aria-label', '收起费用包含')
  })

  it('renders all four locked tiles with copy and image assets', () => {
    mockConfig.autoErrorAlt = null
    render(<PoolRegistrationInclusions visible reduceMotion={false} />)
    fireEvent.click(screen.getByRole('button', { name: '查看费用包含' }))

    for (const tile of POOL_INCLUSION_TILES) {
      expect(screen.getByText(tile.title)).toBeInTheDocument()
      expect(screen.getByText(tile.subtitle)).toBeInTheDocument()
      if (tile.icon.kind !== 'image') {
        throw new Error(`expected image icon for tile ${tile.id}`)
      }
      const image = screen.getByAltText(tile.title)
      expect(image).toHaveAttribute('src', tile.icon.src)
    }
  })

  it('uses hidden class when not visible', () => {
    mockConfig.autoErrorAlt = null
    const { container } = render(
      <PoolRegistrationInclusions visible={false} reduceMotion={false} />,
    )
    expect(container.querySelector('.pool-reg-inclusions--hidden')).not.toBeNull()
  })

  it('uses static class when reduceMotion is true', () => {
    mockConfig.autoErrorAlt = null
    const { container } = render(
      <PoolRegistrationInclusions visible reduceMotion={true} />,
    )
    const root = container.querySelector('.pool-reg-inclusions')
    expect(root?.classList.contains('pool-reg-inclusions--static')).toBe(true)
  })

  it('真实保底时渲染 A1 第五格、teaser 与餐费边界', () => {
    mockConfig.autoErrorAlt = null
    render(<PoolRegistrationInclusions visible reduceMotion dealPromise />)
    fireEvent.click(screen.getByRole('button', { name: '查看费用包含' }))
    expect(screen.getByTestId('pool-deal-promise-tile')).toHaveTextContent('专属优惠')
    expect(screen.getByTestId('pool-deal-promise-tile')).toHaveTextContent('成局后到店可用')
    expect(screen.getByText('场地确定后揭晓专属折扣或套餐，到店出示即可用')).toBeInTheDocument()
    expect(screen.getByText('订座费不含餐费，餐费到店与门店另结')).toBeInTheDocument()
  })

  it('短屏 compact 仍保留承诺，legacy 默认不出第五格', () => {
    mockConfig.autoErrorAlt = null
    const promised = render(<PoolRegistrationInclusions visible reduceMotion dealPromise compact />)
    fireEvent.click(promised.getByRole('button', { name: '查看费用包含' }))
    expect(promised.container.querySelector('.pool-reg-inclusions--compact')).not.toBeNull()
    expect(promised.getByTestId('pool-deal-promise-tile')).toBeInTheDocument()
    promised.unmount()
    const legacy = render(<PoolRegistrationInclusions visible reduceMotion />)
    fireEvent.click(legacy.getByRole('button', { name: '查看费用包含' }))
    expect(legacy.queryByTestId('pool-deal-promise-tile')).toBeNull()
    expect(legacy.container.querySelector('.pool-reg-inclusions--with-deal')).toBeNull()
    expect(legacy.container.querySelector('.pool-reg-inclusions--compact')).toBeNull()
  })

  // Wave 3A (2026-12-04): inside the Step 0 details row the outer toggle owns
  // disclosure, so the tiles render directly with no second summary row.
  it('renders the tiles without a summary row when embedded', () => {
    const { container } = render(<PoolRegistrationInclusions visible reduceMotion embedded />)

    expect(screen.queryByRole('button', { name: '查看费用包含' })).toBeNull()
    expect(screen.getByText(POOL_INCLUSION_TILES[0].title)).toBeInTheDocument()
    expect(container.querySelector('.pool-reg-inclusions--embedded')).not.toBeNull()
  })
})

describe('InclusionTileIcon', () => {
  it('falls back to a JoyJoinIcon glyph when an image fails to load', () => {
    const tile = POOL_INCLUSION_TILES[0]
    if (tile.icon.kind !== 'image') {
      throw new Error('expected image icon for the first tile')
    }
    mockConfig.autoErrorAlt = tile.icon.alt

    render(<InclusionTileIcon tile={tile} />)

    // The broken image should be replaced by the JoyJoinIcon glyph mapping for 🎮.
    const image = screen.getByTestId('taro-image')
    expect(image).toHaveAttribute('src', expect.stringContaining('category-play'))
  })
})
