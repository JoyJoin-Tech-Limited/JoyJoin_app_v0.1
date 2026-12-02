import { describe, expect, it } from 'vitest'

import { archetypeRegistry } from '../archetypeRegistry'
import { ARCHETYPE_CANONICAL_ORDER } from '../archetypeNames'

/**
 * `hiddenStrength` is the atmosphere card's second line. It used to explain a
 * trait ("你的情绪稳定性其实是后天修炼的结果") instead of showing a moment the
 * reader could recognize. This ratchet keeps the photograph-test shape: one
 * occasion, one action, one consequence.
 */
const BANNED_FRAMES = [
  '你比想象中',
  '其实是',
  '很多人',
  '天生',
  '核心要素',
  '核心技能',
  '极具魅力',
  '甚至当事人',
]

describe('archetype atmosphere copy', () => {
  it('hiddenStrength shows a concrete scene instead of an evaluative frame', () => {
    for (const archetype of ARCHETYPE_CANONICAL_ORDER) {
      const text = archetypeRegistry[archetype].insights.hiddenStrength

      expect(text, `missing hiddenStrength for ${archetype}`).toBeTruthy()
      expect(text.includes('你'), `${archetype} must address the reader`).toBe(true)
      expect(text.endsWith('。'), `${archetype} must end with a stop`).toBe(true)

      for (const frame of BANNED_FRAMES) {
        expect(text, `${archetype} still uses "${frame}"`).not.toContain(frame)
      }
    }
  })
})
