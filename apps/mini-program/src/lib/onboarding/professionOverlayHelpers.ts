/**
 * Profession overlay pure helpers — expression mapping, ambient ids and the
 * deterministic acknowledgement picker.
 *
 * P3 (profession-persona spec): the old 120-entry keyword→“你适合什么” deck was
 * deleted. Profession text may only be acknowledged, never turned into a
 * personality or social-outcome claim, so the picker rotates neutral lines by a
 * stable hash of the user's text (same text → same ack, no randomness).
 */

import type { XiaoyueExpressionId } from '../mascot/xiaoyueExpressions'
import { PROFESSION_ACK_LINES } from './professionOverlayCopy'

export interface ChatMessage {
  id: string
  sender: 'xiaoyue' | 'user'
  text: string
  expressionId?: XiaoyueExpressionId
  isFallback?: boolean
}

export const DEBOUNCE_MS = 2000
export const MAX_SENDS_PER_SESSION = 5
export const API_TIMEOUT_MS = 14000

/**
 * R3 skip guard — post-reveal the header 跳过 becomes a two-tap confirm; the
 * first tap swaps the label to `SKIP_ARMED_COPY`（in professionOverlayCopy.ts）
 * and auto-reverts after this delay.
 */
export const SKIP_ARM_REVERT_MS = 3000

export function getReactionForProfession(text: string): string {
  if (PROFESSION_ACK_LINES.length === 0) return ''
  // Stable hash → same input always gets the same acknowledgement, so a retry
  // never looks like the app changed its mind about the user.
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 1_000_003
  }
  return PROFESSION_ACK_LINES[Math.abs(hash) % PROFESSION_ACK_LINES.length] ?? ''
}

export function mapFallbackExpression(_reaction?: string): XiaoyueExpressionId {
  // Acknowledgements are neutral by construction — there is no keyword→mood
  // inference left to do, so the fallback face is a stable listening face.
  return 'testListening'
}

export function mapSuccessExpression(reaction: string): XiaoyueExpressionId {
  if (reaction.includes('有趣') || reaction.includes('好奇') || reaction.includes('惊喜')) return 'testCurious'
  if (reaction.includes('温暖') || reaction.includes('安心') || reaction.includes('舒服')) return 'testListening'
  if (reaction.includes('棒') || reaction.includes('厉害') || reaction.includes('赞')) return 'matchSuccess'
  return 'coachGuide'
}

/** Anticipate expression based on profession keywords before API responds */
export function getAnticipationExpression(text: string): XiaoyueExpressionId {
  const lower = text.toLowerCase()
  // Creative / artistic professions → curious face
  if (['设计', '艺术', '摄影', '音乐', '写作', '导演', '编剧', '画家', '创意', '美术', '画画', '舞蹈', '表演', '模特', '主播', '网红', '博主', '自媒体'].some((k) => lower.includes(k)))
    return 'testCurious'
  if (['designer', 'artist', 'photographer', 'musician', 'writer', 'director', 'actor', 'creative', 'model', 'streamer', 'blogger'].some((k) => lower.includes(k)))
    return 'testCurious'
  // Technical / analytical professions → listening face
  if (['程序', '工程', '数据', '开发', '技术', '算法', '科研', '研究', '学术', '博士', '教授', '科学家', '分析', '架构', '运维', '测试', '码农', '人工智能'].some((k) => lower.includes(k)))
    return 'testListening'
  if (['engineer', 'programmer', 'developer', 'data scientist', 'scientist', 'researcher', 'analyst', 'architect', 'coder', 'dev', 'phd', 'professor', 'tech'].some((k) => lower.includes(k)))
    return 'testListening'
  // Social / people-facing professions → coach guide face
  if (['销售', '老师', '教师', '人力', 'hr', '培训', '教练', '咨询', '顾问', '主持', '公关', '市场', '运营', '客服', '社工', '志愿者', '导游'].some((k) => lower.includes(k)))
    return 'coachGuide'
  if (['sales', 'teacher', 'hr', 'trainer', 'coach', 'consultant', 'host', 'marketing', 'operation', 'customer service', 'social worker', 'volunteer', 'guide'].some((k) => lower.includes(k)))
    return 'coachGuide'
  // Business / leadership → success face
  if (['经理', '总监', '主管', '创业', '创始人', '老板', '合伙', '投资', '金融', '银行', '证券', '保险', '地产', '管理', 'leader', 'executive'].some((k) => lower.includes(k)))
    return 'matchSuccess'
  if (['manager', 'director', 'founder', 'entrepreneur', 'partner', 'investor', 'finance', 'banking', 'executive', 'ceo', 'cfo', 'cto'].some((k) => lower.includes(k)))
    return 'matchSuccess'
  return 'loadingSystem'
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}
