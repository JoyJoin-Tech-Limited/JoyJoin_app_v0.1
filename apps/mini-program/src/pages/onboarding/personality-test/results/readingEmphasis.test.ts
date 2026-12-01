/**
 * Source-lock for the reading's legacy inline emphasis (rewritten 2026-12-01).
 *
 * v2 payloads carry server-segmented spans, so this module only runs for older
 * readings. It used to tint 最费劲 with the brand accent — the sentence about a
 * limitation became the loudest thing on the card. What is pinned here:
 *
 *   1. the frame clause (`key`) — structure, not colour
 *   2. deficit vocabulary → `caution` (muted, never accented)
 *   3. `「…」` → `name` (a label, no underline: nothing is tappable)
 *   4. `“…”` → `conclusion` (the only accent-eligible fragment)
 *
 * Plus the invariant that matters more than any of them: the tokenizer never
 * drops or rewrites a character.
 */
import { describe, expect, it } from 'vitest'
import { buildReadingSegments } from './readingEmphasis'

const ELEPHANT_BEATS = [
  '「靠谱大象」不是老实。是你习惯先把重的接过来，等别人发现，事情已经落地了。象群走路会等走得慢的那只，没有谁下令。你身上最像它的地方是，你会自动放慢，而且不觉得这是牺牲。',
  '出岔子的时候你说话反而更慢，先问的不是“怎么搞的”，是“现在缺什么”。',
  '不确定的部分你先自己消化，交出去的都是能用的。别人看到的稳，是你提前替它试过一遍。',
  '你咽下去的那些不确定，别人当你不需要帮忙。有人说“你怎么不早说”，你想了想，说“也没多大事”。',
  '让你不必一直兜底的，是有人在你开口之前，就把你那份也算进去了。',
  '六项排下来，责任心最省力。开放性最费劲，你更信已经走通的那条路。',
  '把事办稳排在把话递出去前面。别人说你像「靠谱大象」，大概就是从这儿看出来的。',
  '想动一下的话，第一次开口就说“这个我需要搭把手”。你会发现没人因此觉得你不行。',
]

describe('buildReadingSegments', () => {
  it('marks the archetype name as a label in the lead without a frame', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[0], { frame: false })

    expect(segments[0]).toEqual({ text: '「靠谱大象」', tone: 'name' })
    expect(segments.filter((segment) => segment.tone === 'key')).toHaveLength(0)
  })

  it('marks the frame clause before a colon', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[1])

    expect(segments[0]).toEqual({ text: '出岔子的时候你说话反而更慢，', tone: 'key' })
  })

  it('marks a short comma frame when the beat has no colon', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[3])

    expect(segments[0]).toEqual({ text: '你咽下去的那些不确定，', tone: 'key' })
  })

  it('leaves a long opening clause plain instead of bolding half the sentence', () => {
    const beat = '这是一个完全没有标点而且开头就长得超过十四个字的句子'
    const segments = buildReadingSegments(beat)

    expect(segments).toEqual([{ text: beat, tone: 'text' }])
  })

  it('mutes deficit vocabulary instead of accenting it', () => {
    // The reported bug: 最费劲 printed in the brand accent. It is now a muted
    // segment and never a `key` or `conclusion` one. 最省力 stays plain prose —
    // a score is not a takeaway, in either direction.
    const segments = buildReadingSegments(ELEPHANT_BEATS[5])
    const caution = segments.filter((segment) => segment.tone === 'caution')

    expect(caution.map((segment) => segment.text)).toEqual(['最费劲'])
    expect(segments.some((segment) => segment.tone === 'conclusion')).toBe(false)
    expect(segments.filter((segment) => segment.tone === 'key')).toHaveLength(1)
    expect(segments[0]).toEqual({ text: '六项排下来，', tone: 'key' })
  })

  it('gives the accent to real speech, not to a score', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[7])
    const conclusion = segments.filter((segment) => segment.tone === 'conclusion')

    expect(conclusion.map((segment) => segment.text)).toEqual(['“这个我需要搭把手”'])
  })

  it('returns the name inside the closing beat as its own segment', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[6])

    expect(segments.some((segment) => segment.tone === 'name')).toBe(true)
    expect(segments.find((segment) => segment.tone === 'name')?.text).toBe('「靠谱大象」')
  })

  it('never loses or rewrites a character, whatever the phrasing', () => {
    for (const beat of [...ELEPHANT_BEATS, '', '  ', '只有一句话没有标点']) {
      const segments = buildReadingSegments(beat)
      expect(segments.map((segment) => segment.text).join('')).toBe(beat.trim())
    }
  })
})
