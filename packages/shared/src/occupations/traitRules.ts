/**
 * Situation → tendency rules.
 *
 * Design: docs/design/profession-persona-system-20261201.md §5.2.
 *
 * A rule is allowed only when the causal sentence in `basis` is defensible on
 * its own, without the occupation's prestige or stereotype. That is why this
 * table is short: six situational dimensions cannot honestly produce twenty
 * rules, and positivity has no defensible work-structure cause at all, so it
 * never gets a prior (the copy exists, the inference does not).
 *
 * Trait keys are the ACOEXP dimensions the product actually measures
 * (see packages/shared/src/personality), NOT HEXACO names.
 */
import type { WorkStructure, WorkStructureDim } from './workStructure'

export const PERSONA_TRAITS = [
  'affinity',
  'openness',
  'conscientiousness',
  'emotionalStability',
  'extraversion',
  'positivity',
] as const

export type PersonaTrait = (typeof PERSONA_TRAITS)[number]

export type TraitRule = {
  dim: WorkStructureDim
  trait: PersonaTrait
  /** -1 .. 1. Sign carries the direction, magnitude the strength. */
  weight: number
  basis: string
}

export const TRAIT_RULES: TraitRule[] = [
  {
    dim: 'precision',
    trait: 'conscientiousness',
    weight: 0.8,
    basis: '容错空间小的岗位，通常训练出先检查再交付的习惯',
  },
  {
    dim: 'stakes',
    trait: 'conscientiousness',
    weight: 0.35,
    basis: '后果显性的岗位，事前准备会变成默认动作',
  },
  {
    dim: 'stakes',
    trait: 'emotionalStability',
    weight: -0.35,
    basis: '长期在高后果环境里工作，对风险的警觉会更高（不等于焦虑）',
  },
  {
    dim: 'coordination',
    trait: 'affinity',
    weight: 0.55,
    basis: '每天要和多方差错对齐的人，通常更习惯先接住对方的说法',
  },
  {
    dim: 'coordination',
    trait: 'extraversion',
    weight: 0.25,
    basis: '协调密度高的岗位，开口成本会被反复练习而降低',
  },
  {
    dim: 'persuasion',
    trait: 'extraversion',
    weight: 0.5,
    basis: '需要反复对客或对上表达的人，更常处在主动开口的位置',
  },
  {
    dim: 'ambiguity',
    trait: 'openness',
    weight: 0.5,
    basis: '信息不完整是常态的岗位，能容忍模糊才做得下去',
  },
  {
    dim: 'novelty',
    trait: 'openness',
    weight: 0.4,
    basis: '工作对象频繁更换的岗位，对新刺激的接受度会被拉高',
  },
]

export type TraitPrior = {
  /** 0-100, same scale as the ACOEXP result screen. */
  scores: Partial<Record<PersonaTrait, number>>
  /** Number of rules that contributed to each trait. */
  support: Partial<Record<PersonaTrait, number>>
}

const TRAITS: PersonaTrait[] = [
  'affinity',
  'openness',
  'conscientiousness',
  'emotionalStability',
  'extraversion',
  'positivity',
]

/**
 * `prior = 50 + 50 * Σ(w × centered(dim)) / Σ|w|`, where
 * `centered(dim) = (dim - 0.5) × 2`.
 *
 * Centering matters: without it, any job scoring 0.7 on a dimension would
 * produce an 80+ prior and every user would read as "atypical", which is the
 * opposite of information.
 */
export function computeTraitPrior(structure: WorkStructure): TraitPrior {
  const weightSums = new Map<PersonaTrait, number>()
  const absSums = new Map<PersonaTrait, number>()
  const support = new Map<PersonaTrait, number>()

  for (const rule of TRAIT_RULES) {
    const raw = structure[rule.dim]
    const centered = (raw - 0.5) * 2
    weightSums.set(rule.trait, (weightSums.get(rule.trait) ?? 0) + rule.weight * centered)
    absSums.set(rule.trait, (absSums.get(rule.trait) ?? 0) + Math.abs(rule.weight))
    support.set(rule.trait, (support.get(rule.trait) ?? 0) + 1)
  }

  const scores: Partial<Record<PersonaTrait, number>> = {}
  const supportOut: Partial<Record<PersonaTrait, number>> = {}
  for (const trait of TRAITS) {
    const abs = absSums.get(trait) ?? 0
    if (abs === 0) continue
    const raw = 50 + (50 * (weightSums.get(trait) ?? 0)) / abs
    scores[trait] = Math.round(Math.min(100, Math.max(0, raw)))
    supportOut[trait] = support.get(trait) ?? 0
  }

  return { scores, support: supportOut }
}
