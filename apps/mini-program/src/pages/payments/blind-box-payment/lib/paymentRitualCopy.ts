/**
 * Payment Ritual V2 — Archetype-Aware Copy System (24/24 Edition)
 *
 * Every string engineered for maximum emotional value.
 * Tone: 悦仔 Voice — warm, playful, deeply personal.
 */

import { ARCHETYPE_BY_ID } from '@shared/personality/archetypeNames'
import type { ArchetypeFamily } from './paymentRitualState'

// ─── Archetype-Specific Opening Lines (Delight + Identity) ───

const ARCHETYPE_OPENING_LINES: Record<string, string> = {
  corgi: '嘿，小太阳。这桌给你留了个位置。',
  rooster: '嘿，小太阳鸡。这桌的灯已经给你留着。',
  hamster_praise: '嘿，夸夸大使。这桌有人值得你夸一句。',
  fox: '嘿，故事收集者。今晚这桌，想听你讲一个。',
  dolphin_calm: '嘿，定海神针。有人急了，你会先听完。',
  spider: '嘿，洞察者。这桌谁和谁熟，你应该看出来了。',
  koala: '嘿，树洞。这桌有人想多说两句。',
  octopus: '嘿，多线程玩家。这桌话题跳得快，你应该跟得上。',
  owl: '嘿，深夜哲学家。这桌有个问题，想听你怎么看。',
  elephant: '嘿，靠谱担当。点菜、买单，你会先安排好。',
  turtle: '嘿，长期主义者。想清楚再报名，也不迟。',
  cat: '嘿，独立观察者。这局不大，你可以先看看。',
}

const FAMILY_TRAITS: Record<ArchetypeFamily, string> = {
  warm: '热情',
  cool: '洒脱',
  fire: '明亮',
  calm: '从容',
}

// ─── Act I: Anticipation (Belonging + Ritual + Delight) ───

export interface ActICopy {
  title: string
  subtitle: string
  xiaoyueLine: string
  progressHint: string // Achievement seed
  communitySubline: string // Deep belonging
}

export function getActICopy(
  archetype: string | null,
  family: ArchetypeFamily,
  hasContextActivity: boolean,
  weeklyEvents: number,
): ActICopy {
  const name = archetype ? ARCHETYPE_BY_ID[archetype]?.nameCn ?? '探索者' : null
  const trait = FAMILY_TRAITS[family]

  if (name) {
    const opening = ARCHETYPE_OPENING_LINES[archetype!] || `嘿，${trait}的${name}。这桌给你留了个位置。`

    return {
      title: '下一场局在等你',
      subtitle: hasContextActivity
        ? '活动详情都在下面'
        : '这桌的节奏，可能正合你',
      xiaoyueLine: opening,
      progressHint: '第一步：看看这场局',
      communitySubline: weeklyEvents > 0
        ? `本周有 ${weeklyEvents} 场局在报名`
        : '这周有新局在报名',
    }
  }

  return {
    title: '下一场局在等你',
    subtitle: '先看看这场局',
    xiaoyueLine: '嘿，探索者。这桌给你留了个位置。',
    progressHint: '第一步：看看这场局',
    communitySubline: '看看有没有合适的局',
  }
}

// ─── Act II: Revelation (Identity + Understood + Ritual) ───

export interface ActIICopy {
  heroTitle: string
  heroSubline: string
  contextLine?: string
  revealLine: string // Ritual moment
  invitationLine: string // Belonging
}

export function getActIICopy(
  archetype: string | null,
  family: ArchetypeFamily,
  contextActivity: string | null,
): ActIICopy {
  const name = archetype ? ARCHETYPE_BY_ID[archetype]?.nameCn ?? '探索者' : null

  const familyInvitations: Record<ArchetypeFamily, string> = {
    warm: '这里有和你一样愿意先开口的人',
    cool: '这里有和你一样不用一直找话题的人',
    fire: '这里有和你一样喜欢热闹的人',
    calm: '这里有和你一样想聊深一点的人',
  }

  if (name) {
    return {
      heroTitle: '这桌的节奏，可能正合你',
      heroSubline: familyInvitations[family],
      contextLine: contextActivity
        ? `你刚看了《${contextActivity}》——看看这桌合不合你`
        : undefined,
      revealLine: '选一种适合你的参与方式',
      invitationLine: '名额确认后，就能进这桌',
    }
  }

  return {
    heroTitle: '你可能会喜欢这桌的节奏',
    heroSubline: '先看看时间和地点',
    contextLine: contextActivity
      ? `你刚看了《${contextActivity}》——看看这场局`
      : undefined,
    revealLine: '选一种适合你的参与方式',
    invitationLine: '名额确认后，就能进这桌',
  }
}

// ─── Act III: Choice (Achievement + Understood + Delight) ───

export interface ActIIICopy {
  sectionTitle: string
  sectionSubline: string
  progressLabel: string
  planDescriptions: Record<string, string>
  planReasons: Record<string, string> // Why this plan fits the archetype
  xiaoyueReactions: Record<string, string>
  valueAnchorLabels: {
    perSession: string
    perDay: string
    savings: string
    totalValue: string
  }
}

export function getActIIICopy(archetype: string | null): ActIIICopy {
  const name = archetype ? ARCHETYPE_BY_ID[archetype]?.nameCn ?? '探索者' : null

  // Archetype-specific reasons for plan choice (Understood)
  const planReasons: Record<string, Record<string, string>> = {
    corgi: {
      vip_monthly: '这个月，每周都有局可以报',
      vip_quarterly: '三个月，够你认识一群熟人',
      pack_3: '三次报名，三个不同的局',
      pack_6: '六次报名，六桌不同的人',
    },
    rooster: {
      vip_monthly: '这个月，想去就去',
      vip_quarterly: '三个月，够把常去的局摸熟',
      pack_3: '三次报名，三次都能用上',
      pack_6: '六次报名，慢慢挑合适的局',
    },
    fox: {
      vip_monthly: '一个月，够试几个没去过的局',
      vip_quarterly: '三个月，能试的地方更多',
      pack_3: '三个局，三种不同的玩法',
      pack_6: '六个局，够你挑着去',
    },
    dolphin_calm: {
      vip_monthly: '一个月，慢慢看，不赶时间',
      vip_quarterly: '三个月，够把聊得来的人见熟',
      pack_3: '三次报名，三次慢慢聊',
      pack_6: '六次报名，够你把话聊深',
    },
    default: {
      vip_monthly: '这个月，遇到合适的局就报',
      vip_quarterly: '三个月，够认识几个聊得来的人',
      pack_3: '三次报名，三场不同的局',
      pack_6: '六次报名，够你挑合适的局',
    },
  }

  const reasons = (archetype && planReasons[archetype]) || planReasons.default

  return {
    sectionTitle: '选择你的参与方式',
    sectionSubline: name
      ? `${name}的局，按你的节奏来`
      : '按你的节奏来',
    progressLabel: '第二步：选择你的参与方式',
    planDescriptions: {
      vip_monthly: '三十天，合适的局都能报',
      vip_quarterly: '三个月，够认识几个聊得来的人',
      pack_3: '三次报名，三场不同的局',
      pack_6: '六次报名，够你挑合适的局',
    },
    planReasons: reasons,
    xiaoyueReactions: {
      vip_monthly: '好选择。这个月有合适的局就报。',
      vip_quarterly: '三个月，够你慢慢挑。',
      pack_3: '三次够你先试试。',
      pack_6: '六次，够你挑到合适的局。',
    },
    valueAnchorLabels: {
      perSession: '每次仅需',
      perDay: '相当于每天',
      savings: '已省',
      totalValue: '总价值',
    },
  }
}

// ─── Social Proof (Belonging + Understood) ───

export function getSocialProofCopy(
  recentChoosers: number,
  archetypeName: string | null,
  isRecommended: boolean,
): string {
  if (isRecommended && recentChoosers > 0) {
    return `${recentChoosers}人和你一样，选了这条路`
  }
  if (recentChoosers >= 100) {
    return `${recentChoosers}人本周选了这条路`
  }
  if (recentChoosers >= 10) {
    return `${recentChoosers}人这周刚加入`
  }
  if (recentChoosers > 0) {
    return '本周新伙伴的选择'
  }
  if (archetypeName) {
    return `成为本周第一位${archetypeName}`
  }
  return '成为本周第一位'
}

export function getCommunityPledgeCopy(city: string, totalMembers: number): string {
  return `加入${city} ${totalMembers.toLocaleString()} 位探索者`
}

export function getCommunityPromiseCopy(): string {
  return '支付成功后，你将立即成为 JoyJoin 社群的一员'
}

// ─── Trust & Commitment (Ritual + Belonging) ───

export function getTrustLine(): string {
  return '安全支付 · 随时可退 · 悦仔7×24在线'
}

export function getCtaLabel(): string {
  return '确认加入'
}

export function getCtaSubLabel(planName: string, price: string): string {
  return `${planName} · ${price}`
}

export function getPledgeText(city: string, totalMembers: number): string {
  return `与 ${city} ${totalMembers.toLocaleString()} 位探索者，一起开启这段旅程`
}

// ─── Scarcity (gentle, not manipulative) ───

export function getScarcityCopy(remainingSpots: number): string | null {
  if (remainingSpots <= 0) return null
  if (remainingSpots <= 5) {
    return `本月最后 ${remainingSpots} 个席位`
  }
  if (remainingSpots <= 15) {
    return `本月仅剩 ${remainingSpots} 个位置`
  }
  if (remainingSpots <= 30) {
    return `本月还有 ${remainingSpots} 个席位`
  }
  return null
}

// ─── Achievement ───

export interface AchievementCopy {
  milestoneTitle: string
  milestoneBody: string
  progressLabel: string
  progressSteps: string[]
}

export function getAchievementCopy(archetypeName: string | null): AchievementCopy {
  const name = archetypeName || '探索者'

  return {
    milestoneTitle: '第一步，迈出去了',
    milestoneBody: `${name}，欢迎加入 JoyJoin 社群`,
    progressLabel: '你的旅程',
    progressSteps: [
      '选择参与方式',
      '完成首次支付',
      '收到活动邀请',
      '遇见合拍的人',
    ],
  }
}

export function getStepAchievementCopy(step: number, total: number): string {
  return `第 ${step} / ${total} 步`
}

// ─── Fast Path ───

export function getFastPathCopy(): { title: string; subtitle: string; cta: string } {
  return {
    title: '欢迎回来，老伙计',
    subtitle: '悦仔知道你想走哪条路',
    cta: '一键续上',
  }
}

// ─── Zero States ───

export function getZeroCouponCopy(): string {
  return '邀请一位好友，你们各得一张券'
}

// ─── Archetype-Specific Value Propositions (Understood + Identity) ───

export function getArchetypeValueProposition(archetype: string | null): string | null {
  const propositions: Record<string, string> = {
    corgi: '你一开口，桌上就有人接',
    rooster: '你会记得谁杯子空了',
    hamster_praise: '你夸人能说出具体哪里好',
    fox: '你讲的事，别人会想听下去',
    dolphin_calm: '有人急了，你的语速还是那样',
    spider: '谁和谁熟，你看一会儿就知道',
    koala: '你不急着给办法，会先听完',
    octopus: '你接话会拐到别处，又绕回来',
    owl: '你会先问一句，再下判断',
    elephant: '点菜、买单、时间，你会先安排好',
    turtle: '你先看一圈，熟了才开口',
    cat: '你会先找不显眼的位置坐下',
  }

  return archetype ? propositions[archetype] || null : null
}

// ─── Easter Eggs (Delight) ───

const EASTER_EGG_LINES = [
  '再点一下，也不会打折。',
  '悦仔在，有问题可以问。',
  '你已经看了挺久，慢慢决定。',
  '报名截止时间写在活动详情里。',
]

// ─── Hesitation Nudge (Delight + Understood) ───

const HESITATION_LINES: Record<ArchetypeFamily, string[]> = {
  warm: [
    '还在犹豫？可以先看看活动详情再决定',
    '第一次参加，先看看当天的安排',
  ],
  cool: [
    '想清楚再决定，活动详情里都有',
    '活动时间、地点、人数都写在详情里',
  ],
  fire: [
    '名额还在，决定好了再报名',
    '先看详情，合适再报名',
  ],
  calm: [
    '不着急，名额和截止时间都写在详情里',
    '报名截止时间写在详情里，按那个来',
  ],
}

export function getHesitationCopy(family: ArchetypeFamily): string {
  const lines = HESITATION_LINES[family]
  return lines[Math.floor(Math.random() * lines.length)]
}

export function getEasterEggLine(index: number): string {
  return EASTER_EGG_LINES[index % EASTER_EGG_LINES.length]
}
