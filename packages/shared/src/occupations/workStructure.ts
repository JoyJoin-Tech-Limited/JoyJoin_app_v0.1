/**
 * Work structure priors — the *situation* a job puts someone in, never a claim
 * about their personality.
 *
 * Design: docs/design/profession-persona-system-20261201.md §5.1.
 * Every row must be defensible from the work itself (deadlines, tolerance for
 * error, number of counterparties), not from a stereotype about who takes the
 * job. `basis` is audited by content review; if a row cannot be defended in one
 * sentence, it does not belong here.
 */

export type WorkStructureDim =
  | 'stakes'
  | 'precision'
  | 'coordination'
  | 'persuasion'
  | 'ambiguity'
  | 'novelty'

export type WorkStructure = {
  occupationIds: string[]
  /** 0-1: how visible the consequences of a mistake are. */
  stakes: number
  /** 0-1: how little tolerance the work has for error (higher = less). */
  precision: number
  /** 0-1: how much of the week is spent aligning other parties. */
  coordination: number
  /** 0-1: how much of the week is spent persuading clients or seniors. */
  persuasion: number
  /** 0-1: how often the work starts with incomplete information. */
  ambiguity: number
  /** 0-1: how often the object of work changes. */
  novelty: number
  /** One-sentence, auditable justification for the six numbers above. */
  basis: string
}

export type WorkStructureMatch = {
  structure: WorkStructure | null
  confidence: number
  matchedBy: 'occupation' | 'segment' | 'category' | 'none'
}

export const OCCUPATION_WORK_STRUCTURES: WorkStructure[] = [
  {
    occupationIds: ['investment_banker'],
    stakes: 0.9,
    precision: 0.85,
    coordination: 0.8,
    persuasion: 0.7,
    ambiguity: 0.65,
    novelty: 0.4,
    basis: '交易文件容错极低，且要在客户、律师、审计之间反复对齐，结果滞后',
  },
  {
    occupationIds: ['finance_analyst'],
    stakes: 0.7,
    precision: 0.85,
    coordination: 0.5,
    persuasion: 0.4,
    ambiguity: 0.55,
    novelty: 0.45,
    basis: '结论要能被数字追溯，多数时间在模型与数据之间核对',
  },
  {
    occupationIds: ['pe_vc'],
    stakes: 0.85,
    precision: 0.6,
    coordination: 0.6,
    persuasion: 0.65,
    ambiguity: 0.8,
    novelty: 0.5,
    basis: '在信息不完整时下注，结论周期以年计，需要持续向外求证',
  },
  {
    occupationIds: ['accountant'],
    stakes: 0.6,
    precision: 0.95,
    coordination: 0.45,
    persuasion: 0.3,
    ambiguity: 0.25,
    novelty: 0.3,
    basis: '规则明确、口径唯一，错一个科目就要整表重来',
  },
  {
    occupationIds: ['management_consultant'],
    stakes: 0.7,
    precision: 0.6,
    coordination: 0.8,
    persuasion: 0.85,
    ambiguity: 0.85,
    novelty: 0.6,
    basis: '每季换客户与议题，多数时间在定义问题并说服决策者',
  },
  {
    occupationIds: ['lawyer'],
    stakes: 0.9,
    precision: 0.9,
    coordination: 0.6,
    persuasion: 0.8,
    ambiguity: 0.7,
    novelty: 0.4,
    basis: '条文与事实都要经得起对方拆解，庭上/谈判桌上要即时说服',
  },
  {
    occupationIds: ['software_engineer'],
    stakes: 0.55,
    precision: 0.8,
    coordination: 0.45,
    persuasion: 0.2,
    ambiguity: 0.6,
    novelty: 0.6,
    basis: '代码错一处就整条链路失败，需求常在半途变化',
  },
  {
    occupationIds: ['product_manager'],
    stakes: 0.6,
    precision: 0.5,
    coordination: 0.85,
    persuasion: 0.7,
    ambiguity: 0.8,
    novelty: 0.65,
    basis: '没有直接指挥权，要靠对齐设计、研发、业务推动一件事',
  },
  {
    occupationIds: ['ui_designer'],
    stakes: 0.4,
    precision: 0.6,
    coordination: 0.55,
    persuasion: 0.45,
    ambiguity: 0.6,
    novelty: 0.6,
    basis: '方案要在审美与可用性之间取舍，并说服非设计背景的人',
  },
  {
    occupationIds: ['data_analyst'],
    stakes: 0.5,
    precision: 0.85,
    coordination: 0.35,
    persuasion: 0.3,
    ambiguity: 0.45,
    novelty: 0.4,
    basis: '口径错一位结论就反了，多数时间与表格和定义打交道',
  },
  {
    occupationIds: ['ai_engineer'],
    stakes: 0.55,
    precision: 0.75,
    coordination: 0.4,
    persuasion: 0.25,
    ambiguity: 0.75,
    novelty: 0.85,
    basis: '方法每半年换一代，效果常要在不确定中反复试',
  },
  {
    occupationIds: ['marketing_manager'],
    stakes: 0.5,
    precision: 0.45,
    coordination: 0.8,
    persuasion: 0.75,
    ambiguity: 0.65,
    novelty: 0.7,
    basis: '预算有限、渠道常变，要同时对内协调和对外表达',
  },
  {
    occupationIds: ['brand_manager'],
    stakes: 0.45,
    precision: 0.5,
    coordination: 0.75,
    persuasion: 0.7,
    ambiguity: 0.7,
    novelty: 0.65,
    basis: '品牌判断没有标准答案，要在多方审美之间达成一致',
  },
  {
    occupationIds: ['sales_manager'],
    stakes: 0.6,
    precision: 0.4,
    coordination: 0.7,
    persuasion: 0.9,
    ambiguity: 0.6,
    novelty: 0.55,
    basis: '结果每周结算，多数时间在说服与跟进不同的人',
  },
  {
    occupationIds: ['graphic_designer'],
    stakes: 0.35,
    precision: 0.65,
    coordination: 0.4,
    persuasion: 0.35,
    ambiguity: 0.65,
    novelty: 0.55,
    basis: '每个 brief 都要重新理解需求，交付前反复对稿',
  },
  {
    occupationIds: ['doctor'],
    stakes: 0.95,
    precision: 0.9,
    coordination: 0.7,
    persuasion: 0.5,
    ambiguity: 0.6,
    novelty: 0.35,
    basis: '判断直接对应人的健康结果，且要与家属、科室对齐',
  },
  {
    occupationIds: ['teacher'],
    stakes: 0.5,
    precision: 0.6,
    coordination: 0.75,
    persuasion: 0.65,
    ambiguity: 0.5,
    novelty: 0.35,
    basis: '同一套内容要对几十个不同的人讲清楚，并持续处理课堂现场',
  },
  {
    occupationIds: ['civil_servant'],
    stakes: 0.6,
    precision: 0.8,
    coordination: 0.6,
    persuasion: 0.4,
    ambiguity: 0.35,
    novelty: 0.2,
    basis: '流程与口径优先，变化少但每一步都要留痕',
  },
  {
    occupationIds: ['hr_manager'],
    stakes: 0.55,
    precision: 0.6,
    coordination: 0.85,
    persuasion: 0.65,
    ambiguity: 0.6,
    novelty: 0.4,
    basis: '在员工、业务与管理层之间来回协调，很多事没有唯一正确答案',
  },
  {
    occupationIds: ['entrepreneur'],
    stakes: 0.95,
    precision: 0.4,
    coordination: 0.8,
    persuasion: 0.85,
    ambiguity: 0.9,
    novelty: 0.85,
    basis: '资源与信息都不完整，方向要自己定，结果由市场结算',
  },
]

/**
 * Category fallbacks only fire when the occupation is not in the table above.
 * They are deliberately coarse: one row per industry, never a claim about a
 * specific role.
 */
export const CATEGORY_WORK_STRUCTURES: Record<string, WorkStructure> = {
  finance: {
    occupationIds: [],
    stakes: 0.8,
    precision: 0.8,
    coordination: 0.55,
    persuasion: 0.5,
    ambiguity: 0.55,
    novelty: 0.4,
    basis: '金融类工作普遍结果可量化、口径要求严、对外沟通多',
  },
  tech: {
    occupationIds: [],
    stakes: 0.55,
    precision: 0.75,
    coordination: 0.55,
    persuasion: 0.3,
    ambiguity: 0.7,
    novelty: 0.7,
    basis: '科技互联网工作需求变化快、交付标准明确、跨职能协作多',
  },
  professional_services: {
    occupationIds: [],
    stakes: 0.7,
    precision: 0.7,
    coordination: 0.7,
    persuasion: 0.7,
    ambiguity: 0.7,
    novelty: 0.5,
    basis: '专业服务以客户交付为核心，问题定义与说服占很大比重',
  },
  media_creative: {
    occupationIds: [],
    stakes: 0.4,
    precision: 0.5,
    coordination: 0.55,
    persuasion: 0.55,
    ambiguity: 0.7,
    novelty: 0.7,
    basis: '内容与创意工作每次 brief 不同，评价标准主观',
  },
  consumer_retail: {
    occupationIds: [],
    stakes: 0.45,
    precision: 0.5,
    coordination: 0.6,
    persuasion: 0.65,
    ambiguity: 0.55,
    novelty: 0.55,
    basis: '零售与消费品节奏快、直接面对顾客反馈',
  },
  healthcare: {
    occupationIds: [],
    stakes: 0.9,
    precision: 0.85,
    coordination: 0.65,
    persuasion: 0.45,
    ambiguity: 0.55,
    novelty: 0.3,
    basis: '医疗工作后果直接、流程严格、需要多方配合',
  },
  education: {
    occupationIds: [],
    stakes: 0.45,
    precision: 0.55,
    coordination: 0.7,
    persuasion: 0.6,
    ambiguity: 0.5,
    novelty: 0.35,
    basis: '教育工作面向固定人群，重复度高但现场应变要求高',
  },
  real_estate: {
    occupationIds: [],
    stakes: 0.6,
    precision: 0.55,
    coordination: 0.65,
    persuasion: 0.7,
    ambiguity: 0.6,
    novelty: 0.45,
    basis: '地产项目周期长、涉及多方审批与客户沟通',
  },
  manufacturing: {
    occupationIds: [],
    stakes: 0.6,
    precision: 0.8,
    coordination: 0.6,
    persuasion: 0.3,
    ambiguity: 0.4,
    novelty: 0.35,
    basis: '制造环节容错低、流程标准化、跨部门配合多',
  },
  gaming: {
    occupationIds: [],
    stakes: 0.45,
    precision: 0.6,
    coordination: 0.65,
    persuasion: 0.4,
    ambiguity: 0.65,
    novelty: 0.7,
    basis: '游戏项目迭代频繁、创意与工程强耦合',
  },
  life_services: {
    occupationIds: [],
    stakes: 0.35,
    precision: 0.5,
    coordination: 0.5,
    persuasion: 0.55,
    ambiguity: 0.5,
    novelty: 0.4,
    basis: '生活服务直面顾客、当场解决问题',
  },
  government_public: {
    occupationIds: [],
    stakes: 0.6,
    precision: 0.75,
    coordination: 0.65,
    persuasion: 0.4,
    ambiguity: 0.35,
    novelty: 0.2,
    basis: '公共部门流程稳定、留痕要求高、跨部门协同多',
  },
}

const OCCUPATION_INDEX = new Map<string, WorkStructure>()
for (const structure of OCCUPATION_WORK_STRUCTURES) {
  for (const id of structure.occupationIds) {
    OCCUPATION_INDEX.set(id, structure)
  }
}

export type WorkStructureLookupInput = {
  standardizedOccupationId?: string | null
  occupationId?: string | null
  industryCategory?: string | null
}

/**
 * Resolution order is occupation → category → silence. `segment` is reserved
 * for a later tier; no segment table ships today, so it never matches.
 */
export function lookupWorkStructure(
  input: WorkStructureLookupInput,
): WorkStructureMatch {
  const canonical = input.standardizedOccupationId?.trim()
  if (canonical) {
    const hit = OCCUPATION_INDEX.get(canonical)
    if (hit) {
      return { structure: hit, confidence: 1, matchedBy: 'occupation' }
    }
  }

  const category = input.industryCategory?.trim()
  if (category) {
    const hit = CATEGORY_WORK_STRUCTURES[category]
    if (hit) {
      return { structure: hit, confidence: 0.55, matchedBy: 'category' }
    }
  }

  return { structure: null, confidence: 0, matchedBy: 'none' }
}
