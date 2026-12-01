/**
 * Typographic emphasis for the 气场精读 reading (2026-12-01).
 *
 * The reading arrives as one newline-joined string, so the only hierarchy we
 * have inside a beat is what we can reclaim from its own punctuation. Two
 * structural rules, no keyword lists:
 *
 *   1. The frame clause — the opening `……：` (or a short `……，`) that names the
 *      dimension the beat is about. It is what a reader scanning the card
 *      actually reads, so it gets weight and full ink.
 *   2. The band words 靠前 / 中段 / 收着 in the six-dimension beat. They are the
 *      user's own test results, so they are the one place the accent colour is
 *      allowed to appear in the reading body.
 *
 * The archetype name inside 「」 is underlined wherever it appears: the card is
 * titled with that name, and the closing beat returns to it.
 *
 * The tokenizer never rewrites text — `segments.map(s => s.text).join('')` is
 * always the input. Unfamiliar phrasing simply yields one plain segment, which
 * is why a model-written beat that ignores the house rhythm still renders.
 */

export type ReadingTone = 'text' | 'key' | 'band' | 'name'

export interface ReadingSegment {
  text: string
  tone: ReadingTone
}

export interface ReadingEmphasisOptions {
  /** The lead is already display-sized, so it takes no frame emphasis. */
  frame?: boolean
}

// A frame longer than this stops being a label and becomes the sentence.
const FRAME_MAX_WITH_COLON = 20
const FRAME_MAX_WITH_COMMA = 14

const NAME_TOKEN = /「[^」]{1,12}」/
const BAND_TOKEN = /最省力|最费劲|都在高位|整体偏低/

function takeFrame(beat: string): string {
  const colon = beat.match(/^([^：:]{2,}[：:])/)
  if (colon && colon[1].length <= FRAME_MAX_WITH_COLON) return colon[1]

  const comma = beat.match(/^([^，,]{2,}[，,])/)
  if (comma && comma[1].length <= FRAME_MAX_WITH_COMMA) return comma[1]

  return ''
}

export function buildReadingSegments(
  beat: string,
  options: ReadingEmphasisOptions = {},
): ReadingSegment[] {
  const text = beat.trim()
  if (!text) return []

  const segments: ReadingSegment[] = []
  const frame = options.frame === false ? '' : takeFrame(text)
  if (frame) {
    segments.push({ text: frame, tone: 'key' })
  }

  const rest = frame ? text.slice(frame.length) : text
  const tokenPattern = new RegExp(`${NAME_TOKEN.source}|${BAND_TOKEN.source}`, 'g')
  let cursor = 0

  for (const match of rest.matchAll(tokenPattern)) {
    const at = match.index ?? 0
    if (at > cursor) {
      segments.push({ text: rest.slice(cursor, at), tone: 'text' })
    }
    segments.push({
      text: match[0],
      tone: match[0].startsWith('「') ? 'name' : 'band',
    })
    cursor = at + match[0].length
  }

  if (cursor < rest.length) {
    segments.push({ text: rest.slice(cursor), tone: 'text' })
  }

  return segments
}
