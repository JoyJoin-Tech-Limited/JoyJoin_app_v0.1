/**
 * Source-lock for the reading's inline emphasis (2026-12-01).
 *
 * The card prints eight prose beats with no markup, so emphasis has to be
 * derived from the sentences themselves. These cases pin the two rules that
 * carry it — the frame clause before `：`/`，`, and the judgement words that
 * close the reading — plus the one invariant that matters more than either: the
 * tokenizer never drops a character, whatever the model wrote.
 */
import { describe, expect, it } from 'vitest'
import { buildReadingSegments } from './readingEmphasis'

const ELEPHANT_BEATS = [
  '「靠谱大象」给人第一印象是稳，但稳只是表面——事情还没乱，你已经想好了第二步。象群走路会等走得慢的那只，没有谁下令。你身上最像它的地方是，你会自动放慢，而且不觉得这是牺牲。',
  '在人群里，你趋向于先让人安心：你在的时候，房间不会突然散掉。别人说不上来为什么，只是待着更安心。',
  '你判断一件事要不要接过来，看的是“接下来做什么”——别人还在挑话题，你已经在给这件事找个落点。',
  '这套方式的代价是，你可能一直在做那个不出声的承重墙。久了，别人会把这份稳当成默认配置。',
  '能让你松下来的，是有人也替你兜一次底，而不是永远由你来收尾。',
  '这次六项排下来，责任心和情绪稳定性最省力，外向性最费劲。责任心那一头是答应下来的事，你会自己落地，外向性那一头是你先听，话留在后面；中间的亲和力、正能量性、开放性按场合调度。',
  '把事办稳排在把话递出去前面——这个先后顺序，和「靠谱大象」是同一个走向。',
  '想试的话，先开口说一句“这一步我需要搭把手”，再动手。',
]

describe('buildReadingSegments', () => {
  it('underlines the archetype name in the lead without a frame', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[0], { frame: false })

    expect(segments[0]).toEqual({ text: '「靠谱大象」', tone: 'name' })
    expect(segments.filter((segment) => segment.tone === 'key')).toHaveLength(0)
  })

  it('marks the frame clause before a colon', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[1])

    expect(segments[0]).toEqual({ text: '在人群里，你趋向于先让人安心：', tone: 'key' })
  })

  it('marks a short comma frame when the beat has no colon', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[3])

    expect(segments[0]).toEqual({ text: '这套方式的代价是，', tone: 'key' })
  })

  it('leaves a long opening clause plain instead of bolding half the sentence', () => {
    const beat = '这是一个完全没有标点而且开头就长得超过十四个字的句子'
    const segments = buildReadingSegments(beat)

    expect(segments).toEqual([{ text: beat, tone: 'text' }])
  })

  it('tints the judgement words in the six-dimension beat', () => {
    const segments = buildReadingSegments(ELEPHANT_BEATS[5])
    const bands = segments.filter((segment) => segment.tone === 'band')

    expect(bands.map((segment) => segment.text)).toEqual(['最省力', '最费劲'])
    expect(segments[0]).toEqual({ text: '这次六项排下来，', tone: 'key' })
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
