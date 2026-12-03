import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import RegistrationConfirmModal from '../RegistrationConfirmModal'

vi.mock('../../../../lib/utils/haptics', () => ({
  haptics: vi.fn(),
}))

vi.mock('@tarojs/components', () => ({
  View: (props: Record<string, unknown>) => <div {...props} />,
  Text: (props: Record<string, unknown>) => <span {...props} />,
}))

describe('RegistrationConfirmModal', () => {
  const baseProps = {
    visible: true,
    dateTimeLabel: '8月12日 周二 19:30',
    area: '南山区',
    highlights: ['150-200', '交朋友'],
    isRegistering: false,
    reduceMotion: false,
    preRevealRefundEnabled: true,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders nothing when not visible', () => {
    const { container } = render(<RegistrationConfirmModal {...baseProps} visible={false} />)
    expect(container.firstChild).toBeNull()
  })

  it('renders the confirmation copy, ticket meta, and highlight chips', () => {
    render(<RegistrationConfirmModal {...baseProps} />)

    // Wave 2 (2026-12-03): the decorative eyebrow and progress bar were deleted.
    expect(screen.getByText('请确认订座信息')).toBeInTheDocument()
    expect(screen.queryByText('预约确认')).not.toBeInTheDocument()
    expect(document.querySelector('.reg-confirm__eyebrow')).toBeNull()
    expect(document.querySelector('.reg-confirm__progress')).toBeNull()
    // Reservation facts render via the shared ReservationTicket meta cells.
    expect(screen.getByText('地点')).toBeInTheDocument()
    expect(screen.getByText('时间')).toBeInTheDocument()
    expect(screen.getByText('8月12日 周二 19:30')).toBeInTheDocument()
    expect(screen.getByText('南山区')).toBeInTheDocument()
    // Phase 2 highlights render as individual chips inside the ticket body.
    expect(screen.getByText('150-200')).toBeInTheDocument()
    expect(screen.getByText('交朋友')).toBeInTheDocument()
    // Assurance rows (Phase 3 slim).
    expect(screen.getByText('排桌完成后 24 小时内公布精确地点')).toBeInTheDocument()
    expect(screen.getByText('排桌完成前可免费取消 · 全额退款')).toBeInTheDocument()
    expect(screen.getByText('确认无误，锁定席位')).toBeInTheDocument()
  })

  // Wave 2 P0: every pay decision fact is visible on first render — price,
  // both assurance rows and the CTA — with no interaction required.
  it('shows price, assurances and CTA together without interaction', () => {
    render(<RegistrationConfirmModal {...baseProps} price={88} />)

    expect(screen.getByText('报名费')).toBeInTheDocument()
    expect(screen.getByText('¥88')).toBeInTheDocument()
    expect(screen.getByText('排桌完成后 24 小时内公布精确地点')).toBeInTheDocument()
    expect(screen.getByText('排桌完成前可免费取消 · 全额退款')).toBeInTheDocument()
    expect(screen.getByText('确认无误，锁定席位')).toBeInTheDocument()
  })

  it('uses explicit pending fact labels when time or area is empty', () => {
    render(<RegistrationConfirmModal {...baseProps} dateTimeLabel='' area='' />)

    expect(screen.getByText('时间待定')).toBeInTheDocument()
    expect(screen.getByText('地点待定')).toBeInTheDocument()
  })

  it('drops the system-serving match row (Phase 3)', () => {
    render(<RegistrationConfirmModal {...baseProps} />)

    expect(screen.queryByText('按你的偏好匹配同桌与场地')).not.toBeInTheDocument()
  })

  it('calls onCancel when the overlay is clicked', () => {
    render(<RegistrationConfirmModal {...baseProps} />)

    // The overlay is the outermost View (class reg-confirm-overlay)
    const overlay = document.querySelector('.reg-confirm-overlay')
    expect(overlay).not.toBeNull()
    fireEvent.click(overlay!)

    expect(baseProps.onCancel).toHaveBeenCalledTimes(1)
    expect(baseProps.onConfirm).not.toHaveBeenCalled()
  })

  it('calls onCancel when the close button is clicked', () => {
    render(<RegistrationConfirmModal {...baseProps} />)

    const closeButton = document.querySelector("[aria-label='关闭']")
    expect(closeButton).not.toBeNull()
    fireEvent.click(closeButton!)

    expect(baseProps.onCancel).toHaveBeenCalledTimes(1)
  })

  it('calls onConfirm when the primary CTA is clicked', () => {
    render(<RegistrationConfirmModal {...baseProps} />)

    const cta = document.querySelector('.reg-confirm__cta')
    expect(cta).not.toBeNull()
    fireEvent.click(cta!)

    expect(baseProps.onConfirm).toHaveBeenCalledTimes(1)
    expect(baseProps.onCancel).not.toHaveBeenCalled()
  })

  it('does not call handlers while registration is in flight', () => {
    render(<RegistrationConfirmModal {...baseProps} isRegistering />)

    const overlay = document.querySelector('.reg-confirm-overlay')
    const cta = document.querySelector('.reg-confirm__cta')

    fireEvent.click(overlay!)
    fireEvent.click(cta!)

    expect(baseProps.onCancel).not.toHaveBeenCalled()
    expect(baseProps.onConfirm).not.toHaveBeenCalled()
    expect(screen.getByText('锁定中…')).toBeInTheDocument()
  })

  it('applies the static modifier when reduceMotion is active', () => {
    const { container } = render(<RegistrationConfirmModal {...baseProps} reduceMotion />)

    expect(container.querySelector('.reg-confirm--static')).not.toBeNull()
  })

  it('renders without highlight chips when the list is empty', () => {
    render(<RegistrationConfirmModal {...baseProps} highlights={[]} />)

    // Assurance rows still render; the chip row is omitted entirely.
    expect(screen.getByText('排桌完成后 24 小时内公布精确地点')).toBeInTheDocument()
    expect(screen.getByText('排桌完成前可免费取消 · 全额退款')).toBeInTheDocument()
    expect(screen.queryByText(/150-200/)).not.toBeInTheDocument()
    expect(document.querySelector('.reg-confirm__chips')).toBeNull()
  })

  it('restates the ticket price when a positive price is provided (audit F6)', () => {
    render(<RegistrationConfirmModal {...baseProps} price={88} />)

    expect(screen.getByText('报名费')).toBeInTheDocument()
    expect(screen.getByText('¥88')).toBeInTheDocument()
  })

  it('omits the price row when price is absent or non-positive', () => {
    const { rerender } = render(<RegistrationConfirmModal {...baseProps} />)
    expect(screen.queryByText('报名费')).not.toBeInTheDocument()

    rerender(<RegistrationConfirmModal {...baseProps} price={null} />)
    expect(screen.queryByText('报名费')).not.toBeInTheDocument()

    rerender(<RegistrationConfirmModal {...baseProps} price={0} />)
    expect(screen.queryByText('报名费')).not.toBeInTheDocument()
  })

  it('shows the plan-neutral gift note only when an unused welcome coupon exists (audit F6 + F4)', () => {
    const { rerender } = render(<RegistrationConfirmModal {...baseProps} hasWelcomeGift />)
    expect(screen.getByText('见面礼已备好')).toBeInTheDocument()
    // Plan-neutral: must never promise auto-apply (eligibility is decided per
    // plan on the payment page — audit F4).
    expect(screen.queryByText(/自动使用/)).not.toBeInTheDocument()

    rerender(<RegistrationConfirmModal {...baseProps} hasWelcomeGift={false} />)
    expect(screen.queryByText('见面礼已备好')).not.toBeInTheDocument()
  })

  it('omits the cost block entirely when neither price nor gift is present', () => {
    render(<RegistrationConfirmModal {...baseProps} />)
    expect(document.querySelector('.reg-confirm__cost')).toBeNull()
  })

  it('omits the refund-assurance row when preRevealRefundEnabled is off or absent (AC-03, fail-closed)', () => {
    const { rerender } = render(<RegistrationConfirmModal {...baseProps} preRevealRefundEnabled={false} />)

    // The cancel/refund line is gone from the tree; the venue assurance row stays.
    expect(screen.queryByText('排桌完成前可免费取消 · 全额退款')).not.toBeInTheDocument()
    expect(screen.getByText('排桌完成后 24 小时内公布精确地点')).toBeInTheDocument()

    // Absent (undefined) reads false too — never a visually-hidden copy.
    rerender(<RegistrationConfirmModal {...baseProps} preRevealRefundEnabled={undefined} />)
    expect(screen.queryByText('排桌完成前可免费取消 · 全额退款')).not.toBeInTheDocument()
    expect(screen.getByText('排桌完成后 24 小时内公布精确地点')).toBeInTheDocument()
  })

  it('renders the refund-assurance row when preRevealRefundEnabled is on (AC-03)', () => {
    render(<RegistrationConfirmModal {...baseProps} preRevealRefundEnabled />)
    expect(screen.getByText('排桌完成前可免费取消 · 全额退款')).toBeInTheDocument()
  })
})
