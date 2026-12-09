/**
 * Context-aware subtitle copy for the Discover page header.
 * Generates warm, personalized lines based on user state.
 */

interface DiscoverHeaderContext {
  displayName: string
  archetype?: string | null
  registrationCount: number
  openPoolCount: number
  hasMatchingResult?: boolean
}

const ARCHETYPE_TAGLINES: Record<string, string[]> = {
  corgi: ['冷场的时候，你会先开口', '你一开口，别人也跟着放松'],
  rooster: ['你会记得给谁续杯', '有人没说完，你会接一句'],
  hamster_praise: ['别人没说完的话，你会记住', '你夸人，能说出具体哪里好'],
  fox: ['一条小巷，你也能聊出故事', '没去过的地方，你先想去看看'],
  dolphin_calm: ['有人急了，你的语速还是那样', '谁的话被盖过去，你会接回来'],
  spider: ['谁和谁熟，你坐一会儿就看出来', '两个人聊不到一起，你会搭个话头'],
  koala: ['朋友难过时，会先来找你', '你不急着给办法，会先听完'],
  octopus: ['你接话会跳到别处，过两分钟又绕回来', '一个话题，你能拐出三个方向'],
  owl: ['听到结论，你会先问它怎么来的', '别人急着下判断，你会再想一层'],
  elephant: ['场面一乱，大家会先看向你', '重的活，你会先接过来'],
  turtle: ['新场合里，你先看一圈再坐下', '开口前，话会在嘴里过一遍'],
  cat: ['你到了，先不出声，找到位置再开口', '谁值得深聊，你看一会儿就知道'],
}

const DEFAULT_TAGLINES = [
  '探索你的下一场悦聚',
  '找到聊得来的人，从一场小局开始',
  '氛围对味，话题自来',
]

function getRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function getDiscoverSubtitle(ctx: DiscoverHeaderContext): string {
  const { archetype, registrationCount, openPoolCount } = ctx

  // User has active registrations — surface progress
  if (registrationCount > 0) {
    if (openPoolCount > 0) {
      return `你已报名 ${registrationCount} 场活动，还有 ${openPoolCount} 场新局在报名中`
    }
    return `你已报名 ${registrationCount} 场活动，成局结果即将揭晓`
  }

  // User has archetype but no registrations — encourage with archetype flavor
  if (archetype) {
    const lines = ARCHETYPE_TAGLINES[archetype] ?? DEFAULT_TAGLINES
    return getRandom(lines)
  }

  // No archetype — nudge toward personality test
  return '先完成氛围测试，解锁你的专属同桌'
}

export function getDiscoverActionLabel(ctx: DiscoverHeaderContext): {
  label: string
  emoji: string
  path: string
} | null {
  const { archetype, registrationCount } = ctx

  // No archetype → primary action is personality test
  if (!archetype) {
    return {
      label: '测测我的氛围原型',
      emoji: '🧩',
      path: '/pages/onboarding/personality-test/index',
    }
  }

  // Has registrations → show my events
  if (registrationCount > 0) {
    return {
      label: '查看我的报名',
      emoji: '📋',
      path: '/pages/events/index',
    }
  }

  // Has archetype, no registrations → no primary action needed
  // The pool cards ARE the action
  return null
}
