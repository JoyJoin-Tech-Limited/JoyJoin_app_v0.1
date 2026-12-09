import { buildEntryCardThesis, type EntryCardThesis } from './entryCardThesis'

/**
 * entryCardFace — everything the entry card face claims, derived in one place.
 *
 * The card says three things and one usage sentence (spec §9). The page must
 * not re-derive any of it: the fact line comes from `buildEntryCardThesis`
 * verbatim, and this module only decides
 *
 *  - which interest got promoted (and therefore must leave the heat list),
 *  - where `lifeStage` belongs (identity run, never the industry row),
 *  - when the heat chapter has nothing left to show.
 *
 * Total function: missing or blank inputs degrade to fewer facts, never to a
 * dangling separator and never to a lost interest.
 */

export interface EntryCardFaceInterestRow {
  topicId: string
  label: string
  level: 1 | 2 | 3
}

export interface EntryCardFaceInput {
  /** Occupation fact source. Empty/blank → the fact drops out (行业 never fills it). */
  occupationLabel?: string | null
  /** Archetype display name (e.g. 靠谱大象). */
  archetypeName?: string | null
  /** Ranked card-face interest rows; the first row is the promotion candidate. */
  interests?: readonly EntryCardFaceInterestRow[] | null
  /** 性别 / 年龄 / 城市 — the run the fact line sits under. */
  identityFacts?: readonly (string | null | undefined)[] | null
  /** 人生阶段 (职场新人 / 学生党 …). Joins the identity run, not the industry row. */
  lifeStage?: string | null
}

export interface EntryCardFace {
  /** Dot-joined identity run, `lifeStage` folded in (blank → ''). */
  identityLine: string
  /**
   * The same run as discrete facts, in display order. The Profile meta row
   * renders these with a hairline separator instead of ` · `, but the page
   * never re-derives them — `identityLine` stays the single string owner.
   */
  identityParts: string[]
  /** The fact line + usage sentence. `facts: []` → the page renders nothing. */
  thesis: EntryCardThesis
  /** The interest that became a fact ('' when none was promoted). */
  promotedInterest: string
  /** Card-face heat rows with the promoted interest already removed. */
  heatRows: EntryCardFaceInterestRow[]
  /**
   * True when there were interests on the face but every one of them was
   * promoted — the heat chapter must not render its head over an empty body.
   */
  interestsFullyPromoted: boolean
}

const IDENTITY_SEPARATOR = ' · '

function clean(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function buildEntryCardFace(input: EntryCardFaceInput): EntryCardFace {
  const occupationLabel = clean(input.occupationLabel)
  const archetypeName = clean(input.archetypeName)
  const interests = (input.interests ?? []).filter((row) => clean(row.label) !== '')
  const promotionCandidate = clean(interests[0]?.label)

  const thesis = buildEntryCardThesis({
    occupationLabel,
    archetypeName,
    topInterest: promotionCandidate,
  })

  // A fact only exists when the builder kept it — dedupe can drop an interest
  // that repeats the occupation/archetype verbatim. Deriving this from the
  // builder (instead of re-implementing `${interest}必聊`) keeps one owner for
  // the suffix, and means an unclaimed interest stays visible in the heat list.
  const factsWithoutInterest = buildEntryCardThesis({
    occupationLabel,
    archetypeName,
    topInterest: null,
  }).facts
  const promotedInterest =
    promotionCandidate && thesis.facts.length > factsWithoutInterest.length
      ? promotionCandidate
      : ''

  const identityRun = [
    ...(input.identityFacts ?? []),
    input.lifeStage,
  ]
    .map(clean)
    .filter((item, index, all) => {
      if (!item) return false
      if (all.indexOf(item) !== index) return false
      // One fact, one home: a lifeStage that repeats a fact (学生 / 学生党
      // collapsing onto the 学生 occupation label) is already on the card.
      return !thesis.facts.includes(item)
    })

  const heatRows = promotedInterest
    ? interests.filter((row) => clean(row.label) !== promotedInterest)
    : [...interests]

  return {
    identityLine: identityRun.join(IDENTITY_SEPARATOR),
    identityParts: identityRun,
    thesis,
    promotedInterest,
    heatRows,
    interestsFullyPromoted: interests.length > 0 && heatRows.length === 0,
  }
}
