import { describe, expect, it } from 'vitest';

import {
  PROFESSION_ASK_MAX_CANDIDATES,
  PROFESSION_ASK_QUESTION,
  buildProfessionAsk,
  findLexicalOccupationMatches,
  isCompanyDominatedInput,
} from '../lib/professionAsk';

/**
 * Evidence-triggered clarifying question (visual spec §4.4).
 *
 * The card may only ask when we *heard a role word*. These cases lock the two
 * failure modes that motivated the module: a pure employer name producing a
 * fake shortlist, and a generic word (工程师/算法) fabricating one.
 */
describe('professionAsk · company names never trigger a question', () => {
  it('treats a bare brand as employer, not role', () => {
    expect(isCompanyDominatedInput('大疆')).toBe(true)
    expect(isCompanyDominatedInput('在大疆上班')).toBe(true)
    expect(isCompanyDominatedInput('字节跳动')).toBe(true)
    expect(isCompanyDominatedInput('在字节做事的')).toBe(true)
  })

  it('does not treat everything as a company name', () => {
    expect(isCompanyDominatedInput('机器人工程师')).toBe(false)
    expect(isCompanyDominatedInput('')).toBe(false)
  })

  it('returns no question for a pure brand', () => {
    expect(buildProfessionAsk('大疆', null)).toBeNull()
    expect(buildProfessionAsk('在大疆上班', 'robotics_engineer')).toBeNull()
  })
})

describe('professionAsk · evidence produces a closed shortlist', () => {
  it('puts the robotics catalogue entry first for 具身智能', () => {
    const ask = buildProfessionAsk('做具身智能的', null)

    expect(ask).not.toBeNull()
    expect(ask!.question).toBe(PROFESSION_ASK_QUESTION)
    expect(ask!.allowSkip).toBe(true)
    expect(ask!.candidates[0].id).toBe('robotics_engineer')
    expect(ask!.candidates.length).toBeLessThanOrEqual(PROFESSION_ASK_MAX_CANDIDATES)
    // The old category-narrowed path could answer 机器学习工程师 here.
    expect(ask!.candidates.some((candidate) => candidate.id === 'embodied_ai')).toBe(true)
  })

  it('asks when a brand is attached to a role word', () => {
    const ask = buildProfessionAsk('大疆机器人工程师', null)

    expect(ask).not.toBeNull()
    expect(ask!.candidates[0].id).toBe('robotics_engineer')
  })

  it('caps the shortlist and stays deterministic', () => {
    const first = findLexicalOccupationMatches('设计师')
    const second = findLexicalOccupationMatches('设计师')

    expect(first.length).toBeGreaterThan(0)
    expect(first.length).toBeLessThanOrEqual(PROFESSION_ASK_MAX_CANDIDATES)
    expect(first.map((candidate) => candidate.id)).toEqual(
      second.map((candidate) => candidate.id),
    )
  })
})

describe('professionAsk · silence is the default', () => {
  it('never fabricates a shortlist from a generic word', () => {
    expect(findLexicalOccupationMatches('工程师')).toEqual([])
    expect(buildProfessionAsk('工程师', null)).toBeNull()
  })

  it('never asks for blank input', () => {
    expect(buildProfessionAsk('   ', null)).toBeNull()
    expect(buildProfessionAsk('', 'robotics_engineer')).toBeNull()
  })

  it('stays silent when the evidence already collapsed to the resolved role', () => {
    // One candidate, and it is the role we resolved → nothing to disambiguate.
    expect(buildProfessionAsk('机器人工程师', 'robotics_engineer')).toBeNull()
  })

  it('still asks when a single candidate is unresolved', () => {
    const ask = buildProfessionAsk('机器人工程师', null)

    expect(ask).not.toBeNull()
    expect(ask!.candidates).toHaveLength(1)
    expect(ask!.candidates[0].id).toBe('robotics_engineer')
  })
})
