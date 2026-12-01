import Taro from '@tarojs/taro'
import { CANVAS_PALETTE as PALETTE } from '@shared/personality/canvasPalette'
import { logInfo, logWarn } from '../../../../lib/utils/logger'
import {
  toCanvasRGBA,
  resolveImagePath as resolveImagePathShared,
  clampPercent,
  createMetallicGold,
  drawRoundedRect,
  fillRoundedRect,
  strokeRoundedRect,
  clipRoundedRect,
  drawBadge,
  splitText,
  exportCanvasWithRetry,
} from '../../../../lib/utils/canvasHelpers'
import { getWindowInfoCompat } from '../../../../lib/utils/systemInfo'

// ── Canvas dimensions ─────────────────────────────────────────────
const POSTER_WIDTH = 1080
const POSTER_HEIGHT = 1560

// ── Card geometry ─────────────────────────────────────────────────
const OUTER_MARGIN = 28
const CARD_RADIUS = 40
const CARD_X = OUTER_MARGIN
const CARD_Y = OUTER_MARGIN
const CARD_WIDTH = POSTER_WIDTH - OUTER_MARGIN * 2
const CARD_HEIGHT = POSTER_HEIGHT - OUTER_MARGIN * 2
const CARD_RIGHT = CARD_X + CARD_WIDTH
const CARD_BOTTOM = CARD_Y + CARD_HEIGHT

// Single outer-content grid line (left edge of all major blocks)
const LEFT_EDGE = 72
const RIGHT_EDGE = CARD_RIGHT - 72
const CONTENT_WIDTH = RIGHT_EDGE - LEFT_EDGE

// ── Layout rhythm (2026-12-01 gamified card v2 — chrome → identity →
//    stat HUD → compatibility strip → skill loadout → edition rule →
//    friend CTA band → footer. All values on the 4px grid; missing zones
//    collapse sequentially rather than leaving empty slots.) ──
const CHROME_Y = 80
const CHROME_HEIGHT = 44

const PORTRAIT_X = 88
const PORTRAIT_Y = 164
const PORTRAIT_SIZE = 300

const HERO_TEXT_X = 432
const HERO_EYEBROW_Y = 188
const HERO_NAME_Y = 216
const HERO_NAME_SIZE = 64
const HERO_TAGLINE_Y = 300
const HERO_TAGLINE_LINE_HEIGHT = 44
const HERO_CLASS_Y = 396

const STAT_HUD_Y = 484
const STAT_HUD_HEIGHT = 132
const STAT_HUD_RADIUS = 28
const STAT_HUD_GAP = 32

const COMPAT_STRIP_Y = 648
const COMPAT_STRIP_HEIGHT = 64
const COMPAT_STRIP_GAP = 32

const SKILL_Y = 744
const SKILL_CARD_HEIGHT = 252
const SKILL_CARD_RADIUS = 28
const SKILL_CARD_GAP = 16
const SKILL_CARD_GAP_AFTER = 28

const EDITION_RULE_Y = 1024
const EDITION_RULE_HEIGHT = 48
const EDITION_RULE_GAP = 36

const CTA_BAND_Y = 1108
const CTA_BAND_HEIGHT = 232
const CTA_BAND_RADIUS = 28
const CTA_QR_CHIP_SIZE = 168
const CTA_QR_INSET = 14

const FOOTER_DIVIDER_Y = 1372
const FOOTER_SHARELINE_Y = 1404
const FOOTER_LOCKUP_Y = 1448

// ── Inline color tokens (to promote to CANVAS_PALETTE when convenient) ─
const COLOR_ENERGY_AMBER = '#fbbf24'
const COLOR_ENERGY_DEEP = '#d97706'
const COLOR_RANK_LEFT_BG = 'rgba(255, 255, 255, 0.92)'
const COLOR_RANK_LEFT_BORDER = 'rgba(139, 92, 246, 0.15)'
const COLOR_RANK_RIGHT_BG = 'rgba(255, 248, 214, 0.94)'
const COLOR_RANK_RIGHT_BORDER = 'rgba(180, 140, 40, 0.15)'
const COLOR_RANK_RIGHT_TEXT = '#7a5a09'
const COLOR_BRAND_PURPLE = '#8b5cf6'
const COLOR_CTA_TEXT = '#fff7d6'
const COLOR_CTA_TEXT_SOFT = 'rgba(255, 247, 214, 0.85)'
const COLOR_CTA_DECOR = 'rgba(255, 255, 255, 0.09)'
/** In-app card gradient middle stop (FinalStage CARD_GRADIENT_MID). */
const CARD_GRADIENT_MID = '#fff8ee'
const CARD_GRADIENT_END = 'rgba(255, 255, 255, 0.98)'

export const PERSONALITY_SHARE_POSTER_CANVAS_ID = 'personality-share-poster-canvas'

export interface PersonalitySharePosterInput {
  archetype: string
  tagline: string
  shareLine: string
  accentColor: string
  accentSoft: string
  archetypeAsset: string
  archetypeAssetPng: string
  preResolvedImagePath?: string
  /** Dark typicality chip text (e.g. 典型夸夸仓鼠) — the in-app card's top badge. */
  confidenceLabel?: string
  /** Elemental attribute (e.g. 连接), already stripped of its emoji prefix. */
  attributeLabel?: string
  /** Collectible class title (e.g. 人脉架构师). */
  cardTitle?: string
  activeSkillTitle: string
  activeSkillEffect: string
  activeSkillCost?: number
  passiveSkillTitle: string
  passiveSkillEffect: string
  passiveSkillCost?: number
  energyLevel?: number
  archetypeRank?: number
  /** Compatibility strip from the assessment's top archetype matches. */
  compatibleMatches?: Array<{ name: string; score: number }>
  /**
   * Local temp path of the referral-attributed mini-program code (server
   * route POST /api/personality/share-qrcode). When absent, the CTA band
   * renders a copy-only variant — never block poster generation on this.
   */
  qrCodeImagePath?: string
}

interface ImageDimensions {
  width: number
  height: number
}

/**
 * Resolve actual pixel dimensions of a local image path.
 * Falls back to a safe 3:4 portrait assumption if getImageInfo fails.
 */
async function resolveImageDimensions(imagePath: string | undefined): Promise<ImageDimensions> {
  if (!imagePath) return { width: 600, height: 800 }
  try {
    const info = await Taro.getImageInfo({ src: imagePath })
    if (info.width && info.height) return { width: info.width, height: info.height }
  } catch { /* fall back to default */ }
  return { width: 600, height: 800 }
}

/**
 * Create a holographic rainbow sheen gradient overlay.
 */
function createHolographicSheen(
  ctx: Taro.CanvasContext,
  x: number,
  y: number,
  width: number,
  height: number,
  opacity = 0.18,
): Taro.CanvasGradient {
  // A single diagonal light sweep, not a full-card wash (2026-10-14 review):
  // transparent edges → warm champagne/pink/lavender band → transparent. A
  // uniform tint reads as a stain on the warm card; a confined band reads as
  // light catching foil. Stays in the warm spectrum — turquoise over the
  // cream base renders green.
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height)
  const transparent = 'rgba(255, 255, 255, 0)'
  gradient.addColorStop(0, transparent)
  gradient.addColorStop(0.3, transparent)
  gradient.addColorStop(0.38, `rgba(255, 223, 186, ${opacity})`)
  gradient.addColorStop(0.45, `rgba(255, 200, 220, ${opacity})`)
  gradient.addColorStop(0.52, `rgba(230, 230, 250, ${opacity * 0.9})`)
  gradient.addColorStop(0.6, transparent)
  gradient.addColorStop(1, transparent)
  return gradient
}

/**
 * Draw foil sparkles — deliberate glints, not dust (2026-10-14 refinement):
 * most are very faint; a sparse set of 4-point star glints carries the foil
 * catch-light so the texture reads premium at a glance.
 */
function drawFoilSparkles(
  ctx: Taro.CanvasContext,
  x: number,
  y: number,
  width: number,
  height: number,
  seed = 42,
): void {
  ctx.save()
  let s = seed
  const rand = () => { s = (s * 16807 + 0) % 2147483647; return (s - 1) / 2147483646 }

  const sparkleCount = Math.floor((width * height) / 26000)
  for (let i = 0; i < sparkleCount; i++) {
    const sx = x + rand() * width
    const sy = y + rand() * height
    const isStar = rand() > 0.78
    const size = isStar ? 1.8 + rand() * 1.8 : 0.8 + rand() * 1.4
    const alpha = isStar ? 0.3 + rand() * 0.3 : 0.08 + rand() * 0.16

    ctx.beginPath()
    ctx.arc(sx, sy, size, 0, Math.PI * 2)
    ctx.setFillStyle(`rgba(255, 255, 255, ${alpha})`)
    ctx.fill()

    if (isStar) {
      ctx.beginPath()
      ctx.moveTo(sx - size * 2.6, sy)
      ctx.lineTo(sx + size * 2.6, sy)
      ctx.moveTo(sx, sy - size * 2.6)
      ctx.lineTo(sx, sy + size * 2.6)
      ctx.setStrokeStyle(`rgba(255, 248, 220, ${alpha * 0.6})`)
      ctx.setLineWidth(0.6)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/**
 * Draw the in-app card's corner light catches (2026-10-14 refinement):
 * a soft white glint top-right and a warm cream glow bottom-left, clipped to
 * the card. Radial gradients are wrapped fail-open — older base libraries
 * that lack createRadialGradient simply render no glint.
 */
function drawCornerShines(
  ctx: Taro.CanvasContext,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.save()
  drawRoundedRect(ctx, x, y, width, height, radius)
  ctx.clip()

  const drawGlow = (
    cx: number,
    cy: number,
    r: number,
    inner: string,
  ): void => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const glow = (ctx as any).createRadialGradient(cx, cy, 0, cx, cy, r)
      glow.addColorStop(0, inner)
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.setFillStyle(glow)
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    } catch {
      // No radial-gradient support — skip the glint (cosmetic only).
    }
  }

  drawGlow(x + width - 70, y + 56, 260, 'rgba(255, 255, 255, 0.5)')
  drawGlow(x + 64, y + height - 96, 230, 'rgba(255, 248, 220, 0.45)')

  ctx.restore()
}

/**
 * Draw a subtle vignette around the card edges for depth.
 */
function drawVignette(
  ctx: Taro.CanvasContext,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.save()
  drawRoundedRect(ctx, x, y, width, height, radius)
  ctx.clip()

  let vignette: Taro.CanvasGradient
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vignette = (ctx as any).createRadialGradient(
      x + width / 2, y + height / 2, Math.min(width, height) * 0.35,
      x + width / 2, y + height / 2, Math.min(width, height) * 0.75,
    )
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
    vignette.addColorStop(1, 'rgba(60, 30, 90, 0.06)')
  } catch {
    vignette = ctx.createLinearGradient(x, y + height, x + width, y)
    vignette.addColorStop(0, 'rgba(60, 30, 90, 0)')
    vignette.addColorStop(1, 'rgba(60, 30, 90, 0.04)')
  }

  ctx.setFillStyle(vignette)
  ctx.fillRect(x, y, width, height)
  ctx.restore()
}

/**
 * Draw center-aligned text with letter tracking (canvas has no
 * letter-spacing). Used for the edition stamp — tracked caps-style CJK is
 * the classic foil-press premium cue. Falls back to a single fillText for
 * empty strings.
 */
function drawTrackedText(
  ctx: Taro.CanvasContext,
  text: string,
  x: number,
  centerY: number,
  fontSize: number,
  color: string,
  tracking: number,
  align: 'center' | 'left' = 'center',
): void {
  const chars = Array.from(text)
  if (chars.length === 0) return
  ctx.save()
  ctx.setFontSize(fontSize)
  ctx.setFillStyle(color)
  ctx.setTextAlign('center')
  ctx.setTextBaseline('middle')
  const widths = chars.map((c) => ctx.measureText(c).width)
  const totalWidth = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1)
  let cursorX = align === 'center' ? x - totalWidth / 2 : x
  chars.forEach((c, i) => {
    const charCenter = cursorX + widths[i] / 2
    ctx.fillText(c, charCenter, centerY)
    cursorX += widths[i] + tracking
  })
  ctx.restore()
}

/** Return a trimmed, measured single line; ellipsis is preferable to clipping. */
function fitCanvasTextToWidth(
  ctx: Taro.CanvasContext,
  text: string,
  maxWidth: number,
  fontSize: number,
): string {
  const normalized = text.trim()
  if (!normalized || maxWidth <= 0) return ''
  ctx.save()
  ctx.setFontSize(fontSize)
  if (ctx.measureText(normalized).width <= maxWidth) {
    ctx.restore()
    return normalized
  }

  const chars = Array.from(normalized)
  let low = 0
  let high = chars.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    const candidate = `${chars.slice(0, mid).join('')}…`
    if (ctx.measureText(candidate).width <= maxWidth) low = mid
    else high = mid - 1
  }
  ctx.restore()
  return low > 0 ? `${chars.slice(0, low).join('')}…` : ''
}

/** Keep the shared wrapping contract, then measure every rendered line. */
function drawMeasuredTextBlock(
  ctx: Taro.CanvasContext,
  options: {
    text: string
    x: number
    y: number
    maxCharsPerLine: number
    maxLines: number
    maxWidth: number
    lineHeight: number
    fontSize: number
    color: string
    align?: 'left' | 'center' | 'right'
  },
): number {
  const lines = splitText(options.text, options.maxCharsPerLine, options.maxLines)
  ctx.save()
  ctx.setFillStyle(options.color)
  ctx.setTextAlign(options.align ?? 'left')
  ctx.setTextBaseline('top')
  lines.forEach((line, index) => {
    const fitted = fitCanvasTextToWidth(ctx, line, options.maxWidth, options.fontSize)
    if (fitted) ctx.fillText(fitted, options.x, options.y + index * options.lineHeight)
  })
  ctx.restore()
  return lines.length * options.lineHeight
}

/**
 * Friend-trigger CTA band — the acquisition layer of the poster. Solid brand
 * purple with decorative circles, a playful collection challenge on the left,
 * and the referral-attributed mini-program code in a white chip on the right.
 * Without a QR image (guests, flag off, WeChat failure) the band centers a
 * copy-only variant pointing at 微信搜索.
 */
function drawFriendCtaBand(
  ctx: Taro.CanvasContext,
  qrCodeImagePath?: string,
  bandY = CTA_BAND_Y,
): void {
  const bandX = LEFT_EDGE
  const bandW = CONTENT_WIDTH
  const bandH = CTA_BAND_HEIGHT
  const headline = '12 种聚会气场，你是哪一种？'

  const drawBandShell = (): void => {
    // Solid brand purple — the CTA is the only filled button shape on the
    // card. Gradients were purged from JoyJoin CTAs in 2026-05 (AI-slop cue).
    fillRoundedRect(ctx, bandX, bandY, bandW, bandH, CTA_BAND_RADIUS, COLOR_BRAND_PURPLE)
    strokeRoundedRect(ctx, bandX + 2, bandY + 2, bandW - 4, bandH - 4, CTA_BAND_RADIUS - 2, 'rgba(255, 255, 255, 0.22)', 2)

    // One quiet ornament circle — enough to break the flat field without
    // turning the CTA into a second illustration.
    ctx.save()
    clipRoundedRect(ctx, bandX, bandY, bandW, bandH, CTA_BAND_RADIUS)
    ctx.setFillStyle('rgba(255, 255, 255, 0.06)')
    ctx.beginPath()
    ctx.arc(bandX + bandW - 40, bandY + bandH - 10, 150, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const drawCopyOnly = (): void => {
    ctx.save()
    ctx.setFillStyle(COLOR_CTA_TEXT)
    ctx.setFontSize(34)
    ctx.setTextAlign('center')
    ctx.setTextBaseline('middle')
    ctx.fillText(headline, bandX + bandW / 2, bandY + 92)
    ctx.setFillStyle(COLOR_CTA_TEXT_SOFT)
    ctx.setFontSize(22)
    ctx.fillText('微信搜索「悦聚」小程序，3 分钟开测', bandX + bandW / 2, bandY + 150)
    ctx.restore()
  }

  drawBandShell()
  if (!qrCodeImagePath) {
    drawCopyOnly()
    return
  }

  const chipX = bandX + bandW - 32 - CTA_QR_CHIP_SIZE
  const chipY = bandY + (bandH - CTA_QR_CHIP_SIZE) / 2
  ctx.save()
  ctx.setShadow(0, 8, 24, 'rgba(46, 16, 101, 0.35)')
  fillRoundedRect(ctx, chipX, chipY, CTA_QR_CHIP_SIZE, CTA_QR_CHIP_SIZE, 24, PALETTE.white)
  ctx.restore()
  // Gold rim ties the code chip to the card's collectible frame.
  strokeRoundedRect(ctx, chipX, chipY, CTA_QR_CHIP_SIZE, CTA_QR_CHIP_SIZE, 24, 'rgba(245, 200, 107, 0.9)', 2)
  try {
    ctx.drawImage(
      qrCodeImagePath,
      chipX + CTA_QR_INSET,
      chipY + CTA_QR_INSET,
      CTA_QR_CHIP_SIZE - CTA_QR_INSET * 2,
      CTA_QR_CHIP_SIZE - CTA_QR_INSET * 2,
    )
  } catch {
    // CanvasContext queues commands; repaint the opaque band so no chip,
    // shadow, QR instruction, or reserved code well survives in the export.
    logWarn('[sharePoster] QR drawImage failed; repainting copy-only band')
    drawBandShell()
    drawCopyOnly()
    return
  }

  const textX = bandX + 48
  ctx.save()
  ctx.setFillStyle(COLOR_CTA_TEXT)
  ctx.setFontSize(32)
  ctx.setTextAlign('left')
  ctx.setTextBaseline('middle')
  ctx.fillText(headline, textX, bandY + 92)
  ctx.setFillStyle(COLOR_CTA_TEXT_SOFT)
  ctx.setFontSize(21)
  ctx.fillText('长按识别小程序码，3 分钟测出你的聚会气场', textX, bandY + 150)
  ctx.restore()
}

/**
 * Draw the page background, card shell (warm archetype-tinted gradient —
 * mirrors the in-app reveal card's `linear-gradient(160deg, accentSoft,
 * #fff8ee, white)`), gold borders, foil sparkles, holographic sheen, and
 * vignette.
 */
function createCardBackground(ctx: Taro.CanvasContext, accentSoft: string): void {
  const pageGradient = ctx.createLinearGradient(0, 0, POSTER_WIDTH, POSTER_HEIGHT)
  pageGradient.addColorStop(0, PALETTE.pageBgStart)
  pageGradient.addColorStop(0.45, PALETTE.pageBgMid)
  pageGradient.addColorStop(1, PALETTE.pageBgEnd)
  ctx.setFillStyle(pageGradient)
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)

  fillRoundedRect(ctx, CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS, PALETTE.cardFill)

  // 160deg-ish (mostly vertical, slight rightward tilt) like the in-app card.
  const cardGradient = ctx.createLinearGradient(
    CARD_X,
    CARD_Y,
    CARD_X + CARD_WIDTH * 0.35,
    CARD_Y + CARD_HEIGHT,
  )
  cardGradient.addColorStop(0, toCanvasRGBA(accentSoft, 0.22))
  cardGradient.addColorStop(0.5, CARD_GRADIENT_MID)
  cardGradient.addColorStop(1, CARD_GRADIENT_END)
  fillRoundedRect(ctx, CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS, cardGradient)

  drawFoilSparkles(ctx, CARD_X + 8, CARD_Y + 8, CARD_WIDTH - 16, CARD_HEIGHT - 16, 7)

  const outerGold = createMetallicGold(ctx, CARD_X, CARD_Y, CARD_X + CARD_WIDTH, CARD_Y)
  strokeRoundedRect(ctx, CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS, outerGold as unknown as string, 6)
  // Bevel ridge hairline just inside the gold — the angled-edge illusion of
  // a real foil-stamped border.
  strokeRoundedRect(ctx, CARD_X + 5, CARD_Y + 5, CARD_WIDTH - 10, CARD_HEIGHT - 10, CARD_RADIUS - 5, 'rgba(120, 80, 20, 0.22)', 1)
  strokeRoundedRect(ctx, CARD_X + 10, CARD_Y + 10, CARD_WIDTH - 20, CARD_HEIGHT - 20, CARD_RADIUS - 10, PALETTE.cardInnerBorder, 2)

  // Corner registration ticks — print-shop authenticity (4 quiet L marks).
  ctx.save()
  ctx.setStrokeStyle('rgba(180, 140, 40, 0.35)')
  ctx.setLineWidth(2)
  const tick = 20
  const inset = 24
  const corners: Array<[number, number, number, number]> = [
    [CARD_X + inset, CARD_Y + inset, 1, 1],
    [CARD_RIGHT - inset, CARD_Y + inset, -1, 1],
    [CARD_X + inset, CARD_BOTTOM - inset, 1, -1],
    [CARD_RIGHT - inset, CARD_BOTTOM - inset, -1, -1],
  ]
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath()
    ctx.moveTo(cx + dx * tick, cy)
    ctx.lineTo(cx, cy)
    ctx.lineTo(cx, cy + dy * tick)
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  drawRoundedRect(ctx, CARD_X + 2, CARD_Y + 2, CARD_WIDTH - 4, CARD_HEIGHT - 4, CARD_RADIUS - 2)
  ctx.clip()
  const sheen = createHolographicSheen(ctx, CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT, 0.13)
  ctx.setFillStyle(sheen)
  ctx.fillRect(CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT)
  ctx.restore()

  drawCornerShines(ctx, CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS)

  drawVignette(ctx, CARD_X, CARD_Y, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS)
}

/**
 * Draw the top chrome: the in-app card's dark typicality chip on the left
 * (典型夸夸仓鼠) and a quiet brand lockup on the right.
 */
function drawTopChrome(ctx: Taro.CanvasContext, confidenceLabel?: string): void {
  const brandText = 'JOYJOIN · 悦聚'
  ctx.save()
  ctx.setFontSize(20)
  const brandWidth = ctx.measureText(brandText).width
  ctx.restore()

  const requestedChip = confidenceLabel?.trim() ?? ''
  if (requestedChip) {
    ctx.save()
    ctx.setFontSize(22)
    const requestedWidth = Math.ceil(ctx.measureText(requestedChip).width) + 56
    ctx.restore()
    const maxChipWidth = Math.max(0, Math.floor(RIGHT_EDGE - brandWidth - 24 - LEFT_EDGE))
    const chipWidth = Math.min(requestedWidth, maxChipWidth)
    const chipText = fitCanvasTextToWidth(ctx, requestedChip, chipWidth - 56, 22)
    if (chipText) {
      drawBadge(ctx, {
        text: chipText,
        x: LEFT_EDGE,
        y: CHROME_Y,
        width: chipWidth,
        height: CHROME_HEIGHT,
        fill: PALETTE.badgeDarkFill,
        color: PALETTE.badgeDarkText,
        fontSize: 22,
      })
    }
  }

  ctx.save()
  ctx.setFillStyle(PALETTE.textMuted)
  ctx.setFontSize(20)
  ctx.setTextAlign('right')
  ctx.setTextBaseline('middle')
  ctx.fillText(brandText, RIGHT_EDGE, CHROME_Y + CHROME_HEIGHT / 2)
  ctx.restore()
}

/**
 * Strip the emoji prefix from an archetype attribute (e.g. "🕸️ 连接" → "连接").
 * Canvas text must never depend on an emoji font, and the glyph map is keyed on
 * the normalized Chinese word.
 */
function normalizeAttributeLabel(attribute?: string): string {
  return (attribute ?? '')
    .replace(/[^\u4e00-\u9fa5A-Za-z·]/g, '')
    .trim()
}

/**
 * Draw a 12-attribute glyph from vector primitives. Every glyph shares one
 * 32×32 construction grid, one 3px stroke weight and one ink colour so the set
 * reads as a printed icon family rather than twelve unrelated stickers.
 */
function drawAttributeGlyph(
  ctx: Taro.CanvasContext,
  attribute: string,
  centerX: number,
  centerY: number,
  size: number,
  color: string,
  lineWidth = 3,
): void {
  const unit = size / 32
  const x = (value: number) => centerX - size / 2 + value * unit
  const y = (value: number) => centerY - size / 2 + value * unit
  const ctxAny = ctx as unknown as {
    setLineCap?: (value: string) => void
    setLineJoin?: (value: string) => void
  }

  ctx.save()
  ctx.setStrokeStyle(color)
  ctx.setLineWidth(lineWidth)
  if (typeof ctxAny.setLineCap === 'function') ctxAny.setLineCap('round')
  if (typeof ctxAny.setLineJoin === 'function') ctxAny.setLineJoin('round')

  const stroke = () => ctx.stroke()
  const circle = (cx: number, cy: number, radius: number) => {
    ctx.beginPath()
    ctx.arc(x(cx), y(cy), radius * unit, 0, Math.PI * 2)
    stroke()
  }

  switch (attribute) {
    case '连接': {
      // Three nodes, two links — reads as a network, not an infinity symbol.
      circle(9, 16, 3)
      circle(23, 9, 3)
      circle(23, 23, 3)
      ctx.beginPath()
      ctx.moveTo(x(11.5), y(14.5))
      ctx.lineTo(x(20.5), y(10.5))
      stroke()
      ctx.beginPath()
      ctx.moveTo(x(11.5), y(17.5))
      ctx.lineTo(x(20.5), y(21.5))
      stroke()
      break
    }
    case '热情': {
      ctx.beginPath()
      ctx.moveTo(x(16), y(3))
      ctx.lineTo(x(22), y(12))
      ctx.lineTo(x(20), y(20))
      ctx.lineTo(x(16), y(27))
      ctx.lineTo(x(11), y(21))
      ctx.lineTo(x(10), y(14))
      ctx.lineTo(x(16), y(19))
      ctx.closePath()
      stroke()
      ctx.beginPath()
      ctx.moveTo(x(16), y(12))
      ctx.lineTo(x(15), y(18))
      ctx.lineTo(x(18), y(21))
      stroke()
      break
    }
    case '探索': {
      circle(16, 16, 10)
      ctx.beginPath()
      ctx.moveTo(x(16), y(7))
      ctx.lineTo(x(20), y(16))
      ctx.lineTo(x(16), y(25))
      ctx.lineTo(x(12), y(16))
      ctx.closePath()
      stroke()
      break
    }
    case '共情': {
      ctx.beginPath()
      ctx.moveTo(x(5), y(11))
      ctx.lineTo(x(8), y(21))
      ctx.lineTo(x(16), y(25))
      ctx.lineTo(x(24), y(21))
      ctx.lineTo(x(27), y(11))
      stroke()
      ctx.beginPath()
      ctx.arc(x(16), y(15), 2.6 * unit, 0, Math.PI * 2)
      ctx.setFillStyle(color)
      ctx.fill()
      break
    }
    case '洞察': {
      ctx.beginPath()
      ctx.moveTo(x(5), y(16))
      ctx.lineTo(x(10), y(10))
      ctx.lineTo(x(16), y(8))
      ctx.lineTo(x(22), y(10))
      ctx.lineTo(x(27), y(16))
      ctx.lineTo(x(22), y(22))
      ctx.lineTo(x(16), y(24))
      ctx.lineTo(x(10), y(22))
      ctx.closePath()
      stroke()
      circle(16, 16, 4)
      ctx.beginPath()
      ctx.arc(x(14.5), y(14.5), 1.2 * unit, 0, Math.PI * 2)
      ctx.setFillStyle(color)
      ctx.fill()
      break
    }
    case '调和': {
      circle(16, 16, 10)
      ctx.beginPath()
      ctx.moveTo(x(13), y(23))
      ctx.lineTo(x(18), y(20))
      ctx.lineTo(x(19), y(14))
      ctx.lineTo(x(23), y(9))
      stroke()
      break
    }
    case '鼓舞': {
      ctx.beginPath()
      ctx.moveTo(x(16), y(3))
      ctx.lineTo(x(19), y(13))
      ctx.lineTo(x(29), y(16))
      ctx.lineTo(x(19), y(19))
      ctx.lineTo(x(16), y(29))
      ctx.lineTo(x(13), y(19))
      ctx.lineTo(x(3), y(16))
      ctx.lineTo(x(13), y(13))
      ctx.closePath()
      stroke()
      ctx.beginPath()
      ctx.moveTo(x(6), y(24))
      ctx.lineTo(x(10), y(21))
      ctx.moveTo(x(24), y(6))
      ctx.lineTo(x(21), y(10))
      stroke()
      break
    }
    case '暖意': {
      ctx.beginPath()
      ctx.arc(x(16), y(19), 9 * unit, Math.PI, Math.PI * 2)
      stroke()
      ctx.beginPath()
      for (const [fromX, fromY, toX, toY] of [
        [16, 5, 16, 1],
        [8, 8, 5, 5],
        [24, 8, 27, 5],
        [4, 16, 1, 16],
        [28, 16, 31, 16],
      ] as const) {
        ctx.moveTo(x(fromX), y(fromY))
        ctx.lineTo(x(toX), y(toY))
      }
      stroke()
      ctx.beginPath()
      ctx.moveTo(x(4), y(27))
      ctx.lineTo(x(28), y(27))
      stroke()
      break
    }
    case '安定': {
      circle(16, 8, 4)
      ctx.beginPath()
      ctx.moveTo(x(16), y(12))
      ctx.lineTo(x(16), y(27))
      ctx.moveTo(x(7), y(18))
      ctx.lineTo(x(25), y(18))
      ctx.arc(x(16), y(18), 9 * unit, 0, Math.PI)
      ctx.moveTo(x(7), y(18))
      ctx.lineTo(x(4), y(21))
      ctx.moveTo(x(25), y(18))
      ctx.lineTo(x(28), y(21))
      stroke()
      break
    }
    case '真知': {
      ctx.beginPath()
      ctx.moveTo(x(4), y(10))
      ctx.lineTo(x(15), y(13))
      ctx.lineTo(x(16), y(16))
      ctx.lineTo(x(17), y(13))
      ctx.lineTo(x(28), y(10))
      ctx.lineTo(x(28), y(24))
      ctx.lineTo(x(17), y(21))
      ctx.lineTo(x(16), y(18))
      ctx.lineTo(x(15), y(21))
      ctx.lineTo(x(4), y(24))
      ctx.closePath()
      stroke()
      ctx.beginPath()
      ctx.moveTo(x(16), y(16))
      ctx.lineTo(x(16), y(26))
      stroke()
      break
    }
    case '灵感': {
      circle(16, 13, 7)
      ctx.beginPath()
      ctx.moveTo(x(13), y(20))
      ctx.lineTo(x(13), y(24))
      ctx.moveTo(x(19), y(20))
      ctx.lineTo(x(19), y(24))
      ctx.moveTo(x(13), y(25))
      ctx.lineTo(x(19), y(25))
      ctx.moveTo(x(16), y(3))
      ctx.lineTo(x(16), y(1))
      ctx.moveTo(x(25), y(7))
      ctx.lineTo(x(27), y(5))
      stroke()
      break
    }
    case '陪伴': {
      circle(11, 11, 4)
      circle(21, 13, 4)
      ctx.beginPath()
      ctx.moveTo(x(4), y(24))
      ctx.lineTo(x(6), y(19))
      ctx.lineTo(x(11), y(17))
      ctx.lineTo(x(16), y(19))
      ctx.lineTo(x(18), y(24))
      stroke()
      ctx.beginPath()
      ctx.moveTo(x(14), y(24))
      ctx.lineTo(x(16), y(20))
      ctx.lineTo(x(21), y(18))
      ctx.lineTo(x(26), y(20))
      ctx.lineTo(x(28), y(24))
      stroke()
      break
    }
    default: {
      ctx.beginPath()
      ctx.moveTo(x(16), y(4))
      ctx.lineTo(x(28), y(16))
      ctx.lineTo(x(16), y(28))
      ctx.lineTo(x(4), y(16))
      ctx.closePath()
      stroke()
    }
  }
  ctx.restore()
}

/**
 * Solid identity medallion for the attribute beside the archetype name.
 */
function drawAttributeMedallion(
  ctx: Taro.CanvasContext,
  attribute: string,
  x: number,
  y: number,
  size: number,
): void {
  const centerX = x + size / 2
  const centerY = y + size / 2
  const radius = size / 2

  ctx.save()
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
  ctx.setFillStyle(PALETTE.textDark)
  ctx.fill()

  const ring = createMetallicGold(ctx, x, y, x + size, y + size)
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius - 1, 0, Math.PI * 2)
  ctx.setStrokeStyle(ring as unknown as string)
  ctx.setLineWidth(2)
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(centerX, centerY, radius - 6, 0, Math.PI * 2)
  ctx.setStrokeStyle('rgba(255, 247, 214, 0.32)')
  ctx.setLineWidth(1)
  ctx.stroke()

  drawAttributeGlyph(ctx, attribute, centerX, centerY, size * 0.52, PALETTE.badgeDarkText, 2.2)
  ctx.restore()
}

/**
 * Compact share identity block — coin-framed portrait, name, tagline, and the
 * RPG class line (attribute medallion + class title). Rarity now lives in the
 * stat HUD, and the edition year lives in the edition rule, so the hero has no
 * orphaned micro-text.
 */
function drawCompactIdentity(
  ctx: Taro.CanvasContext,
  input: PersonalitySharePosterInput,
  archetypeImagePath: string | undefined,
  dimensions: ImageDimensions,
): void {
  const portraitRadius = PORTRAIT_SIZE / 2
  const portraitCenterX = PORTRAIT_X + portraitRadius
  const portraitCenterY = PORTRAIT_Y + portraitRadius

  ctx.save()
  ctx.setShadow(0, 16, 34, PALETTE.shadowPurple)
  ctx.beginPath()
  ctx.arc(portraitCenterX, portraitCenterY, portraitRadius + 12, 0, Math.PI * 2)
  ctx.setFillStyle(PALETTE.white)
  ctx.fill()
  ctx.restore()

  // Metallic coin ring — the collectible frame around the portrait.
  const ringGradient = createMetallicGold(
    ctx,
    portraitCenterX - portraitRadius - 16,
    portraitCenterY - portraitRadius - 16,
    portraitCenterX + portraitRadius + 16,
    portraitCenterY + portraitRadius + 16,
  )
  ctx.save()
  ctx.beginPath()
  ctx.arc(portraitCenterX, portraitCenterY, portraitRadius + 16, 0, Math.PI * 2)
  ctx.setStrokeStyle(ringGradient as unknown as string)
  ctx.setLineWidth(5)
  ctx.stroke()

  // Struck-metal relief: a cream highlight at 12 o'clock and a warm shadow at
  // 6 o'clock inside the gold stroke turn a flat ring into a coin.
  ctx.beginPath()
  ctx.arc(portraitCenterX, portraitCenterY, portraitRadius + 16, -Math.PI * 0.95, -Math.PI * 0.55)
  ctx.setStrokeStyle('rgba(255, 255, 255, 0.62)')
  ctx.setLineWidth(2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(portraitCenterX, portraitCenterY, portraitRadius + 16, Math.PI * 0.05, Math.PI * 0.45)
  ctx.setStrokeStyle('rgba(120, 80, 20, 0.32)')
  ctx.setLineWidth(2)
  ctx.stroke()

  // Inner rim hairline — the double edge that reads "medal", not "sticker".
  ctx.beginPath()
  ctx.arc(portraitCenterX, portraitCenterY, portraitRadius + 7, 0, Math.PI * 2)
  ctx.setStrokeStyle('rgba(180, 140, 40, 0.38)')
  ctx.setLineWidth(1.5)
  ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.arc(portraitCenterX, portraitCenterY, portraitRadius, 0, Math.PI * 2)
  ctx.clip()
  // Soft accent glow behind the character lifts it off the disc.
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const halo = (ctx as any).createRadialGradient(
      portraitCenterX, portraitCenterY + 30, 10,
      portraitCenterX, portraitCenterY + 30, portraitRadius,
    )
    halo.addColorStop(0, toCanvasRGBA(input.accentColor, 0.3))
    halo.addColorStop(1, toCanvasRGBA(input.accentColor, 0))
    ctx.setFillStyle(halo)
    ctx.fillRect(PORTRAIT_X, PORTRAIT_Y, PORTRAIT_SIZE, PORTRAIT_SIZE)
  } catch {
    // No radial-gradient support — flat tint fallback.
    ctx.setFillStyle(toCanvasRGBA(input.accentColor, 0.16))
    ctx.fillRect(PORTRAIT_X, PORTRAIT_Y, PORTRAIT_SIZE, PORTRAIT_SIZE)
  }

  if (archetypeImagePath) {
    const scale = Math.max(PORTRAIT_SIZE / dimensions.width, PORTRAIT_SIZE / dimensions.height)
    const drawW = dimensions.width * scale
    const drawH = dimensions.height * scale
    try {
      ctx.drawImage(
        archetypeImagePath,
        PORTRAIT_X + (PORTRAIT_SIZE - drawW) / 2,
        PORTRAIT_Y + (PORTRAIT_SIZE - drawH) / 2,
        drawW,
        drawH,
      )
    } catch {
      logWarn('[sharePoster] compact portrait drawImage failed', { archetype: input.archetype })
    }
  }
  ctx.restore()

  // Eyebrow micro-caps — bilingual micro-typography is the packaging-code
  // signature of premium print (tracked, warm gold-brown, quiet).
  drawTrackedText(
    ctx,
    'JOYJOIN ARCHETYPE COLLECTION',
    HERO_TEXT_X,
    HERO_EYEBROW_Y + 8,
    15,
    COLOR_RANK_RIGHT_TEXT,
    2.5,
    'left',
  )

  const archetypeText = fitCanvasTextToWidth(ctx, input.archetype, RIGHT_EDGE - HERO_TEXT_X, HERO_NAME_SIZE)
  if (archetypeText) {
    ctx.save()
    ctx.setFillStyle(PALETTE.textDark)
    ctx.setFontSize(HERO_NAME_SIZE)
    ctx.setTextAlign('left')
    ctx.setTextBaseline('top')
    ctx.fillText(archetypeText, HERO_TEXT_X, HERO_NAME_Y)
    ctx.restore()
  }

  drawMeasuredTextBlock(ctx, {
    text: input.tagline,
    x: HERO_TEXT_X,
    y: HERO_TAGLINE_Y,
    maxCharsPerLine: 15,
    maxLines: 2,
    maxWidth: RIGHT_EDGE - HERO_TEXT_X,
    lineHeight: HERO_TAGLINE_LINE_HEIGHT,
    fontSize: 28,
    color: PALETTE.textSecondary,
  })

  // RPG class line: solid attribute medallion + "属性 · 职业". The medallion
  // carries the colour/identity; the words stay subordinate to the h1 name.
  const attribute = normalizeAttributeLabel(input.attributeLabel)
  const cardTitle = (input.cardTitle ?? '').trim()
  if (attribute || cardTitle) {
    let textX = HERO_TEXT_X
    if (attribute) {
      const medallionSize = 40
      drawAttributeMedallion(ctx, attribute, HERO_TEXT_X, HERO_CLASS_Y, medallionSize)
      textX = HERO_TEXT_X + medallionSize + 14
    }

    ctx.save()
    ctx.setTextBaseline('top')
    let cursorX = textX
    if (attribute) {
      const attributeText = fitCanvasTextToWidth(ctx, attribute, 160, 26)
      ctx.setFillStyle(PALETTE.textDark)
      ctx.setFontSize(26)
      ctx.setTextAlign('left')
      ctx.fillText(attributeText, cursorX, HERO_CLASS_Y + 6)
      cursorX += ctx.measureText(attributeText).width + 12
      ctx.setFillStyle('rgba(180, 140, 40, 0.7)')
      ctx.setFontSize(24)
      ctx.fillText('·', cursorX, HERO_CLASS_Y + 7)
      cursorX += 14
    }
    if (cardTitle) {
      const classText = fitCanvasTextToWidth(ctx, cardTitle, RIGHT_EDGE - cursorX, 24)
      ctx.setFillStyle(PALETTE.textMuted)
      ctx.setFontSize(24)
      ctx.fillText(classText, cursorX, HERO_CLASS_Y + 8)
    }
    ctx.restore()
  }
}

interface StatCell {
  kind: 'rank' | 'energy'
  label: string
  value: string
}

/**
 * One engraved instrument plate, not three KPI tiles: a single cream shell,
 * two inset hairlines, numeric-only columns. Rank + energy only; no rarity
 * percentage and no session-hash serial are printed.
 */
function drawStatHud(
  ctx: Taro.CanvasContext,
  hudY: number,
  input: PersonalitySharePosterInput,
): void {
  const cells: StatCell[] = []
  if (typeof input.archetypeRank === 'number' && Number.isFinite(input.archetypeRank) && input.archetypeRank > 0) {
    cells.push({ kind: 'rank', label: '图鉴编号', value: `#${String(Math.round(input.archetypeRank)).padStart(2, '0')}` })
  }
  if (typeof input.energyLevel === 'number' && Number.isFinite(input.energyLevel)) {
    cells.push({ kind: 'energy', label: '聚会续航力', value: `${clampPercent(input.energyLevel)}%` })
  }
  if (!cells.length) return

  fillRoundedRect(ctx, LEFT_EDGE, hudY, CONTENT_WIDTH, STAT_HUD_HEIGHT, STAT_HUD_RADIUS, 'rgba(255, 253, 250, 0.74)')
  strokeRoundedRect(ctx, LEFT_EDGE, hudY, CONTENT_WIDTH, STAT_HUD_HEIGHT, STAT_HUD_RADIUS, 'rgba(180, 140, 40, 0.18)', 1)

  const cellWidth = CONTENT_WIDTH / cells.length
  cells.forEach((cell, index) => {
    const cellX = LEFT_EDGE + cellWidth * index
    if (index > 0) {
      ctx.save()
      ctx.setFillStyle('rgba(91, 53, 178, 0.12)')
      ctx.fillRect(cellX, hudY + 24, 1, STAT_HUD_HEIGHT - 48)
      ctx.restore()
    }

    const contentX = cellX + 24
    drawTrackedText(ctx, cell.label, contentX, hudY + 22, 14, PALETTE.textMuted, 1.6, 'left')

    const value = fitCanvasTextToWidth(ctx, cell.value, cellWidth - 48, 40)
    ctx.save()
    ctx.setFillStyle(PALETTE.textDark)
    ctx.setFontSize(40)
    ctx.setTextAlign('left')
    ctx.setTextBaseline('top')
    ctx.fillText(value, contentX, hudY + 46)
    ctx.restore()

    if (cell.kind === 'energy') {
      const trackY = hudY + 104
      const trackWidth = cellWidth - 48
      fillRoundedRect(ctx, contentX, trackY, trackWidth, 6, 3, PALETTE.traitTrack)
      const fillWidth = Math.max(24, trackWidth * (clampPercent(input.energyLevel ?? 0) / 100))
      const energyGradient = ctx.createLinearGradient(contentX, trackY, contentX + fillWidth, trackY)
      energyGradient.addColorStop(0, COLOR_ENERGY_AMBER)
      energyGradient.addColorStop(1, COLOR_ENERGY_DEEP)
      fillRoundedRect(ctx, contentX, trackY, fillWidth, 6, 3, energyGradient)

      ctx.save()
      clipRoundedRect(ctx, contentX, trackY, trackWidth, 6, 3)
      ctx.setFillStyle('rgba(255, 255, 255, 0.55)')
      for (const ratio of [0.25, 0.5, 0.75]) {
        ctx.fillRect(contentX + trackWidth * ratio - 0.75, trackY, 1.5, 6)
      }
      ctx.restore()
    }
  })
}

/**
 * Type-to-type compatibility strip. It is deliberately framed as an index
 * between archetypes, never a verdict about real friends. Hidden below two
 * entries so a single match never becomes a ranking.
 */
function drawCompatibilityStrip(
  ctx: Taro.CanvasContext,
  stripY: number,
  matches: PersonalitySharePosterInput['compatibleMatches'],
): void {
  const entries = (matches ?? [])
    .filter((match) => match.name.trim() && Number.isFinite(match.score))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
  if (entries.length < 2) return

  ctx.save()
  ctx.setFillStyle('rgba(180, 140, 40, 0.22)')
  ctx.fillRect(LEFT_EDGE, stripY, CONTENT_WIDTH, 1)
  ctx.restore()

  drawTrackedText(ctx, '合拍气场', LEFT_EDGE, stripY + 16, 18, PALETTE.textDark, 1.4, 'left')
  drawTrackedText(ctx, '原型之间的合拍指数', LEFT_EDGE, stripY + 42, 13, PALETTE.textMuted, 0.8, 'left')

  const entryStartX = LEFT_EDGE + 240
  const entryWidth = (CONTENT_WIDTH - 240) / entries.length
  entries.forEach((entry, index) => {
    const entryX = entryStartX + entryWidth * index
    const centerY = stripY + 32

    // Neutral four-point star seal — no initials, faces, or avatars.
    ctx.save()
    ctx.setStrokeStyle('rgba(180, 140, 40, 0.7)')
    ctx.setLineWidth(1.4)
    ctx.beginPath()
    ctx.moveTo(entryX + 8, centerY - 8)
    ctx.lineTo(entryX + 11, centerY - 3)
    ctx.lineTo(entryX + 16, centerY)
    ctx.lineTo(entryX + 11, centerY + 3)
    ctx.lineTo(entryX + 8, centerY + 8)
    ctx.lineTo(entryX + 5, centerY + 3)
    ctx.lineTo(entryX, centerY)
    ctx.lineTo(entryX + 5, centerY - 3)
    ctx.closePath()
    ctx.stroke()
    ctx.restore()

    const scoreText = `${Math.round(entry.score)}%`
    ctx.save()
    ctx.setFontSize(18)
    const scoreWidth = ctx.measureText(scoreText).width
    ctx.restore()
    const nameText = fitCanvasTextToWidth(ctx, entry.name, entryWidth - 16 - 28 - scoreWidth - 16, 19)

    ctx.save()
    ctx.setFillStyle(PALETTE.textSecondary)
    ctx.setFontSize(19)
    ctx.setTextAlign('left')
    ctx.setTextBaseline('middle')
    ctx.fillText(nameText, entryX + 28, centerY)

    ctx.setFillStyle(COLOR_RANK_RIGHT_TEXT)
    ctx.setFontSize(18)
    ctx.setTextAlign('right')
    ctx.fillText(scoreText, entryX + entryWidth - 12, centerY)
    ctx.restore()
  })
}

/**
 * Set index fallback when compatibility data is unavailable: a 12-tick rail
 * with the current archetype lit. It is a catalogue position, not progress,
 * so it never implies "unlocked 1/12" or a collection count we do not own.
 */
function drawCollectionIndex(
  ctx: Taro.CanvasContext,
  stripY: number,
  rank: number | undefined,
  accentColor: string,
): void {
  ctx.save()
  ctx.setFillStyle('rgba(180, 140, 40, 0.22)')
  ctx.fillRect(LEFT_EDGE, stripY, CONTENT_WIDTH, 1)
  ctx.restore()

  drawTrackedText(ctx, '气场图鉴', LEFT_EDGE, stripY + 16, 18, PALETTE.textDark, 1.4, 'left')
  drawTrackedText(ctx, '12 种聚会气场', LEFT_EDGE, stripY + 42, 13, PALETTE.textMuted, 0.8, 'left')

  const activeIndex = typeof rank === 'number' && Number.isFinite(rank) && rank >= 1 && rank <= 12
    ? Math.round(rank)
    : 0
  const trackX = LEFT_EDGE + 240
  const trackWidth = CONTENT_WIDTH - 240 - 96
  const step = trackWidth / 11
  for (let index = 0; index < 12; index += 1) {
    const active = index + 1 === activeIndex
    const tickX = trackX + step * index
    fillRoundedRect(
      ctx,
      tickX - (active ? 3 : 1.5),
      stripY + 27,
      active ? 6 : 3,
      active ? 18 : 10,
      active ? 3 : 1.5,
      active ? accentColor : 'rgba(91, 53, 178, 0.30)',
    )
    if (active) {
      strokeRoundedRect(ctx, tickX - 3, stripY + 27, 6, 18, 3, 'rgba(180, 140, 40, 0.65)', 1)
    }
  }

  const caption = activeIndex > 0 ? `第 ${String(activeIndex).padStart(2, '0')} / 12 类` : '12 类'
  ctx.save()
  ctx.setFillStyle(PALETTE.textMuted)
  ctx.setFontSize(13)
  ctx.setTextAlign('right')
  ctx.setTextBaseline('middle')
  ctx.fillText(caption, RIGHT_EDGE, stripY + 32)
  ctx.restore()
}

/**
 * Edition rule — a hallmarked certificate line instead of a second filled
 * button. Gold seal left, edition year centered, brand hallmark right.
 */
function drawEditionRule(
  ctx: Taro.CanvasContext,
  ruleY: number,
): void {
  const sealWidth = 176
  const sealHeight = 40
  const sealX = LEFT_EDGE
  const sealY = ruleY + 4
  const midY = ruleY + EDITION_RULE_HEIGHT / 2

  ctx.save()
  ctx.setFillStyle('rgba(180, 140, 40, 0.28)')
  ctx.fillRect(LEFT_EDGE, midY, CONTENT_WIDTH, 1)
  ctx.restore()

  const sealGradient = createMetallicGold(ctx, sealX, sealY, sealX + sealWidth, sealY + sealHeight)
  fillRoundedRect(ctx, sealX, sealY, sealWidth, sealHeight, sealHeight / 2, sealGradient)
  strokeRoundedRect(ctx, sealX + 3, sealY + 3, sealWidth - 6, sealHeight - 6, sealHeight / 2 - 3, 'rgba(255, 255, 255, 0.42)', 1)
  drawTrackedText(ctx, '全息卡面', sealX + sealWidth / 2, midY, 18, '#5c3d06', 2, 'center')

  const year = new Date().getFullYear()
  const editionText = `图鉴 · ${year}`
  ctx.save()
  ctx.setFontSize(14)
  const editionWidth = ctx.measureText(editionText).width
  ctx.setFillStyle(PALETTE.cardFill)
  ctx.fillRect(POSTER_WIDTH / 2 - editionWidth / 2 - 12, midY - 11, editionWidth + 24, 22)
  ctx.setFillStyle(PALETTE.textMuted)
  ctx.setTextAlign('center')
  ctx.setTextBaseline('middle')
  ctx.fillText(editionText, POSTER_WIDTH / 2, midY)
  ctx.restore()

  // Hallmark, not a fake edition number: the lockup closes the rule and the
  // year carries the only provenance claim the assessment actually owns.
  ctx.save()
  ctx.setFillStyle(PALETTE.textMuted)
  ctx.setFontSize(15)
  ctx.setTextAlign('right')
  ctx.setTextBaseline('middle')
  ctx.fillText('JOYJOIN', RIGHT_EDGE, midY)
  ctx.restore()
}

/**
 * Cost orb: the one printed-card detail that makes a skill look equipped.
 * Active skills show their numeral; passive skills show a dash (常驻), never 0.
 */
function drawCostOrb(
  ctx: Taro.CanvasContext,
  x: number,
  y: number,
  cost: number | undefined,
  passive: boolean,
): void {
  const radius = 18
  const centerX = x + radius
  const centerY = y + radius

  ctx.save()
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
  ctx.setFillStyle(PALETTE.cardFill)
  ctx.fill()
  const ring = createMetallicGold(ctx, x, y, x + radius * 2, y + radius * 2)
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius - 1, 0, Math.PI * 2)
  ctx.setStrokeStyle(ring as unknown as string)
  ctx.setLineWidth(2.4)
  ctx.stroke()

  if (passive) {
    ctx.beginPath()
    ctx.moveTo(centerX - 5, centerY)
    ctx.lineTo(centerX + 5, centerY)
    ctx.setStrokeStyle(COLOR_RANK_RIGHT_TEXT)
    ctx.setLineWidth(2.4)
    ctx.stroke()
  } else {
    const costText = typeof cost === 'number' && Number.isFinite(cost) ? `${Math.max(0, Math.round(cost))}` : '·'
    ctx.setFillStyle(COLOR_RANK_RIGHT_TEXT)
    ctx.setFontSize(22)
    ctx.setTextAlign('center')
    ctx.setTextBaseline('middle')
    ctx.fillText(costText, centerX, centerY)
  }
  ctx.restore()
}

function drawSkillMedallion(
  ctx: Taro.CanvasContext,
  attribute: string,
  x: number,
  y: number,
  size: number,
  accent: string,
  passive: boolean,
): void {
  const centerX = x + size / 2
  const centerY = y + size / 2
  const radius = size / 2

  ctx.save()
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
  ctx.setFillStyle(toCanvasRGBA(accent, passive ? 0.07 : 0.13))
  ctx.fill()
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius - 1, 0, Math.PI * 2)
  ctx.setStrokeStyle(toCanvasRGBA(accent, passive ? 0.2 : 0.32))
  ctx.setLineWidth(1.5)
  ctx.stroke()

  drawAttributeGlyph(
    ctx,
    attribute || '灵感',
    centerX,
    centerY,
    size * 0.46,
    PALETTE.skillTitle,
    passive ? 2.4 : 2.9,
  )
  ctx.restore()
}

function drawSkillCard(
  ctx: Taro.CanvasContext,
  options: {
    x: number
    y: number
    width: number
    title: string
    effect: string
    typeLabel: string
    attribute: string
    cost: number | undefined
    passive: boolean
    fill: string
    accent: string
  },
): void {
  fillRoundedRect(ctx, options.x, options.y, options.width, SKILL_CARD_HEIGHT, SKILL_CARD_RADIUS, options.fill)
  strokeRoundedRect(ctx, options.x, options.y, options.width, SKILL_CARD_HEIGHT, SKILL_CARD_RADIUS, PALETTE.skillCardBorder, 2)
  // Inset accent hairline — a nested inner frame, the jewelry-box effect.
  strokeRoundedRect(
    ctx,
    options.x + 6, options.y + 6,
    options.width - 12, SKILL_CARD_HEIGHT - 12,
    SKILL_CARD_RADIUS - 6,
    toCanvasRGBA(options.accent, 0.28),
    1,
  )
  drawFoilSparkles(ctx, options.x + 4, options.y + 4, options.width - 8, SKILL_CARD_HEIGHT - 8, options.x + options.y)

  // Corner cost orb is printed over the card edge, like a physical TCG cost.
  drawCostOrb(ctx, options.x + 8, options.y + 8, options.cost, options.passive)

  drawSkillMedallion(
    ctx,
    options.attribute,
    options.x + 24,
    options.y + 52,
    72,
    options.accent,
    options.passive,
  )

  const textX = options.x + 112
  const textWidth = options.width - 136
  drawMeasuredTextBlock(ctx, {
    text: options.title,
    x: textX,
    y: options.y + 62,
    maxCharsPerLine: 10,
    maxLines: 1,
    maxWidth: textWidth,
    lineHeight: 38,
    fontSize: 30,
    color: PALETTE.skillTitle,
  })

  drawMeasuredTextBlock(ctx, {
    text: options.effect,
    x: textX,
    y: options.y + 106,
    maxCharsPerLine: 15,
    maxLines: 2,
    maxWidth: textWidth,
    lineHeight: 32,
    fontSize: 20,
    color: PALETTE.skillEffect,
  })

  // One-line skills leave a printed-card "stat well" between the effect and
  // the bottom rail. Fill it with the cost language instead of cream air:
  // active = 消耗 N 格 with three filled/unfilled pips; passive = 常驻.
  const effectChars = Array.from(options.effect).length
  const effectLines = effectChars === 0 ? 0 : effectChars <= 15 ? 1 : 2
  if (effectLines <= 1) {
    const meterY = options.y + 168
    ctx.save()
    ctx.setFontSize(13)
    ctx.setTextBaseline('middle')
    ctx.setTextAlign('left')
    ctx.setFillStyle(PALETTE.textMuted)
    if (options.passive) {
      ctx.fillText('常驻', options.x + 24, meterY)
      ctx.setFillStyle(options.accent)
      ctx.fillRect(options.x + 66, meterY - 1, 20, 2)
    } else {
      ctx.fillText('消耗', options.x + 24, meterY)
      const cost = Math.max(0, Math.min(Math.round(options.cost ?? 0), 3))
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath()
        ctx.arc(options.x + 72 + i * 16, meterY, 5, 0, Math.PI * 2)
        ctx.setFillStyle(i < cost ? options.accent : 'rgba(255, 255, 255, 0.72)')
        ctx.fill()
        ctx.setStrokeStyle(i < cost ? options.accent : 'rgba(91, 53, 178, 0.22)')
        ctx.setLineWidth(1.2)
        ctx.stroke()
      }
      ctx.setFillStyle(PALETTE.textMuted)
      ctx.fillText(`${cost} 格`, options.x + 126, meterY)
    }
    ctx.restore()
  }

  // Footer rail: type left, attribute family right. No invented cooldowns or
  // trigger conditions — the card only prints what the assessment owns.
  ctx.save()
  ctx.setFillStyle('rgba(91, 53, 178, 0.12)')
  ctx.fillRect(options.x + 24, options.y + 196, options.width - 48, 1)
  ctx.restore()

  drawTrackedText(
    ctx,
    options.typeLabel,
    options.x + 24,
    options.y + 208,
    15,
    PALETTE.skillAttributeText,
    1.2,
    'left',
  )
  if (options.attribute) {
    ctx.save()
    ctx.setFillStyle(PALETTE.textMuted)
    ctx.setFontSize(15)
    ctx.setTextAlign('right')
    ctx.setTextBaseline('middle')
    ctx.fillText(`${options.attribute}系`, options.x + options.width - 24, options.y + 208)
    ctx.restore()
  }
}

/**
 * Draw the footer: the witty share caption and the brand lockup.
 */
function drawFooterBand(
  ctx: Taro.CanvasContext,
  shareLine: string,
  dividerY = FOOTER_DIVIDER_Y,
): void {
  // Gold hairline divider above the caption — structured premium rhythm.
  const dividerGrad = createMetallicGold(ctx, POSTER_WIDTH / 2 - 60, 0, POSTER_WIDTH / 2 + 60, 0)
  fillRoundedRect(ctx, POSTER_WIDTH / 2 - 60, dividerY, 120, 3, 1.5, dividerGrad)

  drawMeasuredTextBlock(ctx, {
    text: shareLine || '来悦聚测测你的聚会气场，看看默契会带你去哪里',
    x: POSTER_WIDTH / 2,
    y: dividerY + 32,
    maxCharsPerLine: 30,
    maxLines: 1,
    maxWidth: Math.min(POSTER_WIDTH / 2 - LEFT_EDGE, RIGHT_EDGE - POSTER_WIDTH / 2) * 2,
    lineHeight: 32,
    fontSize: 22,
    color: PALETTE.textSecondary,
    align: 'center',
  })

  ctx.save()
  ctx.setFillStyle(PALETTE.footerText)
  ctx.setFontSize(18)
  ctx.setTextAlign('center')
  ctx.setTextBaseline('top')
  ctx.fillText('JOYJOIN · 悦聚', POSTER_WIDTH / 2, dividerY + 76)
  ctx.restore()
}

export async function generatePersonalitySharePoster(input: PersonalitySharePosterInput): Promise<string> {
  const archetypeImagePath = input.preResolvedImagePath
    || await resolveImagePathShared(input.archetypeAsset)
    || await resolveImagePathShared(input.archetypeAssetPng)

  const heroDimensions = await resolveImageDimensions(archetypeImagePath)

  const ctx = Taro.createCanvasContext(PERSONALITY_SHARE_POSTER_CANVAS_ID)
  createCardBackground(ctx, input.accentSoft)

  drawTopChrome(ctx, input.confidenceLabel)

  drawCompactIdentity(ctx, input, archetypeImagePath, heroDimensions)

  const hasRank = typeof input.archetypeRank === 'number'
    && Number.isFinite(input.archetypeRank)
    && input.archetypeRank > 0
  const hasEnergy = typeof input.energyLevel === 'number' && Number.isFinite(input.energyLevel)

  // Ordered cursor layout: every visible zone owns its slot, and a missing
  // zone removes the whole slot instead of leaving a cream band behind.
  let cursor = STAT_HUD_Y
  const hasHud = hasRank || hasEnergy
  if (hasHud) {
    drawStatHud(ctx, cursor, input)
    cursor += STAT_HUD_HEIGHT + STAT_HUD_GAP
  }

  const compatibleMatches = (input.compatibleMatches ?? []).filter(
    (match) => match.name.trim().length > 0 && Number.isFinite(match.score),
  )
  if (compatibleMatches.length >= 2) {
    drawCompatibilityStrip(ctx, cursor, compatibleMatches)
    cursor += COMPAT_STRIP_HEIGHT + COMPAT_STRIP_GAP
  } else if (hasRank) {
    drawCollectionIndex(ctx, cursor, input.archetypeRank, input.accentColor)
    cursor += COMPAT_STRIP_HEIGHT + COMPAT_STRIP_GAP
  }

  const attribute = normalizeAttributeLabel(input.attributeLabel)
  const skillCards = [
    {
      title: (input.activeSkillTitle ?? '').trim(),
      effect: (input.activeSkillEffect ?? '').trim(),
      typeLabel: '主动技能',
      attribute: attribute || '灵感',
      cost: input.activeSkillCost,
      passive: false,
      fill: PALETTE.activeSkillFill,
      accent: PALETTE.activeSkillAccent,
    },
    {
      title: (input.passiveSkillTitle ?? '').trim(),
      effect: (input.passiveSkillEffect ?? '').trim(),
      typeLabel: '被动天赋',
      attribute: attribute || '灵感',
      cost: input.passiveSkillCost,
      passive: true,
      fill: PALETTE.passiveSkillFill,
      accent: PALETTE.passiveSkillAccent,
    },
  ].filter((card) => Boolean(card.title || card.effect))

  if (skillCards.length > 0) {
    const skillCardWidth = skillCards.length === 1
      ? CONTENT_WIDTH
      : (CONTENT_WIDTH - SKILL_CARD_GAP) / 2
    skillCards.forEach((card, index) => {
      drawSkillCard(ctx, {
        ...card,
        x: LEFT_EDGE + index * (skillCardWidth + SKILL_CARD_GAP),
        y: cursor,
        width: skillCardWidth,
      })
    })
    cursor += SKILL_CARD_HEIGHT + SKILL_CARD_GAP_AFTER
  }

  // Edition rule replaces the old full-width stamp pill — the CTA is now the
  // only filled button shape on the card.
  drawEditionRule(ctx, cursor)
  cursor += EDITION_RULE_HEIGHT + EDITION_RULE_GAP

  const ctaY = cursor
  drawFriendCtaBand(ctx, input.qrCodeImagePath, ctaY)
  drawFooterBand(ctx, input.shareLine, ctaY + CTA_BAND_HEIGHT + 32)

  const systemInfo = getWindowInfoCompat()
  const dpr = Math.min(Math.max(systemInfo.pixelRatio || 2, 1), 2)
  const DRAW_TIMEOUT_MS = 15_000

  return await new Promise<string>((resolve, reject) => {
    let settled = false
    const timeout = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error('Canvas draw timed out')) }
    }, DRAW_TIMEOUT_MS)

    ctx.draw(false, async () => {
      if (settled) return
      try {
        const tempFilePath = await exportCanvasWithRetry(
          PERSONALITY_SHARE_POSTER_CANVAS_ID,
          POSTER_WIDTH,
          POSTER_HEIGHT,
          [dpr, 1],
          { autoCleanup: false },
        )
        if (settled) {
          // The outer promise already rejected; own and release this late file.
          try { Taro.getFileSystemManager().unlinkSync(tempFilePath) } catch { /* best-effort */ }
          return
        }
        settled = true
        clearTimeout(timeout)

        // Release backing store after export to free ~27 MB immediately
        try { ctx.clearRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT) } catch { /* best-effort */ }

        logInfo('[sharePoster] Portrait poster generated', { width: POSTER_WIDTH, height: POSTER_HEIGHT, dpr })
        resolve(tempFilePath)
      } catch (error) {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        logWarn('[sharePoster] Portrait poster generation failed', { error: error instanceof Error ? error.message : String(error) })
        reject(error)
      }
    })
  })
}
