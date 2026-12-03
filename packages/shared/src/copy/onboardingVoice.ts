/**
 * Onboarding Archetype Voice Matrix (Bet 1 人格在场, 2026-07-31)
 *
 * After the archetype reveal, onboarding steps 6–8 must keep "knowing who
 * the user is" — Xiaoyue narrates each step AS the user's archetype instead
 * of addressing an anonymous form-filler.
 *
 * Structure (PM R2):
 * - TIER_B_LINES: step-level fallback lines. Any missing Tier A key falls
 *   back here, so the matrix can layer in batches and a renamed/removed
 *   step degrades silently instead of crashing.
 * - TIER_A_LINES: the full 12-archetype × 16-step voice matrix (founder
 *   decision: Tier A over Tier B template). R3-9 (2026-08-18) added the six
 *   extended-category-* keys so the interest taxonomy's per-category hint
 *   lines also speak in the user's archetype voice. PR-9 (2026-08-26) added
 *   `discover-arrival`: the return-hook line 悦仔 speaks on the first-visit
 *   Discover coachmark, echoing the FinalStage promise "有合适的局，悦仔会在
 *   发现页告诉你".
 *
 * Voice rules: Xiaoyue register (warm, playful, non-clinical), zero emoji,
 * never evaluative/mock an archetype, one sentence per line. Every line
 * passes the brand-copy 🔴 Hard Rules (see docs/copy/brand-copy-strategy.md).
 */

export type OnboardingVoiceStepId =
  | 'essential-displayName'
  | 'essential-intent'
  | 'essential-aboutYou'
  | 'essential-professionalProfile'
  | 'essential-location'
  | 'essential-submit-success'
  | 'essential-back'
  | 'extended-interests'
  | 'extended-category-food'
  | 'extended-category-play'
  | 'extended-category-sports'
  | 'extended-category-culture'
  | 'extended-category-life'
  | 'extended-category-growth'
  | 'profile-review'
  | 'discover-arrival';

export const ONBOARDING_VOICE_STEP_IDS: readonly OnboardingVoiceStepId[] = [
  'essential-displayName',
  'essential-intent',
  'essential-aboutYou',
  'essential-professionalProfile',
  'essential-location',
  'essential-submit-success',
  'essential-back',
  'extended-interests',
  'extended-category-food',
  'extended-category-play',
  'extended-category-sports',
  'extended-category-culture',
  'extended-category-life',
  'extended-category-growth',
  'profile-review',
  'discover-arrival',
];

const TIER_B_LINES: Record<OnboardingVoiceStepId, string> = {
  'essential-displayName': '先起个名字，之后大家就这么叫你',
  'essential-intent': '先选你想要的',
  'essential-aboutYou': '填年龄和阶段',
  'essential-professionalProfile': '一屏填完这三项',
  'essential-location': '填家乡和现居',
  'essential-submit-success': '名片存好了',
  'essential-back': '回去改也没关系',
  'extended-interests': '点同一项就能升温',
  'extended-category-food': '先标一个',
  'extended-category-play': '挑一个你想去的',
  'extended-category-sports': '挑一个你会去的',
  'extended-category-culture': '挑一个你想看的',
  'extended-category-life': '挑几样你常做的',
  'extended-category-growth': '挑一个你想做的',
  // Amendment A1 (AC-17): preamble-style — points AT the insight card without
  // pre-revealing its content and without promising matching behaviour.
  'profile-review': '这张卡有几处想指给你看，看完再确认',
  // PR-9: the return hook — points at Discover, no availability promise.
  'discover-arrival': '有合适的局，去发现页看看',
};

type ArchetypeVoiceMap = Record<string, Record<OnboardingVoiceStepId, string>>;

const TIER_A_LINES: ArchetypeVoiceMap = {
  corgi: {
    'essential-displayName': '起个名字吧，挑个一开口就笑场的',
    'essential-intent': '先选想玩的方向，剩下的交给我',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣',
    'essential-back': '回头改一下没问题，场子还在，慢慢来',
    'extended-interests': '先点一项，再点同一项就能升温，你挑话题一向准',
    'extended-category-food': '饭局是你的主场，先标一个',
    'extended-category-play': '这一区写着你的名字，点一个',
    'extended-category-sports': '动起来更热闹，挑一个你带头的',
    'extended-category-culture': '看展看演出也要搭子，标一个',
    'extended-category-life': '日子过得有声有色，挑一个你想晒的',
    'extended-category-growth': '成长你也能聊成热场，选一个方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，看完再确认也不迟',
    'discover-arrival': '发现页留着几个热闹的局，回来挑一个',
  },
  rooster: {
    'essential-displayName': '起个名字吧，好记，也要稳',
    'essential-intent': '先选想去哪一类，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣',
    'essential-back': '回头再改没问题，稳妥的人不赶时间',
    'extended-interests': '先点一项，再点同一项升温，按你的节奏来',
    'extended-category-food': '先从胃开始，挑一个你常去的',
    'extended-category-play': '挑一个你愿意常去的场',
    'extended-category-sports': '标一个你一直在练的',
    'extended-category-culture': '选一个你会再去的现场',
    'extended-category-life': '日常怎么过，挑一个你想分享的',
    'extended-category-growth': '选一个你愿意长期做的',
    'profile-review': '这张卡里有几处悦仔想指给你看，按你的节奏看完再确认',
    'discover-arrival': '发现页有几个节奏合适的局，回来看看',
  },
  hamster_praise: {
    'essential-displayName': '起个名字吧，好听就行',
    'essential-intent': '先选你想去的方向，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣',
    'essential-back': '回头改一下没关系，慢慢填，我在呢',
    'extended-interests': '先点一项，再点同一项升温，这两下就够',
    'extended-category-food': '挑一个你想边吃边夸的',
    'extended-category-play': '挑一个你想给大家叫好的局',
    'extended-category-sports': '挑一个你愿意一起流汗的',
    'extended-category-culture': '标一个你想散场后聊两句的现场',
    'extended-category-life': '挑一个你想讲给同桌的日常',
    'extended-category-growth': '挑一个你想给别人鼓掌的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，慢慢看，看完再确认',
    'discover-arrival': '发现页有几个值得夸的局，回来看看',
  },
  fox: {
    'essential-displayName': '起个名字吧，一开口就有戏',
    'essential-intent': '先选你想探的方向，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步淘兴趣',
    'essential-back': '回头翻改没问题，好东西值得多看一眼',
    'extended-interests': '先点一项，再点同一项升温，你的鼻子一向准',
    'extended-category-food': '标出你私藏的那一口',
    'extended-category-play': '挑一个你闻着就想去的',
    'extended-category-sports': '挑一个你想带队去的户外',
    'extended-category-culture': '标一个别人还没发现的现场',
    'extended-category-life': '挑一个你最有心得的',
    'extended-category-growth': '挑一个你觉得最有料的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，看完再去寻宝',
    'discover-arrival': '发现页藏着几个新局，回来翻翻',
  },
  dolphin_calm: {
    'essential-displayName': '起个名字吧，读着顺口就好',
    'essential-intent': '先选你觉得舒服的方向，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣',
    'essential-back': '回头调整没关系，按你的节奏来',
    'extended-interests': '先点一项，再点同一项升温，跟着感觉走',
    'extended-category-food': '先看口味，挑一个你吃着舒服的',
    'extended-category-play': '挑一个能松下来的场',
    'extended-category-sports': '标一个你做着自在的运动',
    'extended-category-culture': '挑一个你想去的现场',
    'extended-category-life': '挑一个你过得最顺的方式',
    'extended-category-growth': '挑一个你心里踏实的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，顺着看下去就好',
    'discover-arrival': '发现页有几个气场合适的局，舒服就回来看看',
  },
  spider: {
    'essential-displayName': '起个名字吧，第一根线从这里起',
    'essential-intent': '先选你想撒网的方向，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步标兴趣',
    'essential-back': '回头补一个结点没关系，网会越织越稳',
    'extended-interests': '先点一项，再点同一项升温，你最会找连接点',
    'extended-category-food': '标一个你想用来开场的口味',
    'extended-category-play': '挑一个你想攒起来的局',
    'extended-category-sports': '挑一个你想约人同行的运动',
    'extended-category-culture': '标一个你想和人一起看的现场',
    'extended-category-life': '挑一个你想慢慢织进网里的日常',
    'extended-category-growth': '挑一个你想搭线的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，先看清楚，再决定下一步',
    'discover-arrival': '发现页已经搭好第一条线，回来接着织',
  },
  koala: {
    'essential-displayName': '起个名字吧，听着让人安心',
    'essential-intent': '先选你想去的方向，我慢慢排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣，不急',
    'essential-back': '回头改一下没关系，放松点，我等你',
    'extended-interests': '先点一项，再点同一项升温，按你的节奏',
    'extended-category-food': '挑一个你想慢慢吃的',
    'extended-category-play': '挑一个不费劲的局',
    'extended-category-sports': '标一个你做起来最舒服的',
    'extended-category-culture': '挑一个你想安静看完的现场',
    'extended-category-life': '挑一个你想分给同桌的日常',
    'extended-category-growth': '挑一个你做着安心的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，不用急，看完再确认',
    'discover-arrival': '发现页给你留了几个安静的局，想来了就回来',
  },
  octopus: {
    'essential-displayName': '起个名字吧，离谱一点也行',
    'essential-intent': '先选你想拆的方向，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣',
    'essential-back': '回头改一笔没关系，灵感随时可以回来',
    'extended-interests': '先点一项，再点同一项升温，你的触角一向灵',
    'extended-category-food': '先喂饱好奇心，标一个你想尝的',
    'extended-category-play': '挑一个你最想试的玩法',
    'extended-category-sports': '挑一个你还没试过的运动',
    'extended-category-culture': '标一个你想一头钻进去的现场',
    'extended-category-life': '挑一个新花样，排列组合你最会',
    'extended-category-growth': '挑一张你想打开的新地图',
    'profile-review': '这张卡有几处想指给你看，说不定你也没料到',
    'discover-arrival': '发现页有几个想不到的局，回来拆开看看',
  },
  owl: {
    'essential-displayName': '起个名字吧，要让人记住',
    'essential-intent': '先选你想深聊的方向，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步挑话题',
    'essential-back': '回头斟酌一下没关系，不急',
    'extended-interests': '先点一项，再点同一项升温，你挑话题一向毒',
    'extended-category-food': '标一个你想边吃边看的',
    'extended-category-play': '挑一个你想认真玩的局',
    'extended-category-sports': '挑一个你想慢慢体会的运动',
    'extended-category-culture': '标一个你想从头看到尾的现场',
    'extended-category-life': '挑一个你想研究透的',
    'extended-category-growth': '挑一个你能追到底的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，值得你多看两眼',
    'discover-arrival': '发现页有几个值得深聊的局，看准了再回来',
  },
  elephant: {
    'essential-displayName': '起个名字吧，要稳，也要好叫',
    'essential-intent': '先选你放心的方向，我照着排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣',
    'essential-back': '回头改一下没关系，不急',
    'extended-interests': '先点一项，再点同一项升温，稳着来',
    'extended-category-food': '标一个你拿得出手的口味',
    'extended-category-play': '挑一个你能稳稳带起来的场',
    'extended-category-sports': '挑一个你一直在坚持的运动',
    'extended-category-culture': '标一个你会准时到的现场',
    'extended-category-life': '挑一个你过得最有心得的',
    'extended-category-growth': '挑一个你愿意长期做的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，看完再稳稳确认',
    'discover-arrival': '发现页排好了几个踏实的局，回来坐一桌',
  },
  turtle: {
    'essential-displayName': '起个名字吧，想好了再定',
    'essential-intent': '先选你想去的方向，按你的速度来',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步选兴趣',
    'essential-back': '回头改一下没关系，慢慢来，都来得及',
    'extended-interests': '先点一项，再点同一项升温，按你的速度',
    'extended-category-food': '挑一个你不赶时间的口味',
    'extended-category-play': '挑一个你能慢热融入的局',
    'extended-category-sports': '标一个你不着急的运动',
    'extended-category-culture': '挑一个你想慢慢品的现场',
    'extended-category-life': '挑一个你愿意花时间的过法',
    'extended-category-growth': '挑一个你想慢慢走的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，慢慢来，看完再说',
    'discover-arrival': '发现页留着几个合适的局，按你的速度回来',
  },
  cat: {
    'essential-displayName': '起个名字吧，低调也行，好记就行',
    'essential-intent': '先选你想露面的方向，我照这个排',
    'essential-aboutYou': '填年龄和阶段',
    'essential-professionalProfile': '一屏填完这三项',
    'essential-location': '你从哪来、现在住哪，两个都填上',
    'essential-submit-success': '名片收好了，下一步标兴趣',
    'essential-back': '回头调整没关系，不急',
    'extended-interests': '先点一项，再点同一项升温，你挑得准',
    'extended-category-food': '先标一个你真喜欢的口味',
    'extended-category-play': '挑一个你愿意露面的局',
    'extended-category-sports': '挑一个你一个人也愿意做的运动',
    'extended-category-culture': '标一个你想安静看完的现场',
    'extended-category-life': '挑一个你私藏的生活方式',
    'extended-category-growth': '挑一个你想默默做的方向',
    'profile-review': '这张卡里有几处悦仔想指给你看，安静地看就好',
    'discover-arrival': '发现页有几个新局，想露面时再回来',
  },
};

/**
 * Resolve the Xiaoyue voice line for an onboarding step. Tier A (archetype
 * voice) wins when present; Tier B step default is the graceful fallback
 * for unknown archetypes and future matrix gaps.
 */
export function getOnboardingVoiceLine(
  stepId: OnboardingVoiceStepId,
  archetype?: string | null,
): string {
  if (archetype) {
    const line = TIER_A_LINES[archetype]?.[stepId];
    if (line) return line;
  }
  return TIER_B_LINES[stepId];
}

/** Test/audit hook: raw tables (never mutate from product code). */
export const ONBOARDING_VOICE_TABLES = {
  tierB: TIER_B_LINES,
  tierA: TIER_A_LINES,
} as const;
