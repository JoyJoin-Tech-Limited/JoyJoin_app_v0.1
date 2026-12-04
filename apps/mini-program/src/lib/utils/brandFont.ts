import Taro from '@tarojs/taro'

import { cdnAsset } from './cdnAssets'
import { logInfo, logWarn } from './logger'

/**
 * Must match `$font-cn-display` family names in `styles/_variables.scss`.
 *
 * Two-tier loading:
 *   1. Minimal subset (66KB; source file kept for CDN upload) — instant display on landing + onboarding.
 *   2. Full font (~800KB, CDN) — loads in background under a DISTINCT family
 *      name; the font stack prefers it per-glyph once ready.
 *
 * The "full" file is a copy-derived glyph subset (every CJK char scanned from
 * `apps/mini-program/src` + `packages/shared/src`), not the GB2312 master.
 * Regenerate it with `npm run subset:brand-font -- --aggressive` whenever copy
 * changes: a missing glyph falls back to PingFang mid-string and reads as bold
 * under heavy weights (the 2026-12-03 「凝」 incident).
 */
export const BRAND_DISPLAY_FONT_FAMILY = 'AlimamaFangYuanTiVF'

/**
 * The full font registers under a DISTINCT family name. WeChat does not
 * reliably apply a second loadFontFace that re-uses the minimal subset's
 * family, so glyphs outside the minimal subset kept falling back to PingFang
 * mid-string (the "irregular bold" bug, 2026-10-05). With its own family,
 * `$font-cn-display` lists the full family first and standard per-glyph
 * fallback deterministically prefers it once loaded.
 */
export const BRAND_DISPLAY_FONT_FULL_FAMILY = 'AlimamaFangYuanTiVF-Full'

// Minimal subset — only characters needed for landing + onboarding.
// Served from CDN because WeChat loadFontFace does not accept bundled root-relative paths.
const BRAND_FONT_MINIMAL_PATH = cdnAsset('/assets/fonts/Alimama/AlimamaFangYuanTiVF-Thin-minimal.woff2')

// Full font — copy-derived glyph subset from CDN (all current UI copy, ~800KB).
// The CDN serves this path with `immutable` for a year, so BUMP THE `v` TOKEN
// every time the woff2 is regenerated and uploaded, or cached devices keep the
// old subset and newly added characters keep falling back to PingFang.
const BRAND_FONT_FULL_PATH = cdnAsset('/assets/fonts/Alimama/AlimamaFangYuanTiVF-Thin.woff2') + '?v=20261203'

let minimalFontLoaded = false
let fullFontLoaded = false
let englishFontLoaded = false

/**
 * Must match `$font-en-brand` first family name in `styles/_variables.scss`.
 * Quicksand is 14KB (Latin-subset WOFF2) — bundled locally for instant load.
 */
export const EN_BRAND_FONT_FAMILY = 'Quicksand'

const EN_BRAND_FONT_SOURCE_PATH = cdnAsset('/assets/fonts/Quicksand/Quicksand-VariableFont_wght.woff2')

/**
 * Load the minimal Alimama subset (66KB).
 * Call this immediately on app launch / landing page mount for instant brand text.
 */
export function loadBrandDisplayFontMinimal(): void {
  if (process.env.TARO_ENV === 'rn' || minimalFontLoaded) {
    return
  }

  minimalFontLoaded = true
  const source = `url("${BRAND_FONT_MINIMAL_PATH}")`

  void Taro.loadFontFace({
    family: BRAND_DISPLAY_FONT_FAMILY,
    global: true,
    source,
  })
    .then(() => {
      logInfo('Brand display font (minimal) loaded', { family: BRAND_DISPLAY_FONT_FAMILY })
    })
    .catch((err: unknown) => {
      minimalFontLoaded = false
      logWarn('Brand display font (minimal) failed', { family: BRAND_DISPLAY_FONT_FAMILY, err })
    })
}

/**
 * Load the full Alimama font (~800KB, CDN) in background.
 * Overrides the minimal subset when ready — transparent to the user.
 */
export function loadBrandDisplayFontFull(): void {
  if (process.env.TARO_ENV === 'rn' || fullFontLoaded) {
    return
  }

  fullFontLoaded = true
  const source = `url("${BRAND_FONT_FULL_PATH}")`

  void Taro.loadFontFace({
    family: BRAND_DISPLAY_FONT_FULL_FAMILY,
    global: true,
    source,
  })
    .then(() => {
      logInfo('Brand display font (full) loaded', { family: BRAND_DISPLAY_FONT_FULL_FAMILY })
    })
    .catch((err: unknown) => {
      fullFontLoaded = false
      logWarn('Brand display font (full) failed', { family: BRAND_DISPLAY_FONT_FULL_FAMILY, err })
    })
}

/**
 * Load Quicksand for English wordmarks and branded numerals. Falls back via `$font-en-brand`.
 */
export function loadEnglishBrandFont(): void {
  if (process.env.TARO_ENV === 'rn' || englishFontLoaded) {
    return
  }

  englishFontLoaded = true
  const source = `url("${EN_BRAND_FONT_SOURCE_PATH}")`

  void Taro.loadFontFace({
    family: EN_BRAND_FONT_FAMILY,
    global: true,
    source,
  })
    .then(() => {
      logInfo('English brand font loaded', { family: EN_BRAND_FONT_FAMILY })
    })
    .catch((err: unknown) => {
      englishFontLoaded = false
      logWarn('English brand font failed to load; falling back to system stack', {
        family: EN_BRAND_FONT_FAMILY,
        err,
      })
    })
}

/**
 * Two-tier font loading:
 *   1. Minimal subset instantly (family `AlimamaFangYuanTiVF`).
 *   2. Full font starts immediately too (family `AlimamaFangYuanTiVF-Full`) —
 *      the 236-glyph minimal subset cannot cover dynamic titles, and delaying
 *      the complete set exposes mid-string fallback;
 *      `$font-cn-display` prefers the complete family per glyph once ready.
 *
 * Call this on app launch and on every early-stage screen mount.
 * The module-level guards prevent redundant `loadFontFace` calls.
 */
export function loadBrandDisplayFont(): void {
  loadBrandDisplayFontMinimal()
  loadBrandDisplayFontFull()
}

/**
 * Convenience: load both Chinese display and English brand fonts.
 */
export function loadBrandFonts(): void {
  loadBrandDisplayFont()
  loadEnglishBrandFont()
}
