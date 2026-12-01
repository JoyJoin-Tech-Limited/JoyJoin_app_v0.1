import { localAsset } from './cdnAssets'

/**
 * Attribute icons for the in-app 专属卡片.
 *
 * Source art: Lovart 4×3 grid at
 * `apps/mini-program/assets-source/lovart/rpg card icons/RPG card icons.png`,
 * cropped by `apps/mini-program/scripts/crop-attribute-icon-grid.mjs`.
 *
 * Bundle placement: the personality results page is the only consumer, so the
 * 256px WebP set lives inside the onboarding subpackage
 * (`src/pages/onboarding/assets/icons/attribute/`) instead of the main package.
 * Poster canvas stays on the vector `drawAttributeGlyph` family — at 21–33px
 * the raster detail smears, and canvas needs a network URL anyway.
 */
const ATTRIBUTE_ICON_SLUGS: Record<string, string> = {
  连接: 'connection',
  热情: 'passion',
  探索: 'exploration',
  共情: 'empathy',
  洞察: 'insight',
  调和: 'harmony',
  鼓舞: 'inspiration',
  暖意: 'warmth',
  安定: 'stability',
  真知: 'truth',
  灵感: 'creativity',
  陪伴: 'companionship',
}

/** `attribute` arrives as "🕸️ 连接" — keep only the Chinese name. */
export function normalizeAttributeName(attribute?: string | null): string {
  return (attribute ?? '').replace(/[^\u4e00-\u9fa5]/g, '')
}

/** Bundled icon path for an attribute label, or `undefined` when unmapped. */
export function getAttributeIconPath(attribute?: string | null): string | undefined {
  const slug = ATTRIBUTE_ICON_SLUGS[normalizeAttributeName(attribute)]
  return slug ? localAsset(`/pages/onboarding/assets/icons/attribute/${slug}.webp`) : undefined
}
