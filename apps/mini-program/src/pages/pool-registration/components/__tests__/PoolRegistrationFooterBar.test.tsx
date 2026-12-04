import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PoolRegistrationFooterBar from '../PoolRegistrationFooterBar'

vi.mock('@tarojs/components', () => ({
  View: (props: Record<string, unknown>) => <div {...props} />,
  Text: (props: Record<string, unknown>) => <span {...props} />,
}))

vi.mock('../../../../components/ui/Button', () => ({
  default: ({
    children,
    onClick,
    disabled,
    className,
  }: {
    children: React.ReactNode
    onClick?: () => void
    disabled?: boolean
    className?: string
  }) => (
    <button type='button' className={className} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}))

const baseProps = {
  eventType: '饭局',
  advanceLabel: '下一步',
  advanceDisabled: false,
  isRegistering: false,
  decisionFacts: [] as string[],
  onAdvance: vi.fn(),
  onBack: vi.fn(),
  onRegister: vi.fn(),
}

// Wave 2 (2026-12-03): steps 1/2 must show the decision facts and the refund
// promise before the confirm modal, so no pay decision relies on memory.
describe('PoolRegistrationFooterBar decision facts (Wave 2)', () => {
  it('keeps step 0 to a single ceremony CTA with no fact strip', () => {
    const { container } = render(<PoolRegistrationFooterBar {...baseProps} step={0} />)

    expect(screen.getByText('入座这场饭局')).toBeInTheDocument()
    expect(container.querySelector('.pool-reg__footer-facts')).toBeNull()
    expect(container.querySelector('.pool-reg__footer-actions')).toBeNull()
  })

  it('carries price, time, area and the refund promise above the actions', () => {
    const { container } = render(
      <PoolRegistrationFooterBar
        {...baseProps}
        step={1}
        decisionFacts={['¥88', '12月6日 周六 19:00', '南山区']}
        refundNote='排桌完成前可免费取消 · 全额退款'
      />,
    )

    expect(screen.getByText('¥88 · 12月6日 周六 19:00 · 南山区')).toBeInTheDocument()
    expect(screen.getByText('排桌完成前可免费取消 · 全额退款')).toBeInTheDocument()
    expect(container.querySelector('.pool-reg__footer-facts')).not.toBeNull()
    expect(screen.getByText('上一步')).toBeInTheDocument()
    expect(screen.getByText('下一步')).toBeInTheDocument()
  })

  it('advances on step 1 and submits on step 2', () => {
    const { rerender } = render(
      <PoolRegistrationFooterBar {...baseProps} step={1} decisionFacts={['¥88']} />,
    )
    fireEvent.click(screen.getByText('下一步'))
    expect(baseProps.onAdvance).toHaveBeenCalledTimes(1)
    expect(baseProps.onRegister).not.toHaveBeenCalled()

    rerender(<PoolRegistrationFooterBar {...baseProps} step={2} decisionFacts={['¥88']} />)
    fireEvent.click(screen.getByText('下一步'))
    expect(baseProps.onRegister).toHaveBeenCalledTimes(1)
  })

  it('omits the fact strip entirely when nothing is known (fail-closed)', () => {
    const { container } = render(
      <PoolRegistrationFooterBar {...baseProps} step={2} decisionFacts={[]} refundNote='   ' />,
    )

    expect(container.querySelector('.pool-reg__footer-facts')).toBeNull()
    expect(container.querySelector('.pool-reg__footer-actions')).not.toBeNull()
  })
})
