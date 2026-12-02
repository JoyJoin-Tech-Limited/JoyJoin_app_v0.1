/**
 * Pokemon TCG-Style Skill System for 12 Archetypes
 * 原型技能树系统 - Pokemon卡牌风格
 * 
 * This module defines the complete skill tree for all 12 archetypes,
 * including active and passive abilities with energy costs and effects.
 * 
 * Design Philosophy:
 * - Active Skills: Require energy cost, triggered by user action
 * - Passive Skills: Always active, no energy cost required
 * - Short Effects: Concise descriptions for Pokemon card display (≤15 chars)
 * - Full Effects: Detailed descriptions for reference/tooltips
 */

import type { ArchetypeId } from './archetypeNames';

export interface ArchetypeSkill {
  /** 技能名称 (e.g., "摇尾热场波") */
  name: string;
  
  /** Skill type: active (requires energy) or passive (always on) */
  type: 'active' | 'passive';
  
  /** Energy consumption (0-3 for active skills, 0 for passive) */
  energyCost: number;
  
  /** Energy type emoji (🔥, 🗺️, 🧸, etc.) */
  energyType: string;
  
  /** Concise effect for Pokemon card display (max 15 Chinese characters) */
  shortEffect: string;
  
  /** Full description for reference/tooltips */
  fullEffect: string;
  
  /** Skill icon emoji */
  icon: string;
}

export interface ArchetypeSkillSet {
  /** Card attribute emoji + name (e.g., "🔥 热情") */
  attribute: string;
  
  /** Pokemon card title (e.g., "破冰点火官") */
  cardTitle: string;
  
  /** Active skill definition */
  activeSkill: ArchetypeSkill;
  
  /** Passive skill definition */
  passiveSkill: ArchetypeSkill;
}

/**
 * Complete skill tree definitions for all 12 archetypes
 * Keyed by archetype Chinese name
 */
export const archetypeSkills = {
  "corgi": {
    attribute: "🔥 热情",
    cardTitle: "破冰点火官",
    activeSkill: {
      name: "摇尾热场波",
      type: "active",
      energyCost: 2,
      energyType: "🔥",
      shortEffect: "三句话内让冷场变暖场",
      fullEffect: "立即打破沉默尴尬的氛围，使全员参与度提升50%，持续5分钟。特别适合活动开场或冷场时刻。",
      icon: "⚡"
    },
    passiveSkill: {
      name: "永动引擎",
      type: "passive",
      energyCost: 0,
      energyType: "🔥",
      shortEffect: "你一坐下，旁边就聊开了。",
      fullEffect: "始终保持高能量状态，社交能量自然恢复速度提升至每分钟+1点，不易感到疲惫。",
      icon: "🔋"
    }
  },

  "fox": {
    attribute: "🗺️ 探索",
    cardTitle: "秘境引路人",
    activeSkill: {
      name: "秘巷探照灯",
      type: "active",
      energyCost: 1,
      energyType: "🗺️",
      shortEffect: "拐个弯，聊天就有火花",
      fullEffect: "运用敏锐洞察力发现周围环境中的隐藏地点、特殊玩法或有趣细节，为团队带来惊喜体验。",
      icon: "🔦"
    },
    passiveSkill: {
      name: "新奇雷达",
      type: "passive",
      energyCost: 0,
      energyType: "🗺️",
      shortEffect: "你走一条街，会记住没招牌的店。",
      fullEffect: "对新鲜事物保持高度敏感，在活动中有30%概率自动触发惊喜彩蛋或特殊事件。",
      icon: "📡"
    }
  },

  "koala": {
    attribute: "🧸 共情",
    cardTitle: "故事编织师",
    activeSkill: {
      name: "故事编织术",
      type: "active",
      energyCost: 2,
      energyType: "🧸",
      shortEffect: "让人说着说着就想交心",
      fullEffect: "引导大家分享个人经历，编织成共同的集体记忆，大幅提升成员间的情感连接和归属感。",
      icon: "📖"
    },
    passiveSkill: {
      name: "安心拥抱领域",
      type: "passive",
      energyCost: 0,
      energyType: "🧸",
      shortEffect: "你听完别人的话，他会松一口气。",
      fullEffect: "营造温暖包容的氛围，使周围成员的社交压力和焦虑感自然降低，更容易敞开心扉。",
      icon: "🤗"
    }
  },

  "owl": {
    attribute: "💡 洞察",
    cardTitle: "本质透视者",
    activeSkill: {
      name: "本质透视",
      type: "active",
      energyCost: 2,
      energyType: "💡",
      shortEffect: "一句话点破事情核心",
      fullEffect: "通过深度思考和提问，引导讨论直达问题核心，揭示隐藏在表面现象下的本质议题。",
      icon: "🔍"
    },
    passiveSkill: {
      name: "思辨力场",
      type: "passive",
      energyCost: 0,
      energyType: "💡",
      shortEffect: "你开口前先停一下，大家会等。",
      fullEffect: "影响周围成员的思考深度，使团队讨论的质量和深度自然提升，减少肤浅闲聊。",
      icon: "🧠"
    }
  },

  "spider": {
    attribute: "🕸️ 连接",
    cardTitle: "人脉架构师",
    activeSkill: {
      name: "人脉联结网",
      type: "active",
      energyCost: 1,
      energyType: "🕸️",
      shortEffect: "两句话让陌生人变熟人",
      fullEffect: "快速识别团队成员间的隐藏共同点和潜在连接，促成意想不到的深度对话和合作关系。",
      icon: "🔗"
    },
    passiveSkill: {
      name: "关系雷达",
      type: "passive",
      energyCost: 0,
      energyType: "🕸️",
      shortEffect: "谁和谁熟，你坐一会儿就看出来。",
      fullEffect: "自然维护和强化与他人的弱连接关系，使人脉网络持续扩大和巩固，不需刻意经营。",
      icon: "🌐"
    }
  },

  "dolphin_calm": {
    attribute: "🌊 调和",
    cardTitle: "情绪冲浪手",
    activeSkill: {
      name: "情绪冲浪",
      type: "active",
      energyCost: 1,
      energyType: "🌊",
      shortEffect: "气氛一僵，你能圆回来。",
      fullEffect: "巧妙化解紧张气氛和小型冲突，将负面情绪转化为平和状态，恢复团队和谐。",
      icon: "🏄"
    },
    passiveSkill: {
      name: "平滑波纹",
      type: "passive",
      energyCost: 0,
      energyType: "🌊",
      shortEffect: "场面一急，你的语速还是那样。",
      fullEffect: "稳定周围的情绪波动，使团队氛围更加平和稳定，减少戏剧化的情绪起伏。",
      icon: "〰️"
    }
  },

  "hamster_praise": {
    attribute: "✨ 鼓舞",
    cardTitle: "闪光捕手",
    activeSkill: {
      name: "闪光捕捉术",
      type: "active",
      energyCost: 1,
      energyType: "✨",
      shortEffect: "夸得准，让人眼里有光",
      fullEffect: "精准捕捉他人的优点和闪光时刻，通过真诚赞美大幅提升对方的自信心和积极性。",
      icon: "✨"
    },
    passiveSkill: {
      name: "掌声回响",
      type: "passive",
      energyCost: 0,
      energyType: "✨",
      shortEffect: "你夸人会说清，他到底好在哪。",
      fullEffect: "为他人的努力和成就自动提供正向反馈，营造充满鼓励和认可的氛围。",
      icon: "👏"
    }
  },

  "rooster": {
    attribute: "☀️ 暖意",
    cardTitle: "小太阳发光体",
    activeSkill: {
      name: "第一句话",
      type: "active",
      energyCost: 2,
      energyType: "☀️",
      shortEffect: "有人沉下脸，你会先开口。",
      fullEffect: "散发强大的正能量光环，持续提升周围所有人的心情和幸福感，效果可持续15分钟。",
      icon: "☀️"
    },
    passiveSkill: {
      name: "桌上暖光",
      type: "passive",
      energyCost: 0,
      energyType: "☀️",
      shortEffect: "你在，桌上的人会松下来。",
      fullEffect: "保持稳定的阳光心态，不易受周围负面情绪影响，同时为他人提供情绪避难所。",
      icon: "🌞"
    }
  },

  "elephant": {
    attribute: "🐘 安定",
    cardTitle: "定心锚点",
    activeSkill: {
      name: "象鼻定心锚",
      type: "active",
      energyCost: 1,
      energyType: "🐘",
      shortEffect: "你一表态，大家就有底",
      fullEffect: "在不确定或混乱的情况下，提供稳如泰山的安全感和确定性，让所有人都能安心。",
      icon: "⚓"
    },
    passiveSkill: {
      name: "厚重守护",
      type: "passive",
      energyCost: 0,
      energyType: "🐘",
      shortEffect: "场面一乱，大家会先看向你。",
      fullEffect: "凭借稳重可靠的存在感，持续提升团队的整体安全感和信任度。",
      icon: "🛡️"
    }
  },

  "turtle": {
    attribute: "💎 真知",
    cardTitle: "真知炮台",
    activeSkill: {
      name: "真知慢放炮",
      type: "active",
      energyCost: 3,
      energyType: "💎",
      shortEffect: "别人急，你慢一拍再答。",
      fullEffect: "经过深思熟虑后给出的见解往往一针见血，需要较长蓄力时间，但命中时能引发团队顿悟。",
      icon: "💎"
    },
    passiveSkill: {
      name: "慢热雷达",
      type: "passive",
      energyCost: 0,
      energyType: "💎",
      shortEffect: "新场合里，你会先看一圈再坐下。",
      fullEffect: "保持细致入微的观察力，能察觉到他人容易忽略的重要细节和模式。",
      icon: "👀"
    }
  },

  "octopus": {
    attribute: "🎨 灵感",
    cardTitle: "脑洞喷泉",
    activeSkill: {
      name: "脑洞喷墨术",
      type: "active",
      energyCost: 1,
      energyType: "🎨",
      shortEffect: "三个方向，让讨论活起来",
      fullEffect: "快速产生3个不同方向的创意想法，为讨论注入新鲜视角，激发团队脑暴灵感。",
      icon: "💡"
    },
    passiveSkill: {
      name: "联想天线",
      type: "passive",
      energyCost: 0,
      energyType: "🎨",
      shortEffect: "你接话会跳到别处，又绕回来。",
      fullEffect: "保持多个思维线程并行运作，使脑暴会议的创意产出量提升50%。",
      icon: "🧵"
    }
  },

  "cat": {
    attribute: "🌙 陪伴",
    cardTitle: "静默守护者",
    activeSkill: {
      name: "轻声接话",
      type: "active",
      energyCost: 1,
      energyType: "🌙",
      shortEffect: "别人卡住，你会接一句。",
      fullEffect: "营造一个没有表现压力的舒适空间，让内向者也能自在参与，不必强迫自己。",
      icon: "🔮"
    },
    passiveSkill: {
      name: "静默结界",
      type: "passive",
      energyCost: 0,
      energyType: "🌙",
      shortEffect: "你在，桌上的人会放低声音。",
      fullEffect: "通过安静而温和的存在，让他人感到被接纳和理解，减轻社交表现焦虑。",
      icon: "🌙"
    }
  }
} satisfies Record<ArchetypeId, ArchetypeSkillSet>;

/**
 * Get skill set for a specific archetype
 * @param archetype - The archetype Chinese name
 * @returns Skill set or undefined if archetype not found
 */
export function getArchetypeSkills(archetype: string): ArchetypeSkillSet | undefined {
  return Object.prototype.hasOwnProperty.call(archetypeSkills, archetype) ? (archetypeSkills as Record<string, ArchetypeSkillSet>)[archetype] : undefined;
}

/**
 * Check if an archetype has skills defined
 * @param archetype - The archetype Chinese name
 * @returns True if skills exist for this archetype
 */
export function hasArchetypeSkills(archetype: string): boolean {
  return Object.prototype.hasOwnProperty.call(archetypeSkills, archetype);
}

/**
 * Get all available archetype names with skills
 * @returns Array of archetype Chinese names
 */
export function getAllSkillArchetypes(): string[] {
  return Object.keys(archetypeSkills);
}
