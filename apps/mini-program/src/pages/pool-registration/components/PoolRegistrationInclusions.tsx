import { Image, Text, View } from '@tarojs/components'
import { useState } from 'react'
import {
  POOL_INCLUSION_TILES,
  type PoolInclusionIcon,
  type PoolInclusionTileCopy,
  type PoolInclusionTileId,
} from '@shared/copy/poolRegistrationInclusionsCopy'
import JoyJoinIcon from '../../../components/ui/JoyJoinIcon'
import { useDeviceTier } from '../../../hooks/useDeviceTier'
import { localAsset } from '../../../lib/utils/cdnAssets'
import {
  VENUE_DEAL_FEE_BOUNDARY_LINE,
  VENUE_DEAL_LOCKED_HINT,
  VENUE_DEAL_PROMISE_TEASER,
  VENUE_DEAL_PROMISE_TITLE,
} from '@shared/copy/venueDealCopy'

/**
 * 费用包含 strip height budget: the page hides this whole section when the
 * window is shorter than this (px) — same collapseBelow convention as
 * ResponsiveSpacer, so the strip never competes with the footer CTA on short
 * phones. The page owns the gate (it also gates the impression analytics).
 */
export const POOL_INCLUSIONS_COLLAPSE_BELOW_PX = 640

interface PoolRegistrationInclusionsProps {
  visible: boolean
  reduceMotion: boolean
  /** 服务端已证明池级保底；调用方必须同时满足独立 flag，不能只看候选门店 */
  dealPromise?: boolean
  /** 短屏仍保留真实保底承诺，但压缩垂直空间，订座 CTA 不被挤走 */
  compact?: boolean
  /**
   * Wave 3A (2026-12-04): rendered inside the Step 0 details disclosure.
   * The outer row owns the only toggle, so the tiles render without a second
   * summary row. Default false keeps the standalone contract unchanged.
   */
  embedded?: boolean
}

// Fallback glyph if a bundled Lovart WebP ever fails to load (packaging
// regression, corrupted file, etc.). Keeps the badge from looking empty while
// still following the no-inline-emoji rule via JoyJoinIcon.
const IMAGE_FALLBACK_GLYPHS: Record<
  PoolInclusionTileId,
  Extract<PoolInclusionIcon, { kind: 'glyph' }>
> = {
  icebreaker_hosting: { kind: 'glyph', emoji: '🎮', tier: 'category' },
  curated_tablemates: { kind: 'glyph', emoji: '🤝', tier: 'semantic' },
  smart_venue: { kind: 'glyph', emoji: '📍', tier: 'ui' },
  full_refund_guarantee: { kind: 'glyph', emoji: '🛡️', tier: 'ui' },
}

export function InclusionTileIcon({ tile, compact = false }: { tile: PoolInclusionTileCopy; compact?: boolean }) {
  // Icon swap point: Lovart art replaces the glyph entry in
  // packages/shared/src/copy/poolRegistrationInclusionsCopy.ts with
  // `{ kind: 'image', src, alt }` — no component change needed.
  const [imageFailed, setImageFailed] = useState(false)
  if (tile.icon.kind === 'image') {
    if (imageFailed) {
      // Degrade to a JoyJoinIcon glyph so the badge never looks empty.
      const fallback = IMAGE_FALLBACK_GLYPHS[tile.id]
      return (
        <JoyJoinIcon
          emoji={fallback.emoji}
          tier={fallback.tier}
          size={compact ? 28 : 36}
          className='pool-reg-inclusions__icon-glyph'
        />
      )
    }
    const src = tile.icon.src.startsWith('/assets/')
      ? localAsset(tile.icon.src)
      : tile.icon.src
    return (
      <Image
        className='pool-reg-inclusions__icon-image'
        src={src}
        mode='aspectFit'
        aria-label={tile.icon.alt}
        onError={() => setImageFailed(true)}
      />
    )
  }
  return (
    <JoyJoinIcon
      emoji={tile.icon.emoji}
      tier={tile.icon.tier}
      size={compact ? 28 : 36}
      className='pool-reg-inclusions__icon-glyph'
    />
  )
}

/**
 * PoolRegistrationInclusions — 费用包含 value strip for Step 0 (2026-08-31).
 *
 * A collapsed summary row (费用包含 · 场地 · 饮品 · 组织) mounted as a sibling
 * under the hero; tapping it expands the same 4 icon+label tiles inline (M8,
 * 2026-12-02). Copy lives in the shared copy layer; the page hides the section
 * on short viewports via POOL_INCLUSIONS_COLLAPSE_BELOW_PX.
 *
 * NOTE: no `import './PoolRegistrationInclusions.scss'` here — the SCSS is
 * @use'd by the page SCSS so its rules compile into the pool-registration
 * subpackage page WXSS (subpackage style-splitting gate).
 */
export default function PoolRegistrationInclusions({
  visible,
  reduceMotion,
  dealPromise = false,
  compact = false,
  embedded = false,
}: PoolRegistrationInclusionsProps) {
  const deviceTier = useDeviceTier()
  const staticRender = reduceMotion || deviceTier.isDegradation
  // M8 (2026-12-02): Step 0 keeps two beats — hero and the letter. The
  // four-tile strip used to sit open between them, so 費用包含 competed with
  // the emotional copy before the user had decided anything. It now opens
  // from one summary row; the tiles themselves are unchanged.
  const [expanded, setExpanded] = useState(false)

  const rootClasses = [
    'pool-reg-inclusions',
    visible ? 'pool-reg-inclusions--enter' : 'pool-reg-inclusions--hidden',
    staticRender ? 'pool-reg-inclusions--static' : '',
    dealPromise ? 'pool-reg-inclusions--with-deal' : '',
    compact ? 'pool-reg-inclusions--compact' : '',
    embedded ? 'pool-reg-inclusions--embedded' : '',
  ].filter(Boolean).join(' ')

  return (
    <View className={rootClasses} aria-label='费用包含'>
      {embedded ? null : (
        <View
          className='pool-reg-inclusions__summary'
          onClick={() => setExpanded((prev) => !prev)}
          hoverClass='pool-reg-inclusions__summary--active'
          role='button'
          aria-label={expanded ? '收起费用包含' : '查看费用包含'}
          aria-expanded={expanded}
        >
          <Text className='pool-reg-inclusions__summary-label'>费用包含</Text>
          <Text className='pool-reg-inclusions__summary-meta'>场地 · 饮品 · 组织</Text>
          <Text
            className={[
              'pool-reg-inclusions__summary-chevron',
              expanded ? 'pool-reg-inclusions__summary-chevron--open' : '',
            ].join(' ')}
            aria-hidden='true'
          >
            ›
          </Text>
        </View>
      )}
      {embedded || expanded ? (
        <>
          <View className='pool-reg-inclusions__grid'>
            {POOL_INCLUSION_TILES.map((tile) => (
              <View className='pool-reg-inclusions__tile' key={tile.id}>
                <View className='pool-reg-inclusions__icon-badge'>
                  <InclusionTileIcon tile={tile} compact={compact} />
                </View>
                <Text className='pool-reg-inclusions__title'>{tile.title}</Text>
                <Text className='pool-reg-inclusions__subtitle'>{tile.subtitle}</Text>
              </View>
            ))}
            {dealPromise ? (
              <View
                className='pool-reg-inclusions__tile pool-reg-inclusions__tile--deal'
                data-testid='pool-deal-promise-tile'
              >
                <View className='pool-reg-inclusions__icon-badge pool-reg-inclusions__icon-badge--deal'>
                  <JoyJoinIcon
                    emoji='🎫'
                    tier='ui'
                    size={compact ? 28 : 36}
                    className='pool-reg-inclusions__icon-glyph'
                  />
                </View>
                <Text className='pool-reg-inclusions__title'>{VENUE_DEAL_PROMISE_TITLE}</Text>
                <Text className='pool-reg-inclusions__subtitle'>{VENUE_DEAL_LOCKED_HINT}</Text>
              </View>
            ) : null}
          </View>
          {dealPromise ? (
            <View className='pool-reg-inclusions__deal-notes'>
              <Text className='pool-reg-inclusions__deal-teaser'>{VENUE_DEAL_PROMISE_TEASER}</Text>
              <Text className='pool-reg-inclusions__fee-boundary'>{VENUE_DEAL_FEE_BOUNDARY_LINE}</Text>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  )
}
