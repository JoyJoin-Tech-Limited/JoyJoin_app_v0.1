import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Provenance lock for the 气场精读 fact card.
 *
 * Why a source-lock test instead of importing the builder: the card is assembled
 * inside `xiaoyueAnalysisService.ts` by a module-private function, and the rule we
 * need to protect is not runtime behaviour — it is that every beat declares where
 * its material came from. Without that tag, rewriting the remaining eleven
 * archetypes can drift into sentences the reader's answers never supported.
 */
const SERVICE_PATH = resolve(__dirname, '..', 'xiaoyueAnalysisService.ts')

function readService(): string {
  return readFileSync(SERVICE_PATH, 'utf8')
}

function extractBeatsBlock(source: string): string {
  const start = source.indexOf('const beats: ReadingFactCardBeat[] = [')
  expect(start, 'beats array not found — did the fact card move?').toBeGreaterThan(-1)
  const end = source.indexOf('\n  ];', start)
  expect(end, 'beats array is not closed as expected').toBeGreaterThan(start)
  return source.slice(start, end)
}

function beatChunks(block: string): Array<{ key: string; chunk: string }> {
  const keyPattern = /key:\s*'([a-z]+)'/g
  const matches = [...block.matchAll(keyPattern)]
  return matches.map((match, index) => {
    const from = match.index ?? 0
    const to = index + 1 < matches.length ? (matches[index + 1].index ?? block.length) : block.length
    return { key: match[1], chunk: block.slice(from, to) }
  })
}

describe('reading beat provenance', () => {
  it('tags all eight beats with an explicit source', () => {
    const chunks = beatChunks(extractBeatsBlock(readService()))

    expect(chunks.map((chunk) => chunk.key)).toEqual([
      'name',
      'scene',
      'reason',
      'misread',
      'condition',
      'shape',
      'order',
      'practice',
    ])

    for (const { key, chunk } of chunks) {
      expect(chunk, `beat "${key}" is missing a source tag`).toMatch(
        /source:\s*'(archetype|traits|evidence)'/,
      )
    }
  })

  it('marks only the trait-derived beats as traits', () => {
    const chunks = beatChunks(extractBeatsBlock(readService()))
    const traitsBeats = chunks
      .filter(({ chunk }) => /source:\s*'traits'/.test(chunk))
      .map(({ key }) => key)

    // shape reads snapshot.traitLens, order reads snapshot.tensionLine. Every
    // other beat is per-archetype copy today.
    expect(traitsBeats.sort()).toEqual(['order', 'shape'])
  })

  it('does not claim evidence without a question-id trail', () => {
    const block = extractBeatsBlock(readService())

    // `evidence` is reserved for beats that can name the questions and options
    // behind them. Nothing is wired to that layer yet, so a stray tag would be a
    // promise the card cannot keep.
    expect(block).not.toMatch(/source:\s*'evidence'/)
  })

  it('keeps digits out of archetype copy', () => {
    const chunks = beatChunks(extractBeatsBlock(readService()))

    for (const { key, chunk } of chunks) {
      if (/source:\s*'traits'/.test(chunk)) continue
      // Copy is pulled from the curated snapshot, not the trait numbers; a digit
      // here means a score leaked into a sentence about a person.
      expect(chunk, `beat "${key}" must not print a number`).not.toMatch(/facts:\s*\[[^\]]*\d/)
    }
  })

  it('declares the source union on the beat contract', () => {
    const source = readService()

    expect(source).toMatch(
      /source:\s*'archetype'\s*\|\s*'traits'\s*\|\s*'evidence'/,
    )
  })
})
