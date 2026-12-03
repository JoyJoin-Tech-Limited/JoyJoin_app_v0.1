import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import React from 'react'
import {
  ARCHETYPE_FAMILY_COLORS,
  ARCHETYPE_FAMILY_GRADIENTS,
  BRAND_PRIMARY_HEX,
  getContrastSafeArchetypeColor,
} from '@shared/archetypeColors'
import type { EventPoolSummary } from '@shared/api'
import Card from '../ui/Card'
import ParticipantPresenceStrip from './ParticipantPresenceStrip'
import CompatibilityIndicator from './CompatibilityIndicator'
import { formatDateTimeParts } from '../../lib/matching/groupDisplay'
import {
  getCtaLabel,
  getHeroMessage,
} from '../../lib/utils/discoverNarrativeCopy'
import { discoverAnalytics } from '../../lib/analytics/discoverAnalytics'
import { useDeviceTier } from '../../hooks/useDeviceTier'
import { getSystemReducedMotion } from '../../lib/utils/accessibility'

// ─── Constants ─────────────────────────────────────────────────

const CTA_PULSE_SHOWN_KEY = 'jj_oracle_cta_pulse_shown'
const CARD_VARIANT = 'oracle_v1'

const URGENT_HOURS = 24
const CRITICAL_HOURS = 6
/** Cap the displayed participant count to keep the pill width predictable. */
const CORNER_STAT_CAP = 999

// S1 2026-12-02: one action colour. Mirrors `$color-action` ($color-primary-dark)
// in `_variables.scss`; primary purple #8B5CF6 leaves white CTA text at 4.2:1.
const CTA_FILL_HEX = '#7C3AED'

const FALLBACK_COLOR = BRAND_PRIMARY_HEX

const EVENT_TYPE_LABELS: Record<string, string> = {
  '饭局': '饭局', '酒局': '酒局', '其他': '其他',
  dinner: '饭局', dining: '饭局', drinks: '酒局', bar: '酒局', other: '其他',
}

/** Event-type-aware social copy for the corner participant count. */
function getCornerStatLabel(eventType?: string): string {
  const label = EVENT_TYPE_LABELS[eventType ?? ''] ?? '其他'
  if (label === '饭局') return '人入座中'
  if (label === '酒局') return '人已入席'
  return '位伙伴已加入'
}

// ─── Helpers ───────────────────────────────────────────────────

function getEventTypeLabel(eventType?: string): string {
  if (!eventType) return '其他'
  return EVENT_TYPE_LABELS[eventType] ?? '其他'
}

/** Render-safe alpha accessor — returns the rgba value from a hex for inline styles. */
function familyAlphaHex(hex: string, alphaHex: string): string {
  return hex.startsWith('#') ? hex + alphaHex : hex
}

interface OracleCardProps {
  pool: EventPoolSummary
  userArchetype: string | null
  index: number
  onTap: (pool: EventPoolSummary) => void
  /** Kill switch — when false renders a simplified card without interactivity. Default true. */
  enabled?: boolean
  /** Feature flag — when false hides the corner registration-count badge. Default true. */
  cornerStatEnabled?: boolean
}

export default React.memo(function OracleCard({
  pool,
  userArchetype,
  index,
  onTap,
  enabled = true,
  cornerStatEnabled = true,
}: OracleCardProps) {
  const { isDegradation } = useDeviceTier()
  const reduceMotion = React.useMemo(() => getSystemReducedMotion() || isDegradation, [isDegradation])

  // Track impression analytics for the corner stat once per mount.
  const hasTrackedCornerStatImpressionRef = React.useRef(false)
  React.useEffect(() => {
    if (hasTrackedCornerStatImpressionRef.current) return
    const count = pool.currentParticipants ?? pool.registrationCount ?? 0
    if (count > 0) {
      hasTrackedCornerStatImpressionRef.current = true
      discoverAnalytics.track('corner_badge_impression', pool.id, {
        cardVersion: CARD_VARIANT,
        cornerCount: count,
        isCapped: count >= CORNER_STAT_CAP,
        eventType: pool.eventType,
      })
    }
  }, [pool])

  // ── Derived pool state ───────────────────────────────────────

  const isEmptyPool = (pool.currentParticipants ?? pool.registrationCount ?? 0) === 0
  const accentFamily = isEmptyPool ? 'fire' : (pool.accentFamily ?? 'calm')
  const familyColor = ARCHETYPE_FAMILY_COLORS[accentFamily] ?? FALLBACK_COLOR
  const gradient = ARCHETYPE_FAMILY_GRADIENTS[accentFamily] ?? ARCHETYPE_FAMILY_GRADIENTS.calm

  const currentParticipants = pool.currentParticipants ?? pool.registrationCount ?? 0
  const maxParticipants = pool.maxParticipants
    ?? (typeof pool.spotsLeft === 'number' ? currentParticipants + Math.max(pool.spotsLeft, 0) : undefined)

  const isPoolFull = typeof maxParticipants === 'number' && maxParticipants > 0
    && currentParticipants >= maxParticipants

  const showCornerStat = cornerStatEnabled && !isPoolFull && currentParticipants > 0
  const cornerStatDisplayCount = Math.min(currentParticipants, CORNER_STAT_CAP)
  const cornerStatLabel = getCornerStatLabel(pool.eventType)
  const cornerStatColor = React.useMemo(() => {
    // Prefer a contrast-safe archetype color when we know the user's archetype.
    // Fall back to the card's family color, then brand primary.
    if (userArchetype) return getContrastSafeArchetypeColor(userArchetype)
    return ARCHETYPE_FAMILY_COLORS[accentFamily] ?? FALLBACK_COLOR
  }, [userArchetype, accentFamily])

  // ── Memoised chemistry share ─────────────────────────────────
  const highChemistryCount = pool.highChemistryCount ?? 0

  const highChemistryShare = React.useMemo(() => {
    const total = pool.registrationCount ?? 0
    if (total === 0) return 0
    return Math.min(100, Math.round((highChemistryCount / total) * 100))
  }, [pool.registrationCount, highChemistryCount])

  // ── Handlers ─────────────────────────────────────────────────

  const handleTap = React.useCallback(() => {
    if (!enabled || isPoolFull) return
    discoverAnalytics.track('pool_card_tap', pool.id, {
      cardVersion: CARD_VARIANT,
      accentFamily,
      highChemistryShare: highChemistryCount,
      hasCornerCount: showCornerStat,
      cornerCount: currentParticipants,
    })
    try {
      if (Taro.vibrateShort) Taro.vibrateShort({ type: 'light' })
    } catch { /* haptic is decorative */ }
    onTap(pool)
  }, [pool, accentFamily, highChemistryCount, showCornerStat, currentParticipants, onTap, enabled, isPoolFull])

  // ── Corner-stat live-update tracking ─────────────────────────

  const prevCountRef = React.useRef(currentParticipants)
  React.useEffect(() => {
    if (currentParticipants === prevCountRef.current) return
    const prev = prevCountRef.current
    prevCountRef.current = currentParticipants
    if (currentParticipants > 0 && prev > 0) {
      discoverAnalytics.track('corner_badge_live_update', pool.id, {
        previousCount: prev,
        newCount: currentParticipants,
        delta: currentParticipants - prev,
      })
    }
  }, [currentParticipants, pool.id])

  // ── Once-per-session CTA pulse (ref init, no render mutation) ──

  const pulseInitRef = React.useRef<boolean | null>(null)
  if (pulseInitRef.current === null) {
    pulseInitRef.current = false
    if (index === 0) {
      try {
        if (!Taro.getStorageSync(CTA_PULSE_SHOWN_KEY)) {
          Taro.setStorageSync(CTA_PULSE_SHOWN_KEY, '1')
          pulseInitRef.current = true
        }
      } catch { /* sync storage failure is non-critical */ }
    }
  }
  const shouldPulseCta = pulseInitRef.current && !isPoolFull

  // ── Memoised copy — only recompute when pool data changes ────

  const copyRef = React.useMemo(() => {
    // Defensive fallback for the skeleton path; the actual render uses this
    // only when hasEssentialData is true.
    if (!pool.id || pool.title == null) {
      return {
        heroMessage: '',
        cta: { primary: '去看看' },
        dateTime: { date: '', time: '' },
      }
    }
    return {
      heroMessage: getHeroMessage(pool, userArchetype),
      cta: getCtaLabel(pool),
      dateTime: formatDateTimeParts(pool.dateTime),
    }
  }, [pool, userArchetype])

  // Skeleton fallback — mirrors the status-rail footprint so the header does
  // not pop in abruptly when data hydrates.

  const hasEssentialData = pool.id && pool.title != null
  if (!hasEssentialData || !enabled) {
    return (
      <Card className='oracle-card oracle-card--skeleton'>
        <View className='oracle-card__status-rail'>
          <View className='oracle-card__skeleton-line oracle-card__skeleton-line--status-chip' />
        </View>
        <View className='oracle-card__skeleton-line oracle-card__skeleton-line--hero' />
        <View className='oracle-card__skeleton-line oracle-card__skeleton-line--meta' />
        <View className='oracle-card__skeleton-line oracle-card__skeleton-line--cta' />
      </Card>
    )
  }

  const { heroMessage, cta, dateTime: { date: dateLabel, time: timeLabel } } = copyRef

  // ── L2 Topline ───────────────────────────────────────────────

  const hoursLeft = pool.hoursUntilDeadline ?? 0
  const isUrgent = hoursLeft > 0 && hoursLeft <= URGENT_HOURS
  const isCritical = hoursLeft > 0 && hoursLeft <= CRITICAL_HOURS

  const countdownLabel = hoursLeft <= 0
    ? '即将截止'
    : hoursLeft < URGENT_HOURS
      ? `${Math.ceil(hoursLeft)} 小时后截止`
      : hoursLeft < 72
        ? `${Math.floor(hoursLeft / 24)} 天后截止`
        : null

  // ── Action ───────────────────────────────────────────────────

  const ctaLabel = isPoolFull ? '下次早点来' : cta.primary
  const animDelay = index < 6 ? String(Math.min(index, 4) * 60) + 'ms' : undefined

  // ── Render ───────────────────────────────────────────────────

  const cardClass = [
    'oracle-card',
    `oracle-card--accent-${accentFamily}`,
    isPoolFull ? 'oracle-card--full' : '',
    isDegradation ? 'oracle-card--low-end' : '',
  ].filter(Boolean).join(' ')

  const eventTypeLabel = getEventTypeLabel(pool.eventType)
  const rawTitleLabel = (pool.title || '悦聚活动').trim()
  // Pool titles usually read `主题 · 区域`. Split them so the area is stated
  // once (in the where-line) instead of appearing in both the title and the
  // location run — the same duplication fixed on the Footprint card.
  const titleAreaMatch = rawTitleLabel.match(/^(.*)\s*·\s*(.+)$/)
  const titleLabel = titleAreaMatch ? titleAreaMatch[1] : rawTitleLabel
  const areaLabel = titleAreaMatch?.[2] || pool.district || ''
  const shouldShowTitle = titleLabel !== eventTypeLabel
  const cardAriaLabel = `${dateLabel} ${timeLabel} ${eventTypeLabel}${pool.city ? ' ' + pool.city : ''}${isPoolFull ? '，已满员' : currentParticipants > 0 ? `，已有 ${cornerStatDisplayCount}${currentParticipants >= CORNER_STAT_CAP ? ' 多位' : ' 人'}报名` : ''}，${heroMessage}`

  return (
    <Card
      className={cardClass}
      hoverClass={isPoolFull ? '' : 'oracle-card--hover'}
      role='button'
      aria-label={cardAriaLabel}
      aria-disabled={isPoolFull}
      style={{
        animationDelay: isDegradation ? undefined : animDelay,
        background: gradient,
        boxShadow: `0 8rpx 32rpx ${familyAlphaHex(familyColor, '1A')}`,
      }}
      onClick={handleTap}
    >
      {/* One status line: who is already in, and when it closes. */}
      {(showCornerStat || isPoolFull || (!isPoolFull && countdownLabel)) && (
        <View
          className='oracle-card__status-rail'
          style={{ animationDelay: isDegradation ? undefined : animDelay }}
        >
          <View className='oracle-card__status-chip'>
            {showCornerStat && (
              <View className='oracle-card__status-count'>
                <Text
                  className='oracle-card__status-count-number'
                  style={{ color: cornerStatColor }}
                >
                  {String(cornerStatDisplayCount)}{currentParticipants >= CORNER_STAT_CAP ? '+' : ''}
                </Text>
                <Text className='oracle-card__status-count-label'>{cornerStatLabel}</Text>
              </View>
            )}
            {showCornerStat && !isPoolFull && countdownLabel && (
              <Text className='oracle-card__status-sep' aria-hidden='true'>·</Text>
            )}
            {!isPoolFull && countdownLabel && (
              <Text
                className={`oracle-card__status-deadline${isUrgent ? ' oracle-card__status-deadline--urgent' : ''}${isCritical ? ' oracle-card__status-deadline--critical' : ''}`}
              >
                {countdownLabel}
              </Text>
            )}
            {isPoolFull && (
              <Text className='oracle-card__status-deadline'>已满员</Text>
            )}
          </View>
        </View>
      )}

      {/* Emotional hook + one chemistry number */}
      <View className='oracle-card__hero'>
        <View className='oracle-card__hero-text'>
          <Text className='oracle-card__hero-message'>{heroMessage}</Text>
          {highChemistryShare > 0 && (
            <CompatibilityIndicator score={highChemistryShare} family={accentFamily} />
          )}
        </View>
      </View>

      {/* L3 Decision Facts */}
      <View className='oracle-card__facts'>
        <View className='oracle-card__fact-when-row'>
          <Text className='oracle-card__fact-when'>{dateLabel}</Text>
          {timeLabel && (
            <Text className='oracle-card__fact-time'>{timeLabel}</Text>
          )}
        </View>
        <Text className='oracle-card__fact-what-where'>
          <Text className='oracle-card__fact-type'>{eventTypeLabel}</Text>
          {pool.city && (
            <Text className='oracle-card__fact-location'>
              {'  ·  '}{pool.city}{areaLabel ? ` ${areaLabel}` : ''}
            </Text>
          )}
        </Text>
      </View>

      {/* L4 Title */}
      {shouldShowTitle && (
        <View className='oracle-card__meta'>
          <Text className='oracle-card__title'>{titleLabel}</Text>
        </View>
      )}

      {/* Action: presence strip + one CTA */}
      <View className='oracle-card__footer'>
        <View className='oracle-card__people-row'>
          <ParticipantPresenceStrip
            pool={pool}
            userArchetype={userArchetype}
            accentColor={familyColor}
            index={index}
            maxParticipants={maxParticipants}
            showCount={false}
          />
        </View>

        <View
          className={`oracle-card__cta${shouldPulseCta ? ' oracle-card__cta--pulse' : ''}`}
          style={{ backgroundColor: CTA_FILL_HEX }}
          hoverClass={isPoolFull ? '' : 'oracle-card__cta--hover'}
        >
          {/* P2 2026-12-03: no nested role=button — the Card is the interactive
              surface and carries the accessible label for this action. */}
          <Text className='oracle-card__cta-text'>{ctaLabel}</Text>
        </View>
      </View>
    </Card>
  )
})
