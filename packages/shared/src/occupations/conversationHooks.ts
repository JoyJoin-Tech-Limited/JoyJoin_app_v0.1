/**
 * Conversation hooks (profession-persona spec §5.3 / P3).
 *
 * A profession may suggest *what to ask about*, never *what the person is like*.
 * Hooks are openers a tablemate could actually say out loud; they are selected
 * deterministically per (user, pool) so the same table never sees the opener
 * change between renders, while a different 局 can surface a different angle.
 *
 * Hard boundary: this module is display-only. Nothing here may be imported by
 * the matching path (locked by conversationHooks.matchingBoundary.test.ts).
 */

export type ConversationHook = {
  occupationIds: string[];
  fallbackCategories?: string[];
  /** 2-3 openers; the first one is the most universal. */
  hooks: string[];
  /** Angles we refuse to open with (income, rank, overtime bragging). */
  avoid?: string[];
};

export const CONVERSATION_HOOKS: readonly ConversationHook[] = [
  {
    occupationIds: ['investment_banker'],
    hooks: ['最近在跟哪个项目', '一周里有几晚能准点走', '看一家公司最先看哪张表'],
    avoid: ['收入', '职级', '加班炫耀'],
  },
  {
    occupationIds: ['finance_analyst'],
    hooks: ['最近在盯哪个行业', '做研究时最信哪类数据', '早会一般几点开'],
    avoid: ['收入', '职级'],
  },
  {
    occupationIds: ['pe_vc'],
    hooks: ['最近看了什么有意思的项目', '判断一个团队最先看什么', '投后你管得多吗'],
    avoid: ['收入', '回报倍数'],
  },
  {
    occupationIds: ['accountant'],
    hooks: ['月底那几天是不是最忙', '审计季一般怎么安排', '你更常做报表还是税务'],
    avoid: ['收入', '加班炫耀'],
  },
  {
    occupationIds: ['management_consultant'],
    hooks: ['最近在哪个城市出差', '一个项目通常跟多久', '客户最难说服的是哪一步'],
    avoid: ['职级', '加班炫耀'],
  },
  {
    occupationIds: ['lawyer'],
    hooks: ['你主要做诉讼还是非诉', '一个案子最耗时间的是哪一段', '最近在关注什么新规'],
    avoid: ['收入', '胜诉率'],
  },
  {
    occupationIds: ['software_engineer'],
    hooks: ['最近在写什么语言', '上线前最怕哪类问题', '你更喜欢做新功能还是修问题'],
    avoid: ['薪资', '996'],
  },
  {
    occupationIds: ['product_manager'],
    hooks: ['你负责的产品解决什么问题', '需求评审最难的是哪一步', '你怎么判断一个功能该砍'],
    avoid: ['职级', '背锅'],
  },
  {
    occupationIds: ['ui_designer'],
    hooks: ['最近在做什么风格的项目', '你更常改稿还是定规范', '平时用什么工具最多'],
    avoid: ['审美优越感'],
  },
  {
    occupationIds: ['data_analyst'],
    hooks: ['你每天第一张表看什么', '最难拿到的数据是哪类', '业务方最常问你什么'],
    avoid: ['薪资'],
  },
  {
    occupationIds: ['ai_engineer'],
    hooks: ['最近在调什么模型', '线上效果和离线指标差多少', '你更信人工评估还是自动评估'],
    avoid: ['取代人类', '薪资'],
  },
  {
    occupationIds: ['marketing_manager'],
    hooks: ['最近在跑什么活动', '投放里最看哪个数', '哪个渠道最让你意外'],
    avoid: ['收入', '刷量'],
  },
  {
    occupationIds: ['brand_manager'],
    hooks: ['你在管哪个品牌', '一次 campaign 多久', '你更擅长内容还是渠道'],
    avoid: ['收入'],
  },
  {
    occupationIds: ['sales_manager'],
    hooks: ['你平时怎么带新人', '成单最难的是哪一步', '客户最常问什么'],
    avoid: ['收入', '职级', '酒桌'],
  },
  {
    occupationIds: ['graphic_designer'],
    hooks: ['最近在做什么类型的稿', '你更常做品牌还是包装', '灵感一般从哪来'],
    avoid: ['审美优越感', '收入'],
  },
  {
    occupationIds: ['doctor'],
    hooks: ['你在哪个科室', '一天大概看多少位病人', '最难沟通的是哪类情况'],
    avoid: ['病情咨询', '收入'],
  },
  {
    occupationIds: ['teacher'],
    hooks: ['你教哪个学段', '一节课最花心思的是哪一段', '学生最常问你什么'],
    avoid: ['收入', '补课'],
  },
  {
    occupationIds: ['civil_servant'],
    hooks: ['你在哪个条线', '日常最多的工作是什么', '最近在忙什么专项'],
    avoid: ['收入', '晋升'],
  },
  {
    occupationIds: ['hr_manager'],
    hooks: ['你主要负责招聘还是组织', '招人最难的是哪个环节', '最近在推什么项目'],
    avoid: ['裁员八卦', '薪资'],
  },
  {
    occupationIds: ['entrepreneur'],
    hooks: ['你现在做的是什么', '团队现在几个人', '最近在解决什么问题'],
    avoid: ['融资额', '收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['finance'],
    hooks: ['你平时看什么市场', '最近哪条消息最影响你'],
    avoid: ['收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['tech'],
    hooks: ['你最近在做什么项目', '你更常跟产品还是跟机器打交道'],
    avoid: ['薪资'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['professional_services'],
    hooks: ['你主要服务什么类型的客户', '一个项目通常怎么开始'],
    avoid: ['收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['media_creative'],
    hooks: ['最近在做什么内容', '灵感一般从哪来'],
    avoid: ['审美优越感'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['consumer_retail'],
    hooks: ['你接触最多的是哪类用户', '最近在看什么品'],
    avoid: ['收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['healthcare'],
    hooks: ['你平时接触病人多吗', '最近在忙什么'],
    avoid: ['病情咨询'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['education'],
    hooks: ['你教什么内容', '学生最常问你什么'],
    avoid: ['收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['real_estate'],
    hooks: ['你主要做哪类项目', '最近市场怎么样'],
    avoid: ['收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['manufacturing'],
    hooks: ['你主要负责哪一段', '最近在改进什么'],
    avoid: ['收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['gaming'],
    hooks: ['你参与的是研发还是运营', '最近在玩什么'],
    avoid: ['加班炫耀'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['life_services'],
    hooks: ['你每天最常见到什么样的客人', '最近忙不忙'],
    avoid: ['收入'],
  },
  {
    occupationIds: [],
    fallbackCategories: ['government_public'],
    hooks: ['你在哪个条线', '日常最多的工作是什么'],
    avoid: ['收入', '晋升'],
  },
];

export type ConversationHookMatch = {
  hook: string;
  matchedBy: 'occupation' | 'category';
  confidence: number;
};

export function hashHookSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1_000_003;
  }
  return Math.abs(hash);
}

export function selectConversationHook(input: {
  standardizedOccupationId?: string | null;
  occupationId?: string | null;
  industryCategory?: string | null;
  /** Stable per table. Omitted on the pre-pool entry card. */
  poolId?: string | null;
  userId?: string | null;
}): ConversationHookMatch | null {
  const occupationId = input.standardizedOccupationId || input.occupationId || '';
  const category = input.industryCategory || '';

  let entry: ConversationHook | undefined;
  let matchedBy: 'occupation' | 'category' = 'occupation';
  if (occupationId) {
    entry = CONVERSATION_HOOKS.find((row) => row.occupationIds.includes(occupationId));
  }
  if (!entry && category) {
    entry = CONVERSATION_HOOKS.find((row) => row.fallbackCategories?.includes(category));
    matchedBy = 'category';
  }
  if (!entry || entry.hooks.length === 0) return null;

  // Same (user, pool) → same opener; another 局 may surface another angle.
  const seed = `${input.userId ?? 'anon'}:${input.poolId ?? 'entry'}`;
  const index = hashHookSeed(seed) % entry.hooks.length;

  return {
    hook: entry.hooks[index] ?? entry.hooks[0]!,
    matchedBy,
    confidence: matchedBy === 'occupation' ? 1 : 0.55,
  };
}
