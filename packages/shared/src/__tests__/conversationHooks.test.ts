import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { OCCUPATIONS } from '../occupations'
import {
  CONVERSATION_HOOKS,
  hashHookSeed,
  selectConversationHook,
} from '../occupations/conversationHooks'

const CLAIM_VOCAB = /吃香|适合|大概率|一定会|你们这行|%|收入|职级/
const EMOJI_PATTERN = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u

describe('conversation hooks — table integrity', () => {
  it('only references canonical occupation ids', () => {
    const canonical = new Set(OCCUPATIONS.map((occupation) => occupation.id))
    for (const row of CONVERSATION_HOOKS) {
      for (const id of row.occupationIds) {
        expect(canonical.has(id)).toBe(true)
      }
    }
  })

  it('gives every entry at least one hook and an avoid list', () => {
    for (const row of CONVERSATION_HOOKS) {
      expect(row.hooks.length).toBeGreaterThan(0)
      expect(row.avoid?.length ?? 0).toBeGreaterThan(0)
    }
  })

  it('keeps every hook short, claim-free and emoji-free', () => {
    for (const row of CONVERSATION_HOOKS) {
      for (const hook of row.hooks) {
        expect(hook.length).toBeLessThanOrEqual(14)
        expect(CLAIM_VOCAB.test(hook)).toBe(false)
        expect(EMOJI_PATTERN.test(hook)).toBe(false)
      }
    }
  })
})

describe('conversation hooks — deterministic selection', () => {
  it('is stable for the same user and pool', () => {
    const input = {
      standardizedOccupationId: 'investment_banker',
      userId: 'user-1',
      poolId: 'pool-1',
    }
    expect(selectConversationHook(input)).toEqual(selectConversationHook(input))
  })

  it('can surface a different angle in another pool', () => {
    const hooks = new Set<string>()
    for (let i = 0; i < 8; i += 1) {
      const match = selectConversationHook({
        standardizedOccupationId: 'investment_banker',
        userId: 'user-1',
        poolId: `pool-${i}`,
      })
      if (match) hooks.add(match.hook)
    }
    expect(hooks.size).toBeGreaterThan(1)
  })

  it('falls back to the industry category for uncovered occupations', () => {
    const match = selectConversationHook({
      occupationId: '投行',
      industryCategory: 'finance',
      userId: 'user-1',
      poolId: 'pool-1',
    })
    expect(match?.matchedBy).toBe('category')
    expect(match?.confidence).toBe(0.55)
    expect(match?.hook.length).toBeGreaterThan(0)
  })

  it('returns null when neither occupation nor category is covered', () => {
    expect(
      selectConversationHook({ occupationId: '某个新职业', userId: 'u', poolId: 'p' }),
    ).toBeNull()
  })

  it('ignores an empty occupation id and still uses the category', () => {
    const match = selectConversationHook({
      occupationId: '   ',
      industryCategory: 'tech',
      userId: 'u',
      poolId: 'p',
    })
    expect(match?.matchedBy).toBe('category')
  })

  it('is deterministic regardless of seed length', () => {
    expect(hashHookSeed('a:b')).toBe(hashHookSeed('a:b'))
    expect(hashHookSeed('a:b')).toBeGreaterThanOrEqual(0)
  })
})

describe('conversation hooks — matching boundary', () => {
  it('is never imported by the matching service', () => {
    const matchingSource = readFileSync(
      new URL('../../../../apps/server/src/poolMatchingService.ts', import.meta.url),
      'utf8',
    )
    expect(matchingSource).not.toContain('conversationHooks')
    expect(matchingSource).not.toContain('personaPrior')
    expect(matchingSource).not.toContain('buildPersonaLine')
  })
})
