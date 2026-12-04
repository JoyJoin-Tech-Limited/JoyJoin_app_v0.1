import { View, Text } from '@tarojs/components'
import type { UserCouponSummary } from '@shared/api'

import { haptics } from '../../../../lib/utils/haptics'
import { discoverAnalytics } from '../../../../lib/analytics/discoverAnalytics'
import { formatPrice, type SelectedPlan } from '../ticketHelpers'
import XiaoyueCheckoutGuidance from './XiaoyueCheckoutGuidance'

export type { SelectedPlan } from '../ticketHelpers'

/**
 * View model for the D2 悦聚月卡 upsell card. The page builds this from
 * resolveVipMonthlyOffer + getVipMonthlyAnchorLabel and only passes a
 * non-null value when the upsell flag is ON and ritual-context carries the
 * monthly plan — null keeps the legacy three-plan layout byte-identical.
 */
export interface VipMonthlyPlanView {
  displayName: string
  description: string | null
  priceInCents: number
  anchorLabel: string | null
}

interface TicketPlanSelectionProps {
  selectedPlan: SelectedPlan
  onSelectPlan: (plan: SelectedPlan) => void
  singlePrice: number
  pack3Price: number
  pack6Price: number
  currentPrice: number
  discountAmount: number
  finalPrice: number
  bestCoupon: UserCouponSummary | null
  /** Existing checkout authority: only a positive, chargeable coupon reaches here. */
  effectiveCouponCode?: string
  poolId: string
  /**
   * Audit F4-b: true when a 见面礼 welcome coupon exists but is ineligible
   * for the currently selected plan — renders a quiet eligibility note under
   * the plan cards (System UI register, no promo styling).
   */
  showWelcomeCouponHint?: boolean
  /**
   * D2 悦聚月卡 upsell offer. Non-null renders the monthly card FIRST as the
   * recommended option; null/undefined = legacy three-plan layout.
   */
  vipMonthlyPlan?: VipMonthlyPlanView | null
  /**
   * Wave 2 P1 (2026-12-03): two cards render at rest; the rest sit behind
   * 更多方案. State lives on the page so `plan_selector_impression` can report
   * the list that was actually visible.
   */
  plansExpanded: boolean
  onTogglePlans: () => void
}

export default function TicketPlanSelection({
  selectedPlan,
  onSelectPlan,
  singlePrice,
  pack3Price,
  pack6Price,
  currentPrice,
  discountAmount,
  finalPrice,
  bestCoupon,
  effectiveCouponCode,
  poolId,
  showWelcomeCouponHint = false,
  vipMonthlyPlan = null,
  plansExpanded,
  onTogglePlans,
}: TicketPlanSelectionProps) {
  const handleSelect = (plan: SelectedPlan) => {
    haptics('light')
    if (selectedPlan !== plan) {
      discoverAnalytics.track('plan_switch', undefined, {
        fromPlan: selectedPlan,
        toPlan: plan,
        poolId,
        couponCode: bestCoupon?.code ?? null,
      })
    }
    onSelectPlan(plan)
  }

  // Monthly card description: server-provided plan description + the derived
  // per-event anchor. Both segments optional; omitted entirely when neither
  // exists (never hardcoded quota copy).
  const vipMonthlyDesc = vipMonthlyPlan
    ? [vipMonthlyPlan.description, vipMonthlyPlan.anchorLabel].filter(Boolean).join(' · ')
    : ''

  // Wave 2 P1 (2026-12-03): one card definition list, two cards at rest.
  // Every value comes from props that were already on screen — this is a
  // re-layer, not a pricing change.
  const planCards: Array<{
    plan: SelectedPlan
    title: string
    price: number
    desc: string | null
    badge: { label: string; modifier: 'recommended' | 'best' | null } | null
    recommended: boolean
  }> = [
    ...(vipMonthlyPlan
      ? [{
          plan: 'vip_monthly' as SelectedPlan,
          title: vipMonthlyPlan.displayName,
          price: vipMonthlyPlan.priceInCents,
          desc: vipMonthlyDesc || null,
          badge: { label: '推荐', modifier: 'recommended' as const },
          recommended: true,
        }]
      : []),
    {
      plan: 'single',
      title: '单场局票',
      price: singlePrice,
      desc: '先体验一场，合适再续杯',
      badge: null,
      recommended: false,
    },
    {
      plan: 'pack_3',
      title: '三连局包',
      price: pack3Price,
      desc: `3 场局名额，先认识三桌新朋友 · 每次约 ${formatPrice(Math.floor(pack3Price / 3))}`,
      badge: { label: '先试试看', modifier: null },
      recommended: false,
    },
    {
      plan: 'pack_6',
      title: '六连局包',
      price: pack6Price,
      desc: `6 场局名额，慢慢玩成常客 · 每次约 ${formatPrice(Math.floor(pack6Price / 6))}`,
      badge: { label: '更灵活', modifier: 'best' },
      recommended: false,
    },
  ]

  const visiblePlans = plansExpanded ? planCards : planCards.slice(0, 2)
  const hiddenPlanCount = planCards.length - 2
  // A hidden plan can only be selected after expansion, so collapsing is
  // offered only while the selection is one of the two resting cards. The
  // selected plan is therefore never invisible.
  const canCollapse = selectedPlan === 'single' || selectedPlan === 'vip_monthly'
  const showMoreToggle = hiddenPlanCount > 0 && (!plansExpanded || canCollapse)

  return (
    <>
      <View className='ticket-plan-section'>
        <View className='ticket-plan-section__header'>
          <View className='ticket-plan-section__header-accent' />
          <Text className='ticket-plan-section__label'>选择入场方案</Text>
        </View>

        <View className='ticket-plan-cards'>
          {visiblePlans.map((card) => (
            <View
              key={card.plan}
              className={`ticket-plan-card ${card.recommended ? 'ticket-plan-card--recommended' : ''} ${selectedPlan === card.plan ? 'ticket-plan-card--selected' : ''}`}
              hoverClass='ticket-plan-card--pressed'
              onClick={() => handleSelect(card.plan)}
            >
              <View className='ticket-plan-card__radio'>
                <View className={`ticket-plan-card__radio-dot ${selectedPlan === card.plan ? 'ticket-plan-card__radio-dot--active' : ''}`} />
              </View>
              <View className='ticket-plan-card__body'>
                <View className='ticket-plan-card__top'>
                  {card.badge ? (
                    <View className='ticket-plan-card__title-wrap'>
                      <Text className='ticket-plan-card__title'>{card.title}</Text>
                      <View className={`ticket-plan-card__badge${card.badge.modifier ? ` ticket-plan-card__badge--${card.badge.modifier}` : ''}`}>
                        <Text>{card.badge.label}</Text>
                      </View>
                    </View>
                  ) : (
                    <Text className='ticket-plan-card__title'>{card.title}</Text>
                  )}
                  <Text className='ticket-plan-card__price'>{formatPrice(card.price)}</Text>
                </View>
                {card.desc ? <Text className='ticket-plan-card__desc'>{card.desc}</Text> : null}
              </View>
            </View>
          ))}
        </View>

        {showMoreToggle ? (
          <View
            className='ticket-plan-more'
            hoverClass='ticket-plan-more--pressed'
            onClick={() => {
              haptics('light')
              onTogglePlans()
            }}
          >
            <Text className='ticket-plan-more__text'>{plansExpanded ? '收起' : '更多方案'}</Text>
          </View>
        ) : null}

        {/* F4-b eligibility note: plan-neutral canonical vocabulary only
            (连局包 / 悦聚卡 per brand-copy-strategy §3.1). If server-side
            per-plan coupon validation lands later, keep this copy honest. */}
        {showWelcomeCouponHint ? (
          <View className='ticket-plan-hint'>
            <Text className='ticket-plan-hint__text'>见面礼可用于连局包与悦聚卡</Text>
          </View>
        ) : null}
      </View>

      <View className='ticket-price-summary'>
        <View className='ticket-price-summary__row'>
          <Text className='ticket-price-summary__label'>方案金额</Text>
          <Text className={`ticket-price-summary__value ${discountAmount > 0 ? 'ticket-price-summary__value--struck' : ''}`}>
            {formatPrice(currentPrice)}
          </Text>
        </View>
        {discountAmount > 0 && (
          <View className='ticket-price-summary__row'>
            <Text className='ticket-price-summary__label'>新人优惠</Text>
            <Text className='ticket-price-summary__value ticket-price-summary__value--discount'>
              -{formatPrice(discountAmount)}
            </Text>
          </View>
        )}
        <View className='ticket-price-summary__row ticket-price-summary__row--total'>
          <Text className='ticket-price-summary__label'>实付金额</Text>
          {/* slice(1) strips the ¥ from formatPrice — hanging-¥ hero numeral
              pairs with the coupon stub (2026-10-29). */}
          <View className='ticket-price-summary__amount'>
            <Text className='ticket-price-summary__currency'>¥</Text>
            <Text className='ticket-price-summary__amount-num'>{formatPrice(finalPrice).slice(1)}</Text>
          </View>
        </View>
      </View>

      <XiaoyueCheckoutGuidance
        selectedPlan={selectedPlan}
        bestCoupon={bestCoupon}
        effectiveCouponCode={effectiveCouponCode}
        discountAmount={discountAmount}
        finalPrice={finalPrice}
      />
    </>
  )
}
