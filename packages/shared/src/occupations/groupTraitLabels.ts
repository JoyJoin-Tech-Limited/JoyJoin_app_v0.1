/**
 * Group trait labels — the frozen, hand-reviewed pill table for the profession
 * card. One label per (row, derived trait); the row key is an occupation id or
 * an industry-category id, whichever `lookupWorkStructure` resolved.
 *
 * Design: docs/design/profession-persona-system-20261201.md §5 (2026-12-08
 * revision). The card states 工作要求 + 群体特质 only — never a comparison
 * against the reader's measured scores.
 *
 * Why a table and not a sentence template: a template produces N rows sharing
 * one sentence ("同行多半会先检查一遍再开口" for a lawyer, a doctor and a
 * manufacturer alike), which is true of nobody. A 2–5 character label can be
 * authored per row and still stay auditable, because each label declares:
 *
 *   - `trait`  which persona trait it is allowed to name (must be in the row's
 *              derived set — labels may never invent a dimension);
 *   - `object` the semantic field it acts on, so two labels in one row cannot
 *              both talk about 风险;
 *   - `kind`   how it earns its depth. `act` only describes the behaviour and is
 *              the shallow register; a row needs at least one of
 *              cause / cost / irony to be worth showing.
 *
 * Everything above is enforced by `scripts/check/check-group-trait-labels.mjs`.
 * Editing a label means re-running that gate; runtime never generates copy.
 */
import type { PersonaTrait } from './traitRules'

/**
 * How a label earns its depth.
 * - `cause`    why the behaviour exists (错不起 — the reason, not the act)
 * - `cost`     what the trade charges for it (怕没单, 改稿不崩)
 * - `irony`    a deliberate contradiction (自己也不信, 流程即正义)
 * - `metaphor` a compressed image (数字过敏, 冷场不怕)
 * - `act`      the observable behaviour — readable but shallow, never alone
 */
export type GroupTraitLabelKind = 'cause' | 'cost' | 'irony' | 'metaphor' | 'act'

export type GroupTraitLabel = {
  text: string
  kind: GroupTraitLabelKind
  /** Semantic field. Two labels in one row must not share it. */
  object: string
}

export type GroupTraitLabelRow = Partial<Record<PersonaTrait, GroupTraitLabel>>

/**
 * Kinds that carry more than a bare behaviour. `act` only describes what is
 * visible; every other kind explains why it exists, what it costs, or compresses
 * the mechanism into an image. A row built only from `act` describes and never
 * explains, so the gate requires at least one of these.
 */
export const GROUP_TRAIT_DEPTH_KINDS: GroupTraitLabelKind[] = [
  'cause',
  'cost',
  'irony',
  'metaphor',
]

/**
 * Occupation rows. Keys match `OCCUPATION_WORK_STRUCTURES[].occupationIds[0]`.
 */
export const OCCUPATION_TRAIT_LABELS: Record<string, GroupTraitLabelRow> = {
  investment_banker: {
    conscientiousness: { text: '模型上头', kind: 'metaphor', object: '模型' },
    extraversion: { text: '冷场不怕', kind: 'metaphor', object: '人' },
    emotionalStability: { text: '输不起', kind: 'cost', object: '风险' },
  },
  finance_analyst: {
    conscientiousness: { text: '差额过敏', kind: 'metaphor', object: '数字' },
    emotionalStability: { text: '怕爆仓', kind: 'cost', object: '风险' },
  },
  pe_vc: {
    conscientiousness: { text: '尽调上瘾', kind: 'metaphor', object: '项目' },
    openness: { text: '赌新赛道', kind: 'act', object: '赛道' },
    emotionalStability: { text: '先想退出', kind: 'cause', object: '风险' },
  },
  accountant: {
    conscientiousness: { text: '错不起', kind: 'cost', object: '账' },
    openness: { text: '照旧例', kind: 'act', object: '流程' },
    extraversion: { text: '话少', kind: 'act', object: '人' },
  },
  management_consultant: {
    extraversion: { text: '自带开场', kind: 'metaphor', object: '人' },
    openness: { text: '方案上瘾', kind: 'cost', object: '方案' },
    conscientiousness: { text: '框架控', kind: 'metaphor', object: '结构' },
  },
  lawyer: {
    conscientiousness: { text: '逐字过', kind: 'act', object: '文本' },
    extraversion: { text: '靠嘴吃饭', kind: 'cause', object: '人' },
    emotionalStability: { text: '先想输', kind: 'cause', object: '风险' },
  },
  software_engineer: {
    conscientiousness: { text: '自己也不信', kind: 'irony', object: '代码' },
    extraversion: { text: '少说多做', kind: 'act', object: '人' },
    openness: { text: '先上手再说', kind: 'act', object: '新东西' },
  },
  product_manager: {
    openness: { text: '脑洞不收', kind: 'irony', object: '点子' },
    affinity: { text: '先顺着', kind: 'act', object: '人' },
    emotionalStability: { text: '风险雷达', kind: 'metaphor', object: '风险' },
  },
  ui_designer: {
    openness: { text: '审美挑食', kind: 'metaphor', object: '审美' },
    emotionalStability: { text: '改稿不崩', kind: 'cost', object: '改稿' },
  },
  data_analyst: {
    conscientiousness: { text: '先怀疑自己', kind: 'irony', object: '数据' },
    extraversion: { text: '安静动手', kind: 'act', object: '人' },
  },
  ai_engineer: {
    openness: { text: '先跑起来', kind: 'act', object: '实验' },
    conscientiousness: { text: '不信直觉', kind: 'cause', object: '判断' },
    extraversion: { text: '慢热', kind: 'act', object: '人' },
  },
  marketing_manager: {
    extraversion: { text: '自来熟', kind: 'act', object: '人' },
    openness: { text: '不新鲜就慌', kind: 'irony', object: '热点' },
  },
  brand_manager: {
    extraversion: { text: '怕冷场', kind: 'cost', object: '人' },
    openness: { text: '审美固执', kind: 'metaphor', object: '审美' },
  },
  sales_manager: {
    extraversion: { text: '见面就熟', kind: 'act', object: '人' },
    emotionalStability: { text: '怕没单', kind: 'cost', object: '业绩' },
  },
  graphic_designer: {
    extraversion: { text: '慢热型', kind: 'act', object: '人' },
    openness: { text: '风格先行', kind: 'act', object: '审美' },
    emotionalStability: { text: '改稿不崩', kind: 'cost', object: '改稿' },
  },
  doctor: {
    conscientiousness: { text: '错不起', kind: 'cost', object: '诊断' },
    emotionalStability: { text: '先想最坏', kind: 'act', object: '风险' },
    affinity: { text: '先听病人说', kind: 'act', object: '病人' },
  },
  teacher: {
    affinity: { text: '自带讲台', kind: 'metaphor', object: '讲台' },
  },
  civil_servant: {
    conscientiousness: { text: '一字不错', kind: 'act', object: '文本' },
    openness: { text: '流程即正义', kind: 'irony', object: '流程' },
    affinity: { text: '不抢话', kind: 'act', object: '人' },
  },
  hr_manager: {
    affinity: { text: '冷场雷达', kind: 'metaphor', object: '冷场' },
  },
  entrepreneur: {
    openness: { text: '不试会死', kind: 'irony', object: '新东西' },
    extraversion: { text: '先开口', kind: 'act', object: '人' },
    emotionalStability: { text: '预案先行', kind: 'act', object: '风险' },
  },
}

/**
 * Industry-category fallback rows. Keys match `CATEGORY_WORK_STRUCTURES`.
 * These are deliberately coarser than the occupation rows — a category row is
 * what a user sees when the classifier only knows the industry.
 */
export const CATEGORY_TRAIT_LABELS: Record<string, GroupTraitLabelRow> = {
  finance: {
    conscientiousness: { text: '一分不差', kind: 'act', object: '数字' },
    emotionalStability: { text: '怕爆仓', kind: 'cost', object: '风险' },
  },
  tech: {
    conscientiousness: { text: '自己也不信', kind: 'irony', object: '代码' },
    openness: { text: '先跑起来', kind: 'act', object: '实验' },
    extraversion: { text: '话少', kind: 'act', object: '人' },
  },
  professional_services: {
    conscientiousness: { text: '先核对再交', kind: 'act', object: '交付' },
    extraversion: { text: '靠嘴吃饭', kind: 'cause', object: '人' },
    openness: { text: '方案上瘾', kind: 'cost', object: '方案' },
  },
  media_creative: {
    openness: { text: '追新鲜', kind: 'act', object: '内容' },
    emotionalStability: { text: '被否也不慌', kind: 'cost', object: '改稿' },
  },
  consumer_retail: {
    extraversion: { text: '不聊就没单', kind: 'cause', object: '业绩' },
  },
  healthcare: {
    conscientiousness: { text: '人命关天', kind: 'cause', object: '诊断' },
    emotionalStability: { text: '预案常备', kind: 'act', object: '风险' },
    affinity: { text: '先听家属说', kind: 'act', object: '家属' },
  },
  education: {
    affinity: { text: '护着学生', kind: 'cause', object: '学生' },
  },
  real_estate: {
    extraversion: { text: '见面就熟', kind: 'act', object: '人' },
    emotionalStability: { text: '怕留手里', kind: 'cost', object: '风险' },
  },
  manufacturing: {
    conscientiousness: { text: '零容差', kind: 'cause', object: '精度' },
    openness: { text: '照旧例', kind: 'act', object: '流程' },
    extraversion: { text: '冷启动慢', kind: 'act', object: '人' },
  },
  gaming: {
    openness: { text: '脑洞不收', kind: 'irony', object: '点子' },
    affinity: { text: '问队友想法', kind: 'act', object: '队友' },
  },
  life_services: {
    emotionalStability: { text: '见惯不惊', kind: 'metaphor', object: '突发' },
  },
  government_public: {
    conscientiousness: { text: '字字有据', kind: 'cause', object: '文本' },
    openness: { text: '照章来', kind: 'act', object: '流程' },
    affinity: { text: '不抢话', kind: 'act', object: '人' },
  },
}

/** Resolve the label row for an occupation id, falling back to its category. */
export function resolveTraitLabelRow(
  occupationKey: string | null | undefined,
  categoryKey: string | null | undefined,
): GroupTraitLabelRow | null {
  if (occupationKey && OCCUPATION_TRAIT_LABELS[occupationKey]) {
    return OCCUPATION_TRAIT_LABELS[occupationKey]
  }
  if (categoryKey && CATEGORY_TRAIT_LABELS[categoryKey]) {
    return CATEGORY_TRAIT_LABELS[categoryKey]
  }
  return null
}
