/**
 * Profession overlay copy deck — pure string constants.
 *
 * Extracted from `ProfessionChatOverlay.tsx` during a no-behavior-change
 * refactor so the overlay component stays under the harness line-count gate.
 * Nothing here has side effects; the overlay imports and renders these values
 * exactly as before.
 */

export const OPENING_MESSAGES_GENERIC: readonly string[] = [
  '先好奇一下：你平时做什么工作呀？',
  '设计师、产品经理、教师、自由职业都可以说。越具体，悦仔越能帮你挑到聊得来的局。',
]

export const OPENING_MESSAGES_ARCHETYPE = (archetypeName: string): readonly string[] => [
  `作为「${archetypeName}」的你，平时做什么工作呀？`,
  '设计师、产品经理、教师、自由职业都可以说。越具体，悦仔越能帮你挑到聊得来的局。',
]

export const SKIP_RESPONSE_GENERIC = '好呀，先跳过也可以～不过写下职业，第一局的同桌会更对你的味哦'

export const SKIP_RESPONSE_MEMORY = '你刚才说的悦仔记着啦～再补上职业，第一局的同桌会更对你的味哦'

// R3 skip guard — armed label of the post-reveal two-tap header 跳过.
export const SKIP_ARMED_COPY = '仍要跳过？已分析的结果会清空'

// R6 dead-end banner — shown when the send quota is exhausted with no usable
// classification; the banner itself is tappable and executes skip.
export const MAX_SEND_SKIP_BANNER_COPY = '悦仔暂时没读懂这题～先跳过，之后随时能在个人主页补充'

export const INVALID_PROFESSION_MESSAGE = '我还没看懂这个职业/身份，可以换成「产品经理」「做设计」「学生」「自由职业」这类描述，或者点跳过。'

// Profession-specific placeholder examples that rotate
export const ROTATING_PLACEHOLDERS = [
  '告诉我你的职业，比如产品经理、设计师、程序员～',
  '不知道怎么描述？试试说「我帮人解决什么问题」～',
  '全职、自由职业、学生都可以说，没有标准答案～',
]

/**
 * Neutral acknowledgements only (D1/D4). The overlay confirms receipt, then
 * hands off to the classification ladder; it must never characterise the user
 * or predict how a group will receive them. The retired keyword→personality
 * deck (120 entries of "销售大概率是气氛担当") is deliberately gone.
 */
export const PROFESSION_ACK_LINES: readonly string[] = [
  "收到，我先把这个记下来",
  "好，我记一下这个方向",
  "明白，接下来对一下类别和细分",
  "记下了，稍后你确认下归类对不对",
]

/**
 * 同城排桌线 copy builder (commercialization audit #1) — 「本周{city}有 N 场局在排桌」.
 * 排桌 vocabulary per the WeChat review posture. The count must be a real
 * computed value — the caller renders this line only when N ≥ 1 (never a
 * fabricated 0).
 */
export function buildCityPoolLine(city: string, count: number): string {
  return `本周${city}有 ${count} 场局在排桌`
}
