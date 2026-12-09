/**
 * Persona line copy.
 *
 * Design: docs/design/profession-persona-system-20261201.md §7 + §9.
 *
 * Hard rules enforced by content review:
 * - never promise an outcome (吃香 / 适合你 / 会受欢迎)
 * - never use a percentage or a score
 * - "同行" only appears in the difference state, and only as a comparison of
 *   work situations, not of people's worth
 * - one sentence, ≤ 24 Chinese characters
 */
import type { PersonaPriorVerdict } from './personaPrior'
import type { PersonaTrait } from './traitRules'

type Band = 'high' | 'low'

export const TYPICAL_COPY: Partial<Record<PersonaTrait, Record<Band, string>>> = {
  affinity: {
    high: '同行大多会先听对方说完',
    low: '同行不用一直找话题',
  },
  openness: {
    high: '同行习惯先接收新信息再判断',
    low: '这套流程里，按既有做法更常见',
  },
  conscientiousness: {
    high: '同行多半会先检查一遍再开口',
    low: '这件事上，先做再改更常见',
  },
  emotionalStability: {
    high: '同行对突发状况通常比较平',
    low: '同行对风险普遍更警觉',
  },
  extraversion: {
    high: '同行在桌上大多先开口',
    low: '同行多数时间不用主动热场',
  },
  positivity: {
    high: '同行更习惯把话说得有余地',
    low: '同行很少把不高兴说出来',
  },
}

const DIFFERENCE_COPY: Partial<Record<PersonaTrait, Record<Band, string>>> = {
  affinity: {
    high: '同行多半先接话，你会先把事说清',
    low: '同行习惯先寒暄，你更直接进入正题',
  },
  openness: {
    high: '同行按经验走，你更想先试试新的',
    low: '同行爱试新方法，你更信验证过的那套',
  },
  conscientiousness: {
    high: '同行交得快，你会多检查一遍',
    low: '同行会反复核对，你更愿意先交出去',
  },
  emotionalStability: {
    high: '同行对风险更紧绷，你反而比较松',
    low: '同行看起来更稳，你对风险更敏感',
  },
  extraversion: {
    high: '同行多半收着，你在局里会先热场',
    low: '同行更爱开口，你更习惯先听',
  },
  positivity: {
    high: '同行说得更谨慎，你会先笑一下',
    low: '同行更爱热闹，你更少把情绪挂脸上',
  },
}

/**
 * Mid-band priors carry no information: "this job neither raises nor lowers
 * this trait" cannot produce a sentence worth reading. Only the two ends speak.
 */
const HIGH_BAND = 60
const LOW_BAND = 40

export type PersonaBand = Band

/**
 * The band is the single decision both the sentence and the veto key derive
 * from. Keeping it in one place means a copy change can never leave the key
 * describing a different claim than the one the user rejected.
 */
export function resolvePersonaBand(verdict: PersonaPriorVerdict): PersonaBand | null {
  if (verdict.state === 'silent') {
    return null
  }

  const { priorScore, userScore } = verdict

  if (verdict.state === 'typical') {
    if (priorScore >= HIGH_BAND) return 'high'
    if (priorScore <= LOW_BAND) return 'low'
    return null
  }

  return userScore >= priorScore ? 'high' : 'low'
}

function personaCopyFor(verdict: PersonaPriorVerdict): Record<Band, string> | undefined {
  if (verdict.state === 'silent') {
    return undefined
  }
  return verdict.state === 'typical' ? TYPICAL_COPY[verdict.trait] : DIFFERENCE_COPY[verdict.trait]
}

export function buildPersonaLine(verdict: PersonaPriorVerdict): string | null {
  const band = resolvePersonaBand(verdict)
  if (!band) {
    return null
  }
  return personaCopyFor(verdict)?.[band] ?? null
}

/**
 * Stable identity of the claim behind the line, e.g. `extraversion:high`.
 * Only produced when a line would actually render, so veto storage can never
 * hold a key the user never saw.
 */
export function buildPersonaKey(verdict: PersonaPriorVerdict): string | null {
  if (verdict.state === 'silent') {
    return null
  }
  const band = resolvePersonaBand(verdict)
  if (!band) {
    return null
  }
  if (!personaCopyFor(verdict)?.[band]) {
    return null
  }
  return `${verdict.trait}:${band}`
}

export type AcoexpScores = Partial<Record<'A' | 'O' | 'C' | 'E' | 'X' | 'P', number | null>>

/**
 * Maps the assessment's ACOEXP keys onto the trait names used by the prior
 * table. Keeping this adapter explicit means a future key rename fails loudly
 * instead of silently producing a flat prior.
 */
export function acoexpToPersonaScores(
  scores: AcoexpScores | null | undefined,
): Partial<Record<PersonaTrait, number | null>> | null {
  if (!scores) {
    return null
  }
  return {
    affinity: scores.A ?? null,
    openness: scores.O ?? null,
    conscientiousness: scores.C ?? null,
    emotionalStability: scores.E ?? null,
    extraversion: scores.X ?? null,
    positivity: scores.P ?? null,
  }
}
