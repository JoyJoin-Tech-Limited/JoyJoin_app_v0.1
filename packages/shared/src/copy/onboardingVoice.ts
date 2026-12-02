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
  'essential-displayName': '先起个名字，之后大家就这么叫你。',
  'essential-intent': '先说你想要什么，我按这个排桌。',
  'essential-aboutYou': '年龄和阶段填上，排桌会看这两项。',
  'essential-professionalProfile': '学历、职业、行业，一屏填完。',
  'essential-location': '你从哪来、现在住哪，填这一次就好。',
  'essential-submit-success': '名片存好了，下一步选兴趣。',
  'essential-back': '回去改一下没关系，改完再回来。',
  'extended-interests': '先点一项，再点同一项就能升温。最高那一档，就是你最想聊的。',
  'extended-category-food': '火锅、咖啡、小酒馆，先标一个。',
  'extended-category-play': '剧本杀、KTV，挑一个你想去的。',
  'extended-category-sports': '徒步、露营、骑行，挑一个你会去的。',
  'extended-category-culture': '展览、电影、演唱会，挑一个你想看的现场。',
  'extended-category-life': '摄影、穿搭、CityWalk，挑几样你平时就在做的。',
  'extended-category-growth': '阅读、事业、学语言，挑一个你想往前走的。',
  // Amendment A1 (AC-17): preamble-style — points AT the insight card without
  // pre-revealing its content and without promising matching behaviour.
  'profile-review': '这张卡里有几处悦仔想指给你看——看完再确认。',
  // PR-9: the return hook — points at Discover, no availability promise.
  'discover-arrival': '有合适的局，悦仔会在发现页告诉你',
};

type ArchetypeVoiceMap = Record<string, Record<OnboardingVoiceStepId, string>>;

const TIER_A_LINES: ArchetypeVoiceMap = {
  corgi: {
    'essential-displayName': '起个名字吧，柯基——挑个一开口就笑场的。',
    'essential-intent': '先选想玩的方向，柯基——剩下的交给我。',
    'essential-aboutYou': '年龄和阶段填上，柯基——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，柯基——一屏填完。',
    'essential-location': '你从哪来、现在住哪？柯基，两个都填上。',
    'essential-submit-success': '名片收好了，柯基——下一步选兴趣。',
    'essential-back': '回头改一下没问题，柯基——场子还在，慢慢来。',
    'extended-interests': '先点一项，再点同一项就能升温，柯基——你挑话题一向准。',
    'extended-category-food': '饭局是你的主场，柯基——先标一个。',
    'extended-category-play': '这一区写着你的名字，柯基——点一个。',
    'extended-category-sports': '动起来更热闹，柯基——挑一个你带头的。',
    'extended-category-culture': '看展看演出也要搭子，柯基——标一个。',
    'extended-category-life': '日子过得有声有色，柯基——挑一个你想晒的。',
    'extended-category-growth': '成长你也能聊成热场，柯基——选一个方向。',
    'profile-review': '柯基，这张卡里有几处悦仔想指给你看——看完再确认也不迟。',
    'discover-arrival': '柯基，发现页留着几个热闹的局——回来挑一个',
  },
  rooster: {
    'essential-displayName': '起个名字吧，小太阳——好记，也要稳。',
    'essential-intent': '先选想去哪一类，小太阳——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，小太阳——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，小太阳——一屏填完。',
    'essential-location': '你从哪来、现在住哪？小太阳，两个都填上。',
    'essential-submit-success': '名片收好了，小太阳——下一步选兴趣。',
    'essential-back': '回头再改没问题，小太阳——稳妥的人不赶时间。',
    'extended-interests': '先点一项，再点同一项升温，小太阳——按你的节奏来。',
    'extended-category-food': '先从胃开始，小太阳——挑一个你常去的。',
    'extended-category-play': '挑一个你愿意常去的场，小太阳。',
    'extended-category-sports': '标一个你一直在练的，小太阳。',
    'extended-category-culture': '选一个你会再去的现场，小太阳。',
    'extended-category-life': '日常怎么过，小太阳——挑一个你想分享的。',
    'extended-category-growth': '选一个你愿意长期做的，小太阳。',
    'profile-review': '小太阳，这张卡里有几处悦仔想指给你看——按你的节奏看完再确认。',
    'discover-arrival': '小太阳，发现页有几个节奏合适的局——回来看看',
  },
  hamster_praise: {
    'essential-displayName': '起个名字吧，仓鼠——好听就行。',
    'essential-intent': '先选你想去的方向，仓鼠——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，仓鼠——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，仓鼠——一屏填完。',
    'essential-location': '你从哪来、现在住哪？仓鼠，两个都填上。',
    'essential-submit-success': '名片收好了，仓鼠——下一步选兴趣。',
    'essential-back': '回头改一下没关系，仓鼠——慢慢填，我在呢。',
    'extended-interests': '先点一项，再点同一项升温，仓鼠——这两下就够。',
    'extended-category-food': '挑一个你想边吃边夸的，仓鼠。',
    'extended-category-play': '挑一个你想给大家叫好的局，仓鼠。',
    'extended-category-sports': '挑一个你愿意一起流汗的，仓鼠。',
    'extended-category-culture': '标一个你想散场后聊两句的现场，仓鼠。',
    'extended-category-life': '挑一个你想讲给同桌的日常，仓鼠。',
    'extended-category-growth': '挑一个你想给别人鼓掌的方向，仓鼠。',
    'profile-review': '仓鼠，这张卡里有几处悦仔想指给你看——慢慢看，看完再确认。',
    'discover-arrival': '仓鼠，发现页有几个值得夸的局——回来看看',
  },
  fox: {
    'essential-displayName': '起个名字吧，狐狸——一开口就有戏。',
    'essential-intent': '先选你想探的方向，狐狸——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，狐狸——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，狐狸——一屏填完。',
    'essential-location': '你从哪来、现在住哪？狐狸，两个都填上。',
    'essential-submit-success': '名片收好了，狐狸——下一步淘兴趣。',
    'essential-back': '回头翻改没问题，狐狸——好东西值得多看一眼。',
    'extended-interests': '先点一项，再点同一项升温，狐狸——你的鼻子一向准。',
    'extended-category-food': '标出你私藏的那一口，狐狸。',
    'extended-category-play': '挑一个你闻着就想去的，狐狸。',
    'extended-category-sports': '挑一个你想带队去的户外，狐狸。',
    'extended-category-culture': '标一个别人还没发现的现场，狐狸。',
    'extended-category-life': '挑一个你最有心得的，狐狸。',
    'extended-category-growth': '挑一个你觉得最有料的方向，狐狸。',
    'profile-review': '狐狸，这张卡里有几处悦仔想指给你看——看完再去寻宝。',
    'discover-arrival': '狐狸，发现页藏着几个新局——回来翻翻',
  },
  dolphin_calm: {
    'essential-displayName': '起个名字吧，海豚——读着顺口就好。',
    'essential-intent': '先选你觉得舒服的方向，海豚——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，海豚——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，海豚——一屏填完。',
    'essential-location': '你从哪来、现在住哪？海豚，两个都填上。',
    'essential-submit-success': '名片收好了，海豚——下一步选兴趣。',
    'essential-back': '回头调整没关系，海豚——按你的节奏来。',
    'extended-interests': '先点一项，再点同一项升温，海豚——跟着感觉走。',
    'extended-category-food': '先看口味，海豚——挑一个你吃着舒服的。',
    'extended-category-play': '挑一个能松下来的场，海豚。',
    'extended-category-sports': '标一个你做着自在的运动，海豚。',
    'extended-category-culture': '挑一个你想去的现场，海豚。',
    'extended-category-life': '挑一个你过得最顺的方式，海豚。',
    'extended-category-growth': '挑一个你心里踏实的方向，海豚。',
    'profile-review': '海豚，这张卡里有几处悦仔想指给你看——顺着看下去就好。',
    'discover-arrival': '海豚，发现页有几个气场合适的局——舒服就回来看看',
  },
  spider: {
    'essential-displayName': '起个名字吧，织网师——第一根线从这里起。',
    'essential-intent': '先选你想撒网的方向，织网师——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，织网师——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，织网师——一屏填完。',
    'essential-location': '你从哪来、现在住哪？织网师，两个都填上。',
    'essential-submit-success': '名片收好了，织网师——下一步标兴趣。',
    'essential-back': '回头补一个结点没关系，织网师——网会越织越稳。',
    'extended-interests': '先点一项，再点同一项升温，织网师——你最会找连接点。',
    'extended-category-food': '标一个你想用来开场的口味，织网师。',
    'extended-category-play': '挑一个你想攒起来的局，织网师。',
    'extended-category-sports': '挑一个你想约人同行的运动，织网师。',
    'extended-category-culture': '标一个你想和人一起看的现场，织网师。',
    'extended-category-life': '挑一个你想慢慢织进网里的日常，织网师。',
    'extended-category-growth': '挑一个你想搭线的方向，织网师。',
    'profile-review': '织网师，这张卡里有几处悦仔想指给你看——先看清楚，再决定下一步。',
    'discover-arrival': '织网师，发现页已经搭好第一条线——回来接着织',
  },
  koala: {
    'essential-displayName': '起个名字吧，考拉——听着让人安心。',
    'essential-intent': '先选你想去的方向，考拉——我慢慢排。',
    'essential-aboutYou': '年龄和阶段填上，考拉——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，考拉——一屏填完。',
    'essential-location': '你从哪来、现在住哪？考拉，两个都填上。',
    'essential-submit-success': '名片收好了，考拉——下一步选兴趣，不急。',
    'essential-back': '回头改一下没关系，考拉——放松点，我等你。',
    'extended-interests': '先点一项，再点同一项升温，考拉——按你的节奏。',
    'extended-category-food': '挑一个你想慢慢吃的，考拉。',
    'extended-category-play': '挑一个不费劲的局，考拉。',
    'extended-category-sports': '标一个你做起来最舒服的，考拉。',
    'extended-category-culture': '挑一个你想安静看完的现场，考拉。',
    'extended-category-life': '挑一个你想分给同桌的日常，考拉。',
    'extended-category-growth': '挑一个你做着安心的方向，考拉。',
    'profile-review': '考拉，这张卡里有几处悦仔想指给你看——不用急，看完再确认。',
    'discover-arrival': '考拉，发现页给你留了几个安静的局——想来了就回来',
  },
  octopus: {
    'essential-displayName': '起个名字吧，章鱼——离谱一点也行。',
    'essential-intent': '先选你想拆的方向，章鱼——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，章鱼——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，章鱼——一屏填完。',
    'essential-location': '你从哪来、现在住哪？章鱼，两个都填上。',
    'essential-submit-success': '名片收好了，章鱼——下一步选兴趣。',
    'essential-back': '回头改一笔没关系，章鱼——灵感随时可以回来。',
    'extended-interests': '先点一项，再点同一项升温，章鱼——你的触角一向灵。',
    'extended-category-food': '先喂饱好奇心，章鱼——标一个你想尝的。',
    'extended-category-play': '挑一个你最想试的玩法，章鱼。',
    'extended-category-sports': '挑一个你还没试过的运动，章鱼。',
    'extended-category-culture': '标一个你想一头钻进去的现场，章鱼。',
    'extended-category-life': '挑一个新花样，章鱼——排列组合你最会。',
    'extended-category-growth': '挑一张你想打开的新地图，章鱼。',
    'profile-review': '章鱼，这张卡里有几处悦仔想指给你看——说不定有一处连你自己都没料到。',
    'discover-arrival': '章鱼，发现页有几个想不到的局——回来拆开看看',
  },
  owl: {
    'essential-displayName': '起个名字吧，猫头鹰——要让人记住。',
    'essential-intent': '先选你想深聊的方向，猫头鹰——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，猫头鹰——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，猫头鹰——一屏填完。',
    'essential-location': '你从哪来、现在住哪？猫头鹰，两个都填上。',
    'essential-submit-success': '名片收好了，猫头鹰——下一步挑话题。',
    'essential-back': '回头斟酌一下没关系，猫头鹰——不急。',
    'extended-interests': '先点一项，再点同一项升温，猫头鹰——你挑话题一向毒。',
    'extended-category-food': '标一个你想边吃边看的，猫头鹰。',
    'extended-category-play': '挑一个你想认真玩的局，猫头鹰。',
    'extended-category-sports': '挑一个你想慢慢体会的运动，猫头鹰。',
    'extended-category-culture': '标一个你想从头看到尾的现场，猫头鹰。',
    'extended-category-life': '挑一个你想研究透的，猫头鹰。',
    'extended-category-growth': '挑一个你能追到底的方向，猫头鹰。',
    'profile-review': '猫头鹰，这张卡里有几处悦仔想指给你看——值得你多看两眼。',
    'discover-arrival': '猫头鹰，发现页有几个值得深聊的局——看准了再回来',
  },
  elephant: {
    'essential-displayName': '起个名字吧，大象——要稳，也要好叫。',
    'essential-intent': '先选你放心的方向，大象——我照着排。',
    'essential-aboutYou': '年龄和阶段填上，大象——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，大象——一屏填完。',
    'essential-location': '你从哪来、现在住哪？大象，两个都填上。',
    'essential-submit-success': '名片收好了，大象——下一步选兴趣。',
    'essential-back': '回头改一下没关系，大象——不急。',
    'extended-interests': '先点一项，再点同一项升温，大象——稳着来。',
    'extended-category-food': '标一个你拿得出手的口味，大象。',
    'extended-category-play': '挑一个你能稳稳带起来的场，大象。',
    'extended-category-sports': '挑一个你一直在坚持的运动，大象。',
    'extended-category-culture': '标一个你会准时到的现场，大象。',
    'extended-category-life': '挑一个你过得最有心得的，大象。',
    'extended-category-growth': '挑一个你愿意长期做的方向，大象。',
    'profile-review': '大象，这张卡里有几处悦仔想指给你看——看完再稳稳确认。',
    'discover-arrival': '大象，发现页排好了几个踏实的局——回来坐一桌',
  },
  turtle: {
    'essential-displayName': '起个名字吧，龟龟——想好了再定。',
    'essential-intent': '先选你想去的方向，龟龟——按你的速度来。',
    'essential-aboutYou': '年龄和阶段填上，龟龟——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，龟龟——一屏填完。',
    'essential-location': '你从哪来、现在住哪？龟龟，两个都填上。',
    'essential-submit-success': '名片收好了，龟龟——下一步选兴趣。',
    'essential-back': '回头改一下没关系，龟龟——慢慢来，都来得及。',
    'extended-interests': '先点一项，再点同一项升温，龟龟——按你的速度。',
    'extended-category-food': '挑一个你不赶时间的口味，龟龟。',
    'extended-category-play': '挑一个你能慢热融入的局，龟龟。',
    'extended-category-sports': '标一个你不着急的运动，龟龟。',
    'extended-category-culture': '挑一个你想慢慢品的现场，龟龟。',
    'extended-category-life': '挑一个你愿意花时间的过法，龟龟。',
    'extended-category-growth': '挑一个你想慢慢走的方向，龟龟。',
    'profile-review': '龟龟，这张卡里有几处悦仔想指给你看——慢慢来，看完再说。',
    'discover-arrival': '龟龟，发现页留着几个合适的局——按你的速度回来',
  },
  cat: {
    'essential-displayName': '起个名字吧，猫猫——低调也行，好记就行。',
    'essential-intent': '先选你想露面的方向，猫猫——我照这个排。',
    'essential-aboutYou': '年龄和阶段填上，猫猫——排桌会看这两项。',
    'essential-professionalProfile': '学历、职业、行业，猫猫——一屏填完。',
    'essential-location': '你从哪来、现在住哪？猫猫，两个都填上。',
    'essential-submit-success': '名片收好了，猫猫——下一步标兴趣。',
    'essential-back': '回头调整没关系，猫猫——不急。',
    'extended-interests': '先点一项，再点同一项升温，猫猫——你挑得准。',
    'extended-category-food': '先标一个你真喜欢的口味，猫猫。',
    'extended-category-play': '挑一个你愿意露面的局，猫猫。',
    'extended-category-sports': '挑一个你一个人也愿意做的运动，猫猫。',
    'extended-category-culture': '标一个你想安静看完的现场，猫猫。',
    'extended-category-life': '挑一个你私藏的生活方式，猫猫。',
    'extended-category-growth': '挑一个你想默默做的方向，猫猫。',
    'profile-review': '猫猫，这张卡里有几处悦仔想指给你看——安静地看就好。',
    'discover-arrival': '猫猫，发现页有几个新局——想露面时再回来',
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
