import { INTENT_FLOW_OPTIONS } from '../flowConfig'

const EMPTY_FEEDBACK = '先选几个方向，或直接随缘'
const FLEXIBLE_ONLY_FEEDBACK = '交给悦仔挑'

const COMBO_FEEDBACK: Record<string, string> = {
  'friends,networking': '认识新朋友，也拓展人脉',
  'friends,discussion': '认识新朋友，也聊点深的',
  'friends,fun': '认识新朋友，轻松玩一场',
  'friends,explore': '认识新朋友，也试试新玩法',
  'networking,discussion': '聊得来的，下次还会见',
  'networking,fun': '边玩边聊，也能拓展人脉',
  'networking,explore': '认识同路人，也试试新玩法',
  'discussion,fun': '聊得深，也玩得开',
  'discussion,explore': '聊点深的，也试试新节奏',
  'fun,explore': '轻松玩，也尝点新鲜',
  'friends,networking,discussion': '认识人，也聊得深',
  'friends,fun,explore': '认识人，也玩点新的',
}

const SINGLE_FEEDBACK: Record<string, string> = {
  friends: '多认识一个有趣的人',
  networking: '找能互相帮上忙的人',
  discussion: '悦仔帮你找愿意深聊的桌友',
  fun: '开心就好',
  explore: '试试没玩过的',
  romance: '悦仔记下了',
  flexible: FLEXIBLE_ONLY_FEEDBACK,
}

export function getIntentFeedback(selectedValues: string[]): string {
  if (selectedValues.length === 0) {
    return EMPTY_FEEDBACK
  }

  if (selectedValues.length === 1) {
    return SINGLE_FEEDBACK[selectedValues[0]] ?? EMPTY_FEEDBACK
  }

  const key = selectedValues.filter((v) => v !== 'flexible').sort().join(',')
  if (COMBO_FEEDBACK[key]) {
    return COMBO_FEEDBACK[key]
  }

  const labels = selectedValues
    .map((value) => INTENT_FLOW_OPTIONS.find((o) => o.value === value)?.label)
    .filter(Boolean)

  if (labels.length === 0) {
    return EMPTY_FEEDBACK
  }

  // WeChat review posture (🔴): 匹配 never appears in visible copy — the
  // preference is recorded into the sanctioned 活动画像 vocabulary instead.
  return `你想${labels.join('、')}，已记进活动画像`
}
