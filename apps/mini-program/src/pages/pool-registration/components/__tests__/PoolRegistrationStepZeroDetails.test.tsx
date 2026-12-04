import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PoolRegistrationStepZeroDetails from '../PoolRegistrationStepZeroDetails'

vi.mock('@tarojs/components', async () => {
  const actual = await vi.importActual<typeof import('@tarojs/components')>('@tarojs/components')
  return {
    ...actual,
    View: (props: Record<string, unknown>) => <div {...props} />,
    Text: (props: Record<string, unknown>) => <span {...props} />,
  }
})

describe('PoolRegistrationStepZeroDetails', () => {
  const baseProps = {
    visible: true,
    reduceMotion: false,
    expanded: false,
    onToggle: vi.fn(),
  }

  it('starts as one collapsed row naming what it holds', () => {
    render(
      <PoolRegistrationStepZeroDetails {...baseProps}>
        <div data-testid='details-child'>费用包含</div>
      </PoolRegistrationStepZeroDetails>,
    )

    const toggle = screen.getByRole('button', { name: '看看这场局的细节' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('这场局的细节')).toBeInTheDocument()
    expect(screen.getByText('费用包含 · 氛围 · 双人')).toBeInTheDocument()
    expect(screen.queryByTestId('details-child')).toBeNull()
  })

  it('reveals the children only when expanded and flips the label', () => {
    render(
      <PoolRegistrationStepZeroDetails {...baseProps} expanded>
        <div data-testid='details-child'>费用包含</div>
      </PoolRegistrationStepZeroDetails>,
    )

    expect(screen.getByRole('button', { name: '收起这场局的细节' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByTestId('details-child')).toBeInTheDocument()
  })

  it('forwards the toggle without owning the state', () => {
    const onToggle = vi.fn()
    render(
      <PoolRegistrationStepZeroDetails {...baseProps} onToggle={onToggle}>
        <div />
      </PoolRegistrationStepZeroDetails>,
    )

    fireEvent.click(screen.getByRole('button', { name: '看看这场局的细节' }))
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
