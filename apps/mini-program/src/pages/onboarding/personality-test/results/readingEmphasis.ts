/**
 * Legacy fallback emphasis for the 气场精读 reading (rewritten 2026-12-01).
 *
 * v2 payloads arrive pre-segmented (`reading.beats[].spans`), so this module
 * only runs for readings written before that contract. It used to have a
 * keyword list that painted 最费劲 in the brand accent — the one sentence about
 * a limitation became the loudest thing on the card. Emphasis is a claim about
 * what a sentence means, and a lexicon cannot make that claim.
 *
 * What survives is punctuation-only structure:
 *
 *   1. The frame clause — the opening `……：` (or a short `……，`) that names what
 *      the beat is about. `key`: full ink, no accent.
 *   2. Deficit vocabulary (shared list) — `caution`: muted ink, never accented,
 *      never bold. Naming a weak spot must not raise its voice.
 *   3. The archetype name in 「」 — `name`: a quiet label, no underline. It is
 *      not tappable, so it must not look tappable.
 *   4. Real speech in “…” — `conclusion`: the one accent-eligible fragment,
 *      because it is the line the reader would actually say.
 *
 * The tokenizer never rewrites text — `segments.map(s => s.text).join('')` is
 * always the input. Unfamiliar phrasing yields one plain segment.
 */

import { READING_DEFICIT_WORDS } from '@shared/personality/readingBeats'

export type ReadingTone = 'text' | 'key' | 'caution' | 'name' | 'conclusion'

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
const SPOKEN_TOKEN = /“[^”]{2,24}”/
const DEFICIT_TOKEN = new RegExp(READING_DEFICIT_WORDS.join('|'))

function takeFrame(beat: string): string {
  const colon = beat.match(/^([^：:]{2,}[：:])/)
  if (colon && colon[1].length <= FRAME_MAX_WITH_COLON) return colon[1]

  const comma = beat.match(/^([^，,]{2,}[，,])/)
  if (comma && comma[1].length <= FRAME_MAX_WITH_COMMA) return comma[1]

  return ''
}

function toneOf(token: string): ReadingTone {
  if (token.startsWith('「')) return 'name'
  if (token.startsWith('“')) return 'conclusion'
  return 'caution'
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
  const tokenPattern = new RegExp(
    `${NAME_TOKEN.source}|${SPOKEN_TOKEN.source}|${DEFICIT_TOKEN.source}`,
    'g',
  )
  let cursor = 0

  for (const match of rest.matchAll(tokenPattern)) {
    const at = match.index ?? 0
    if (at > cursor) {
      segments.push({ text: rest.slice(cursor, at), tone: 'text' })
    }
    segments.push({ text: match[0], tone: toneOf(match[0]) })
    cursor = at + match[0].length
  }

  if (cursor < rest.length) {
    segments.push({ text: rest.slice(cursor), tone: 'text' })
  }

  return segments
}
