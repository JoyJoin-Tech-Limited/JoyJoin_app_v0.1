import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import TicketPlanSelection, { type VipMonthlyPlanView } from '../components/TicketPlanSelection'
import type { SelectedPlan } from '../ticketHelpers'

vi.mock('@tarojs/components', () => ({
  View: (props: Record<string, unknown>) => <div {...props} />,
  Text: (props: Record<string, unknown>) => <span {...props} />,
}))

vi.mock('../../../../lib/utils/haptics', () => ({
  haptics: vi.fn(),
}))

const trackMock = vi.fn()
vi.mock('../../../../lib/analytics/discoverAnalytics', () => ({
  discoverAnalytics: { track: (...args: unknown[]) => trackMock(...args) },
}))

const VIP_MONTHLY_PLAN: VipMonthlyPlanView = {
  displayName: '悦聚月卡',
  description: '每月 6 场局，说走就走',
  priceInCents: 9800,
  anchorLabel: '每次约 ¥16',
}

interface RenderOptions {
  selectedPlan?: SelectedPlan
  vipMonthlyPlan?: VipMonthlyPlanView | null
  showWelcomeCouponHint?: boolean
  plansExpanded?: boolean
  onSelectPlan?: (plan: SelectedPlan) => void
  onTogglePlans?: () => void
}

function renderSelection({
  selectedPlan = 'single',
  vipMonthlyPlan = null,
  showWelcomeCouponHint = false,
  plansExpanded = false,
  onSelectPlan = vi.fn(),
  onTogglePlans = vi.fn(),
}: RenderOptions = {}) {
  const currentPrice =
    selectedPlan === 'vip_monthly'
      ? (vipMonthlyPlan?.priceInCents ?? 8800)
      : selectedPlan === 'pack_3'
        ? 21100
        : selectedPlan === 'pack_6'
          ? 37000
          : 8800
  return render(
    <TicketPlanSelection
      selectedPlan={selectedPlan}
      onSelectPlan={onSelectPlan}
      singlePrice={8800}
      pack3Price={21100}
      pack6Price={37000}
      currentPrice={currentPrice}
      discountAmount={0}
      finalPrice={currentPrice}
      bestCoupon={null}
      poolId='pool-1'
      showWelcomeCouponHint={showWelcomeCouponHint}
      vipMonthlyPlan={vipMonthlyPlan}
      plansExpanded={plansExpanded}
      onTogglePlans={onTogglePlans}
    />,
  )
}

// Wave 2 P1 (2026-12-03): the cashier shows two plan cards at rest. The rest of
// the list sits behind 更多方案, and the metadata/analytics contract follows
// what is actually rendered.
describe('TicketPlanSelection — collapsed plan list (Wave 2 P1)', () => {
  it('renders two legacy cards at rest and reveals the third behind 更多方案', () => {
    const onTogglePlans = vi.fn()
    const { container } = renderSelection({ onTogglePlans })

    expect(container.querySelectorAll('.ticket-plan-card')).toHaveLength(2)
    const text = container.textContent ?? ''
    expect(text.indexOf('单场局票')).toBeLessThan(text.indexOf('三连局包'))
    expect(screen.queryByText('六连局包')).not.toBeInTheDocument()
    expect(screen.queryByText('更灵活')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('更多方案'))
    expect(onTogglePlans).toHaveBeenCalledTimes(1)

    const expanded = renderSelection({ plansExpanded: true })
    expect(expanded.container.querySelectorAll('.ticket-plan-card')).toHaveLength(3)
    expect(screen.getByText('六连局包')).toBeInTheDocument()
    expect(screen.getByText('更灵活')).toBeInTheDocument()
    expect(screen.getByText('收起')).toBeInTheDocument()
  })

  it('keeps the list open once a pack is selected — the chosen card can never hide', () => {
    const { container } = renderSelection({ selectedPlan: 'pack_3', plansExpanded: true })
    expect(container.querySelectorAll('.ticket-plan-card')).toHaveLength(3)
    expect(screen.queryByText('收起')).not.toBeInTheDocument()
    expect(screen.queryByText('更多方案')).not.toBeInTheDocument()
  })
})

describe('TicketPlanSelection — legacy layout (D2 flag off / offer absent)', () => {
  it('renders the two first legacy plans in canonical order, more on demand', () => {
    const { container } = renderSelection()

    expect(container.querySelectorAll('.ticket-plan-card')).toHaveLength(2)
    expect(screen.queryByText('悦聚月卡')).not.toBeInTheDocument()

    const text = container.textContent ?? ''
    const singleIdx = text.indexOf('单场局票')
    const pack3Idx = text.indexOf('三连局包')
    expect(singleIdx).toBeGreaterThanOrEqual(0)
    expect(pack3Idx).toBeGreaterThan(singleIdx)

    // The first card keeps its badge and the pack anchor stays on the card.
    expect(screen.getByText('先试试看')).toBeInTheDocument()
    expect(screen.getByText(/3 场局名额.*每次约 ¥70/)).toBeInTheDocument()
  })

  it('defaults to the anchor 单场局票 selection', () => {
    const { container } = renderSelection({ selectedPlan: 'single' })
    const selected = container.querySelectorAll('.ticket-plan-card--selected')
    expect(selected).toHaveLength(1)
    expect(selected[0].textContent).toContain('单场局票')
  })
})

describe('TicketPlanSelection — 悦聚月卡 upsell (D2 flag on + plan present)', () => {
  it('renders the monthly card FIRST, two cards at rest, four when expanded', () => {
    const { container } = renderSelection({ vipMonthlyPlan: VIP_MONTHLY_PLAN })

    expect(container.querySelectorAll('.ticket-plan-card')).toHaveLength(2)
    expect(screen.getByText('悦聚月卡')).toBeInTheDocument()
    expect(screen.getByText('推荐')).toBeInTheDocument()
    expect(screen.getByText('¥98')).toBeInTheDocument()
    expect(screen.queryByText('三连局包')).not.toBeInTheDocument()

    const text = container.textContent ?? ''
    expect(text.indexOf('悦聚月卡')).toBeLessThan(text.indexOf('单场局票'))

    const expanded = renderSelection({ vipMonthlyPlan: VIP_MONTHLY_PLAN, plansExpanded: true })
    expect(expanded.container.querySelectorAll('.ticket-plan-card')).toHaveLength(4)
    expect(screen.getByText('三连局包')).toBeInTheDocument()
    expect(screen.getByText('六连局包')).toBeInTheDocument()
  })

  it('renders the derived per-event anchor line alongside the server copy', () => {
    renderSelection({ vipMonthlyPlan: VIP_MONTHLY_PLAN })
    expect(screen.getByText(/每月 6 场局，说走就走 · 每次约 ¥16/)).toBeInTheDocument()
  })

  it('omits the anchor when quota is not derivable (derived or omitted, never hardcoded)', () => {
    const { container } = renderSelection({
      vipMonthlyPlan: { ...VIP_MONTHLY_PLAN, description: null, anchorLabel: null },
    })
    // The monthly card renders title + price only — no desc line at all.
    // (Pack cards legitimately carry their own 每次约 anchors, so scope the
    // assertion to the first card rather than the whole tree.)
    const monthlyCard = container.querySelector('.ticket-plan-card')
    expect(monthlyCard?.textContent).toContain('悦聚月卡')
    expect(monthlyCard?.querySelector('.ticket-plan-card__desc')).toBeNull()
  })

  it('selects vip_monthly on tap and reports plan_switch with metadata', () => {
    const onSelectPlan = vi.fn()
    renderSelection({ vipMonthlyPlan: VIP_MONTHLY_PLAN, onSelectPlan })

    fireEvent.click(screen.getByText('悦聚月卡'))
    expect(onSelectPlan).toHaveBeenCalledWith('vip_monthly')
    expect(trackMock).toHaveBeenCalledWith(
      'plan_switch',
      undefined,
      expect.objectContaining({ fromPlan: 'single', toPlan: 'vip_monthly', poolId: 'pool-1' }),
    )
  })
})

describe('TicketPlanSelection — 见面礼 hint truthfulness (D2 item g)', () => {
  it('keeps the canonical 连局包与悦聚卡 hint when the welcome coupon cannot auto-apply', () => {
    renderSelection({ vipMonthlyPlan: VIP_MONTHLY_PLAN, showWelcomeCouponHint: true })
    expect(screen.getByText('见面礼可用于连局包与悦聚卡')).toBeInTheDocument()
  })

  it('renders no hint when the coupon is eligible for the selected plan', () => {
    renderSelection({ vipMonthlyPlan: VIP_MONTHLY_PLAN, showWelcomeCouponHint: false })
    expect(screen.queryByText(/见面礼可用于/)).not.toBeInTheDocument()
  })
})

describe('TicketPlanSelection — P0 Xiaoyue checkout clarity wiring', () => {
  it('passes the existing effective coupon and final-price fields through without changing plan controls', () => {
    const onSelectPlan = vi.fn()
    const { container } = render(
      <TicketPlanSelection
        selectedPlan='single'
        onSelectPlan={onSelectPlan}
        singlePrice={8800}
        pack3Price={21100}
        pack6Price={37000}
        currentPrice={8800}
        discountAmount={2000}
        finalPrice={6800}
        bestCoupon={{
          id: 'coupon-1',
          code: 'WELCOME20',
          discountType: 'fixed_amount',
          discountValue: 2000,
          isUsed: false,
          status: 'available',
        }}
        effectiveCouponCode='WELCOME20'
        poolId='pool-1'
        plansExpanded
        onTogglePlans={vi.fn()}
      />,
    )

    expect(screen.getByText('你选的是「单场局票」，本次实付 ¥68。')).toBeInTheDocument()
    expect(screen.getByText('见面礼券已计入，优惠 ¥20。')).toBeInTheDocument()
    expect(container.querySelectorAll('.ticket-plan-card')).toHaveLength(3)
    fireEvent.click(screen.getByText('三连局包'))
    expect(onSelectPlan).toHaveBeenCalledWith('pack_3')
  })
})
