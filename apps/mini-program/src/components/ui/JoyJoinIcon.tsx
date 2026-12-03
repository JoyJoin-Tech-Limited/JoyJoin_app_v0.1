import { Image, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState, useCallback, useMemo } from 'react'
import {
  getIconMapping,
  getLocalIconAssetPath,
  CDN_ICON_TIERS,
  type IconMapping,
  type IconTier,
} from '@joyjoin/shared/iconSystem'
import { cdnAsset, localAsset } from '../../lib/utils/cdnAssets'
import { logError, logWarn } from '../../lib/utils/logger'
import { getSystemReducedMotionCompat, getWindowInfoCompat } from '../../lib/utils/systemInfo'

interface JoyJoinIconProps {
  /** Legacy glyph API. Prefer `name` for functional icons (S2, 2026-12-02). */
  emoji?: string
  /** Semantic API: one functional family, no platform emoji in new work. */
  name?: SemanticIconName
  size?: number
  tier?: IconTier
  className?: string
  style?: React.CSSProperties
  /**
   * Whether to lazy-load the image. When omitted, CDN icons lazy-load and
   * local bundled icons load eagerly to avoid emoji fallback in subpackages.
   */
  lazyLoad?: boolean
}

/**
 * S2 2026-12-02: semantic names map onto the existing proprietary asset
 * registry. New functional icons must use `name`; `emoji` remains only as the
 * legacy migration path. Celebration emoji are allowed as decorative copy.
 */
export type SemanticIconName =
  | 'calendar'
  | 'location'
  | 'people'
  | 'chart'
  | 'check'
  | 'bell'
  | 'clipboard'
  | 'search'
  | 'compass'
  | 'shield'
  | 'sparkles'

const SEMANTIC_ICON_GLYPHS: Record<SemanticIconName, string> = {
  calendar: '📅',
  location: '📍',
  people: '👥',
  chart: '📊',
  check: '✓',
  bell: '🔔',
  clipboard: '📋',
  search: '🔍',
  compass: '🧭',
  shield: '🛡️',
  sparkles: '✨',
}

/**
 * JoyJoinIcon — Universal proprietary icon renderer.
 *
 * Looks up the emoji in the centralized mapping registry and renders
 * the matching proprietary icon. If no mapping exists or the image
 * fails to load, falls back gracefully to native emoji text rendering.
 *
 * WeChat mini-program automatically picks @2x/@3x variants when the
 * src does NOT already contain a density suffix. Hardcoding @3x causes
 * the runtime to try `asset@3x@3x.webp`, a 404. Always request the
 * bare 1x filename.
 *
 * @see AGENTS.md §4 — "WeChat @3x image pitfall"
 */
function getReducedMotion(): boolean {
  try {
    return getSystemReducedMotionCompat()
  } catch {
    return false
  }
}

const REDUCED_MOTION = getReducedMotion()

export default function JoyJoinIcon({
  emoji: emojiProp,
  name,
  size,
  tier,
  className = '',
  style = {},
  lazyLoad: lazyLoadProp,
}: JoyJoinIconProps) {
  const emoji = name ? SEMANTIC_ICON_GLYPHS[name] : emojiProp ?? ''
  const mapping: IconMapping | undefined = getIconMapping(emoji, tier)
  // Local bundled icons are small and should render immediately, especially in
  // subpackage pages where WeChat's lazy-load can fail and fall back to emoji.
  // CDN icons are larger and benefit from lazy-loading.
  const isCdnTier = mapping ? CDN_ICON_TIERS.has(mapping.tier) : false
  const lazyLoad = lazyLoadProp ?? isCdnTier
  const [hasError, setHasError] = useState(false)
  const [triedCdn, setTriedCdn] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const handleLoad = useCallback(() => {
    setLoaded(true)
  }, [])

  const resolvedAsset = useMemo(() => {
    if (!mapping) return { local: '', cdn: '', isCdnTier: false, error: null as unknown }

    try {
      const assetPath = getLocalIconAssetPath(mapping.assetKey, mapping.tier, 1)
      const tierIsCdn = CDN_ICON_TIERS.has(mapping.tier)
      return {
        local: tierIsCdn ? cdnAsset(assetPath) : localAsset(assetPath),
        cdn: cdnAsset(assetPath),
        isCdnTier: tierIsCdn,
        error: null as unknown,
      }
    } catch (error) {
      return { local: '', cdn: '', isCdnTier: false, error }
    }
  }, [mapping])

  // Active src: local bundle first; on error fall back to CDN. WeChat's upload
  // unused-file filter can strip bundled assets referenced via dynamic paths,
  // so we mirror HeroPromoBanner's local→CDN fallback before giving up to emoji.
  const activeSrc = triedCdn ? resolvedAsset.cdn : resolvedAsset.local

  const handleError = useCallback(() => {
    if (!mapping) return
    // First failure on a non-CDN tier: retry from CDN before giving up to emoji
    // (the bundled local copy may have been stripped at upload).
    if (!triedCdn && !resolvedAsset.isCdnTier && resolvedAsset.cdn) {
      setTriedCdn(true)
      setLoaded(false)
      return
    }
    logError('[JoyJoinIcon] Asset failed to load, falling back to emoji', {
      emoji,
      tier,
      assetKey: mapping.assetKey,
      src: triedCdn ? resolvedAsset.cdn : resolvedAsset.local,
    })
    setHasError(true)
  }, [emoji, mapping, tier, triedCdn, resolvedAsset.isCdnTier, resolvedAsset.cdn, resolvedAsset.local])

  const transition = useMemo(() => {
    if (REDUCED_MOTION) return 'none'
    return 'opacity 200ms ease-out, transform 300ms cubic-bezier(0.22, 1, 0.36, 1)'
  }, [])

  if (!mapping) {
    logWarn('[JoyJoinIcon] No icon mapping found for emoji', { emoji, tier })
    return (
      <Text className={className} style={style}>
        {emoji}
      </Text>
    )
  }

  const displaySize = size ?? mapping.size
  // H5's style parser silently drops inline rpx (AGENTS.md §3), collapsing the
  // image to taro-image's 320×240 default. Emit computed px instead —
  // px = rpx × windowWidth / 750 is pixel-identical on WeChat native at any
  // device width. Follows the repo convention (getWindowInfoCompat, fresh
  // read — window metrics are intentionally not memoized; see systemInfo.ts).
  const windowWidth = getWindowInfoCompat().windowWidth || 375
  const sizeStr = `${Math.round((displaySize * windowWidth) / 750)}px`

  if (resolvedAsset.error) {
    logError('[JoyJoinIcon] Asset path resolution failed, falling back to emoji', {
      emoji,
      tier,
      assetKey: mapping.assetKey,
      error: resolvedAsset.error instanceof Error
        ? resolvedAsset.error.message
        : String(resolvedAsset.error),
    })
    return (
      <Text
        className={`${className} ${!loaded ? 'jj-icon-loading' : ''}`}
        style={{ fontSize: sizeStr, lineHeight: sizeStr, ...style }}
      >
        {mapping.fallbackEmoji}
      </Text>
    )
  }

  if (hasError) {
    return (
      <Text
        className={`${className} ${!loaded ? 'jj-icon-loading' : ''}`}
        style={{ fontSize: sizeStr, lineHeight: sizeStr, ...style }}
      >
        {mapping.fallbackEmoji}
      </Text>
    )
  }

  return (
    <Image
      className={className}
      src={activeSrc}
      style={{
        width: sizeStr,
        height: sizeStr,
        opacity: loaded ? 1 : 0,
        transform: loaded ? 'scale(1)' : 'scale(0.85)',
        transition,
        // Loading placeholder is FULLY TRANSPARENT (icebreaker-uiux-wave1
        // AC-11): the old tint/4% block read as an unexplained white patch on
        // warm floors. The icon simply fades/scales in once decoded.
        backgroundColor: 'transparent',
        ...style,
      }}
      mode='aspectFit'
      lazyLoad={lazyLoad}
      onLoad={handleLoad}
      onError={handleError}
    />
  )
}
