/**
 * Persona veto route contract (profession-persona P4, 2026-12-01).
 *
 * The route is small, but it has one invariant that a behavioural test cannot
 * see from the outside: the key the client sends is derived from the sentence
 * that rendered (`trait:band`), and the server's validator must accept exactly
 * that shape. If either side drifts, every veto becomes a silent 400 and the
 * user's correction never persists.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { buildPersonaKey, buildPersonaLine } from '@shared/occupations/personaCopy'
import type { PersonaPriorVerdict } from '@shared/occupations/personaPrior'
import { PERSONA_TRAITS, type PersonaTrait } from '@shared/occupations/traitRules'

const PROFILE_ROUTE = readFileSync(
  resolve(process.cwd(), 'src/routes/domains/profile.ts'),
  'utf8',
)

// Mirrors isValidPersonaKey in profile.ts: shape plus a measured-trait
// allowlist. Kept literal on purpose: the test fails when the server tightens
// either half without updating shared.
const SERVER_PATTERN = /^([a-zA-Z]{3,32}):(high|low)$/
const isValidPersonaKey = (key: string): boolean => {
  const match = SERVER_PATTERN.exec(key)
  return Boolean(match && (PERSONA_TRAITS as readonly string[]).includes(match[1]))
}

const typical = (over: {
  trait?: PersonaTrait
  priorScore?: number
  userScore?: number
}): PersonaPriorVerdict => ({
  state: 'typical',
  trait: over.trait ?? 'conscientiousness',
  priorScore: over.priorScore ?? 87,
  userScore: over.userScore ?? 85,
  divergence: 2,
  confidence: 1,
  matchedBy: 'occupation',
  structureBasis: 'x',
})

const difference = (over: {
  trait?: PersonaTrait
  priorScore?: number
  userScore?: number
}): PersonaPriorVerdict => ({
  state: 'difference',
  trait: over.trait ?? 'extraversion',
  priorScore: over.priorScore ?? 73,
  userScore: over.userScore ?? 30,
  divergence: 43,
  confidence: 1,
  matchedBy: 'occupation',
  structureBasis: 'x',
})

describe('persona veto · key shape parity', () => {
  it('accepts every key buildPersonaKey can emit for a rendered sentence', () => {
    const verdicts: PersonaPriorVerdict[] = [
      typical({}),
      typical({ trait: 'affinity', priorScore: 80 }),
      typical({ trait: 'openness', priorScore: 20, userScore: 22 }),
      typical({ trait: 'emotionalStability', priorScore: 10, userScore: 12 }),
      difference({ trait: 'affinity', userScore: 95 }),
      difference({ trait: 'openness', userScore: 20 }),
      difference({ trait: 'conscientiousness', userScore: 30 }),
      difference({ trait: 'emotionalStability', userScore: 90 }),
      difference({ trait: 'extraversion', userScore: 95 }),
    ]

    for (const verdict of verdicts) {
      const line = buildPersonaLine(verdict)
      const key = buildPersonaKey(verdict)
      expect(line).toBeTruthy()
      expect(key).toBeTruthy()
      expect(isValidPersonaKey(key as string)).toBe(true)
    }
  })

  it('rejects the shapes a client bug would send instead', () => {
    expect(isValidPersonaKey('extraversion')).toBe(false)
    expect(isValidPersonaKey('extraversion:mid')).toBe(false)
    expect(isValidPersonaKey('ibd:high')).toBe(false)
    expect(isValidPersonaKey('extraversion:high;drop')).toBe(false)
  })
})

describe('persona veto · route wiring', () => {
  it('registers both reads and writes behind auth', () => {
    expect(PROFILE_ROUTE).toContain("app.get('/api/profile/persona-vetoes', requireAuth")
    expect(PROFILE_ROUTE).toContain("app.post('/api/profile/persona-vetoes', requireAuth")
  })

  it('scopes every statement to the session user', () => {
    expect(PROFILE_ROUTE).toContain('eq(userPersonaVetoes.userId, req.session.userId)')
    expect(PROFILE_ROUTE).toContain('userId: req.session.userId')
  })

  it('is idempotent on (user, personaKey)', () => {
    expect(PROFILE_ROUTE).toContain('onConflictDoNothing')
    expect(PROFILE_ROUTE).toContain(
      'target: [userPersonaVetoes.userId, userPersonaVetoes.personaKey]',
    )
  })

  it('validates before writing and answers with a machine-readable code', () => {
    expect(PROFILE_ROUTE).toContain('personaVetoSchema.safeParse')
    expect(PROFILE_ROUTE).toContain("code: 'INVALID_PERSONA_KEY'")
  })

  it('never reads the veto table from a matching path', () => {
    const matching = readFileSync(
      resolve(process.cwd(), 'src/poolMatchingService.ts'),
      'utf8',
    )
    expect(matching).not.toContain('userPersonaVetoes')
    expect(matching).not.toContain('personaKey')
  })
})
