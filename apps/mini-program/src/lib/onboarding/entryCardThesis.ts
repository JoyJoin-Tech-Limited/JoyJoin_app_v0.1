/**
 * The entry card makes at most three claims: what you do, which archetype you
 * are, and one interest you will actually talk about. Everything else on the
 * card is either context (name/age/city) or a dead assertion we deleted.
 *
 * The builder is deliberately total: any missing fact simply drops out, and a
 * single fact never gets a separator or a usage sentence. The page owns the
 * "补充资料" empty state, so this function does not invent one.
 */
export interface EntryCardThesisInput {
  occupationLabel?: string | null
  archetypeName?: string | null
  topInterest?: string | null
}

export interface EntryCardThesis {
  facts: string[]
  usageLine: string | null
  degraded: boolean
}

export const ENTRY_CARD_FACT_SEPARATOR = ' · '

const USAGE_LINE_FULL = '三件事都能直接拿来开场'
const USAGE_LINE_TWO = '两件事，够开个头了'

function clean(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function buildEntryCardThesis(input: EntryCardThesisInput): EntryCardThesis {
  const occupation = clean(input.occupationLabel)
  const archetype = clean(input.archetypeName)
  const interest = clean(input.topInterest)
  const interestFact = interest ? `${interest}必聊` : ''

  const facts = [occupation, archetype, interestFact].filter((fact, index, all) => {
    return Boolean(fact) && all.indexOf(fact) === index
  })

  const usageLine =
    facts.length >= 3 ? USAGE_LINE_FULL : facts.length === 2 ? USAGE_LINE_TWO : null

  return {
    facts,
    usageLine,
    degraded: facts.length < 3,
  }
}
