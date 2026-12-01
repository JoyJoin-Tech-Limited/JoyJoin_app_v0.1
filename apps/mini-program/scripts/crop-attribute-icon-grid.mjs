// apps/mini-program/scripts/crop-attribute-icon-grid.mjs
//
// Crops the 4×3 Lovart attribute-icon grid into 12 square, optically-normalised
// icons. Each cell is trimmed to its alpha bounding box, scaled so the longest
// side fills 80% of a square canvas (the brief's safe area), then centred.
// Normalising by the longest side — instead of per-icon trim — keeps wide and
// tall glyphs reading at the same weight on the card.
//
// Outputs:
//   assets-source/lovart/rpg card icons/cropped/lovart-attr-<slug>-20261201-v1.png  (1024 master)
//   assets-source/lovart/rpg card icons/cropped/<slug>-512.webp                     (review preview)
//   src/pages/onboarding/assets/icons/attribute/<slug>.webp                          (bundled 256, onboarding subpackage)
//
// Run: node apps/mini-program/scripts/crop-attribute-icon-grid.mjs

import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const SRC = 'apps/mini-program/assets-source/lovart/rpg card icons/RPG card icons.png'
const MASTER_DIR = 'apps/mini-program/assets-source/lovart/rpg card icons/cropped'
const BUNDLE_DIR = 'apps/mini-program/src/pages/onboarding/assets/icons/attribute'

const COLS = 4
const ROWS = 3
const CANVAS = 1024
const CONTENT = 820 // 80% safe area from the Lovart brief
const ALPHA_THRESHOLD = 10

// Cell order MUST match docs/design/lovart-skill-icon-brief-20261201.md
// (row-major, the same order the poster's attribute list uses).
const CELLS = [
  { id: 'connection', label: '连接', col: 0, row: 0 },
  { id: 'passion', label: '热情', col: 1, row: 0 },
  { id: 'exploration', label: '探索', col: 2, row: 0 },
  { id: 'empathy', label: '共情', col: 3, row: 0 },
  { id: 'insight', label: '洞察', col: 0, row: 1 },
  { id: 'harmony', label: '调和', col: 1, row: 1 },
  { id: 'inspiration', label: '鼓舞', col: 2, row: 1 },
  { id: 'warmth', label: '暖意', col: 3, row: 1 },
  { id: 'stability', label: '安定', col: 0, row: 2 },
  { id: 'truth', label: '真知', col: 1, row: 2 },
  { id: 'creativity', label: '灵感', col: 2, row: 2 },
  { id: 'companionship', label: '陪伴', col: 3, row: 2 },
]

await mkdir(MASTER_DIR, { recursive: true })
await mkdir(BUNDLE_DIR, { recursive: true })

const meta = await sharp(SRC).metadata()
if (!meta.width || !meta.height) throw new Error('cannot read grid dimensions')

for (const cell of CELLS) {
  const left = Math.round((cell.col * meta.width) / COLS)
  const right = Math.round(((cell.col + 1) * meta.width) / COLS)
  const top = Math.round((cell.row * meta.height) / ROWS)
  const bottom = Math.round(((cell.row + 1) * meta.height) / ROWS)
  const width = right - left
  const height = bottom - top

  // 1. Locate the alpha bounding box inside the cell. sharp.trim() keys on the
  // corner colour and returns the whole cell for these near-transparent edges,
  // so the bbox is measured from raw pixels instead.
  const { data: cellPixels } = await sharp(SRC)
    .extract({ left, top, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (cellPixels[(y * width + x) * 4 + 3] > ALPHA_THRESHOLD) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) throw new Error(`empty cell for ${cell.id}`)

  const bboxWidth = maxX - minX + 1
  const bboxHeight = maxY - minY + 1
  const trimmed = await sharp(SRC)
    .extract({ left: left + minX, top: top + minY, width: bboxWidth, height: bboxHeight })
    .toBuffer({ resolveWithObject: true })

  // 2. Fit the longest side into the safe area, then centre on a square canvas.
  const padded = await sharp(trimmed.data)
    .resize({ width: CONTENT, height: CONTENT, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({
      top: Math.round((CANVAS - CONTENT) / 2),
      bottom: CANVAS - CONTENT - Math.round((CANVAS - CONTENT) / 2),
      left: Math.round((CANVAS - CONTENT) / 2),
      right: CANVAS - CONTENT - Math.round((CANVAS - CONTENT) / 2),
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()

  const master = `${MASTER_DIR}/lovart-attr-${cell.id}-20261201-v1.png`
  await sharp(padded).png().toFile(master)

  const preview = `${MASTER_DIR}/${cell.id}-512.webp`
  await sharp(padded).resize({ width: 512, height: 512 }).webp({ quality: 88, alphaQuality: 92, effort: 5 }).toFile(preview)

  const bundled = `${BUNDLE_DIR}/${cell.id}.webp`
  const info = await sharp(padded)
    .resize({ width: 256, height: 256 })
    .webp({ quality: 88, alphaQuality: 92, effort: 5 })
    .toFile(bundled)

  console.log(
    `[attr-icons] ${cell.label} ${cell.id.padEnd(14)} ` +
      `trim=${trimmed.info.width}×${trimmed.info.height} → 256 webp ${(info.size / 1024).toFixed(1)} KiB`,
  )
}

console.log(`\n[attr-icons] done. ${CELLS.length} icons → ${BUNDLE_DIR}`)
