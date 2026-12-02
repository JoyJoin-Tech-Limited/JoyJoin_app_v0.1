/**
 * Error Copy Baselines — 🔴🟡 Constraint
 *
 * Standardised error messages factory functions.
 * - Toast errors (7-12 chars): System UI, no mascot
 * - Full-page errors: 悦仔 Voice, with mascot interpolation
 */

import { DEFAULT_MASCOT_DISPLAY_NAME } from '../mascotConfig.js';
import { getToneForSurface, validateCopyTone } from './toneMap.js';
import type { Surface } from './toneMap.js';

/** Copy returned by `getErrorMessage` when a code has no template — shared
 *  sentinel so consumers can detect "no mapping exists" without duplicating
 *  the literal (N-5 fragility fix). */
export const ERROR_CODE_GENERIC_FALLBACK = '出了点问题，稍后再试';

export type ErrorCode =
  | 'network'
  | 'timeout'
  | 'server'
  | 'submit-failed'
  | 'load-failed'
  | 'generate-failed'
  | 'payment-failed'
  | 'payment-declined'
  | 'session-expired'
  | 'not-found'
  | 'forbidden'
  | 'rate-limited'
  | 'save-failed'
  | 'cancel-failed'
  | 'create-failed'
  | 'switch-failed'
  | 'logout-failed'
  | 'copy-failed'
  | 'operation-failed'
  | 'sync-failed'
  | 'skip-failed'
  | 'auth-timeout'
  | 'offline-preflight'
  | 'offline-draft-safe'
  | 'login-failed'
  | 'restart-failed'
  | 'navigate-failed'
  | 'POOL_CANCELLED'
  | 'POOL_CLOSED'
  | 'REGISTRATION_DEADLINE_PASSED'
  | 'POOL_FULL'
  | 'ALREADY_REGISTERED'
  | 'REGISTRATION_FAILED'
  | 'REGISTRATION_DISABLED'
  | 'PAYMENTS_DISABLED'
  | 'POOL_NOT_FOUND'
  | 'NOT_GROUP_MEMBER'
  | 'ATTENDANCE_NOT_READY'
  | 'GATHERING_ROOM_DISABLED'
  | 'INVALID_COUPON'
  | 'COUPON_FULL_DISCOUNT'
  | 'NO_ACTIVE_ENTITLEMENT'
  | 'NO_AVAILABLE_EVENT_PACK_CREDITS'
  | 'PAYMENT_CREATION_FAILED'
  | 'WECHAT_BINDING_REQUIRED'
  | 'SUBSCRIPTION_ALREADY_ACTIVE'
  // T6-strict budget-tier funnel validation. Without these two templates a
  // rejected/missing budget collapsed to the generic
  // "出了点问题，稍后再试" toast — and a retry with the same invalid value can
  // never succeed, so the generic copy was actively wrong (2026-09-10 class).
  | 'INVALID_BUDGET_TIER'
  | 'BUDGET_TIER_REQUIRED'
  // Event-feedback activation gates (2026-10-16): POST /api/events/:eventId/feedback
  // rejects with these codes. FEEDBACK_ALREADY_SUBMITTED mirrors the
  // ALREADY_REGISTERED posture — a terminal joined state, not a failure.
  | 'FEEDBACK_NOT_OPEN'
  | 'FEEDBACK_NOT_ELIGIBLE'
  | 'FEEDBACK_ALREADY_SUBMITTED'
  // Window close (2026-11-11): the seven-day window shut; the run was recorded
  // but the conversation can no longer be re-scored.
  | 'FEEDBACK_WINDOW_CLOSED'
  // Attendance RSVP release (2026-11-11, D-I1B): the only two ways a release
  // request can be refused — the window shut, or the state is an operator fact.
  | 'ATTENDANCE_WINDOW_CLOSED'
  | 'ATTENDANCE_NOT_RELEASABLE'
  // WeChat contact-ID collection (2026-10-16, spec
  // docs/design/wechat-id-collection-spec-20261016.md): emitted by
  // POST /api/user/wechat-contact when the server-side revalidation rejects
  // the value. The detailed rule lives in the persistent field hint
  // (WECHAT_ID_FORMAT_HINT); the toast stays short.
  | 'INVALID_WECHAT_CONTACT_ID'
  // Reveal-gated mutual selection (G0, 2026-11-10). POST /feedback and
  // PUT /connection-selection share these codes.
  | 'TOO_MANY_SELECTIONS'
  | 'SELECTION_WINDOW_CLOSED'
  | 'SELECTION_UNAVAILABLE'
  | 'INVALID_SELECTION'
  // Tablemate authority (G0, 2026-11-10): the selection write path rejects any
  // peer who is not on the viewer's own table/event roster.
  | 'INVALID_TABLEMATE_SELECTION'
  // Custom interests (Wave C, 2026-12-02): user-authored 兴趣「其他」.
  // These are write-path rejections, not generic failures — each one tells the
  // reader what to change instead of "出了点问题".
  | 'INVALID_INTERESTS_PAYLOAD'
  | 'MINIMUM_INTERESTS_REQUIRED'
  | 'CUSTOM_INTEREST_LABEL_INVALID'
  | 'CUSTOM_INTEREST_CATEGORY_INVALID'
  | 'CUSTOM_INTEREST_LIMIT_EXCEEDED'
  | 'CUSTOM_INTEREST_TOPIC_INVALID'
  | 'CUSTOM_INTEREST_NOT_TAXONOMY'
  | 'CUSTOM_INTEREST_UNAVAILABLE'
  | 'CUSTOM_INTEREST_RATE_LIMITED'
  | 'CUSTOM_INTERESTS_SAVE_FAILED';

interface ErrorTemplate {
  /** Surface type — determines tone mode */
  surface: Extract<Surface, 'toast-error' | 'full-page-error'>;
  /** Default message (no interpolation needed) */
  default: string;
  /** Template with masking for mascot name insertion. {{mascotName}} is the placeholder */
  mascot?: string;
}

const ERROR_TEMPLATES: Record<ErrorCode, ErrorTemplate> = {
  network: {
    surface: 'toast-error',
    default: '网络不太稳，再试试吧',
  },
  timeout: {
    surface: 'toast-error',
    default: '请求超时，再点一次就好',
  },
  server: {
    surface: 'toast-error',
    default: '服务器有点忙，稍后再试',
  },
  'submit-failed': {
    surface: 'toast-error',
    default: '提交没成功，再试一次',
    mascot: '{{mascotName}}没提交成功，再试一次就好~',
  },
  'load-failed': {
    surface: 'full-page-error',
    default: '加载没成功',
    mascot: '{{mascotName}}遇到点小麻烦，再试试看~',
  },
  'generate-failed': {
    surface: 'full-page-error',
    default: '生成没成功',
    mascot: '{{mascotName}}没编出来，重新试试吧~',
  },
  'payment-failed': {
    surface: 'toast-error',
    default: '支付未成功，再试一次即可',
  },
  'payment-declined': {
    surface: 'full-page-error',
    default: '支付被拒绝了',
    mascot: '{{mascotName}}确认过了，这次支付没通过，换种方式再试试？',
  },
  'session-expired': {
    surface: 'toast-error',
    default: '登录已过期，请重新登录',
    mascot: '{{mascotName}}发现登录状态失效了，重新登录一次~',
  },
  'not-found': {
    surface: 'toast-error',
    default: '内容找不到了',
  },
  forbidden: {
    surface: 'toast-error',
    default: '没有权限查看',
  },
  'rate-limited': {
    surface: 'toast-error',
    default: '操作太频繁，稍等一会儿',
  },
  'save-failed': {
    surface: 'toast-error',
    default: '保存没成功，再试试',
  },
  'cancel-failed': {
    surface: 'toast-error',
    default: '取消失败，再试一次',
  },
  'create-failed': {
    surface: 'toast-error',
    default: '创建没成功，再试试',
  },
  'switch-failed': {
    surface: 'toast-error',
    default: '切换没成功，再试试',
    mascot: '{{mascotName}}没换成，再点一次试试~',
  },
  'logout-failed': {
    surface: 'toast-error',
    default: '退出登录没成功，再试试',
  },
  'copy-failed': {
    surface: 'toast-error',
    default: '复制没成功，手动试试',
  },
  'operation-failed': {
    surface: 'toast-error',
    default: '操作没成功，再试试',
    mascot: '{{mascotName}}没操作成功，再试一次~',
  },
  'sync-failed': {
    surface: 'full-page-error',
    default: '同步没成功',
    mascot: '{{mascotName}}帮你同步结果时遇到了点小状况，再试一次~',
  },
  // PR-8 onboarding failure surfaces — mascot variants feed the compact
  // inline error row (XiaoyueInlineError) via getErrorForSurface(code,
  // 'inline-error'); toast defaults stay for system-level surfaces.
  'skip-failed': {
    surface: 'toast-error',
    default: '跳过没成功，再试一次',
    mascot: '{{mascotName}}没跳过这一步，再试一次~',
  },
  'auth-timeout': {
    surface: 'toast-error',
    default: '网络请求超时，请稍后再试',
    mascot: '{{mascotName}}等了一会儿还没连上，再试一次？',
  },
  'offline-preflight': {
    surface: 'toast-error',
    default: '网络好像断开了，连上后再试试',
    mascot: '{{mascotName}}发现网络断开了，连上后再试试~',
  },
  'offline-draft-safe': {
    surface: 'toast-error',
    default: '网络好像断了，内容已暂存，连上再提交',
    mascot: '{{mascotName}}发现网络断了，内容已暂存，连上后重新提交就好~',
  },
  'login-failed': {
    surface: 'toast-error',
    default: '登录没成功，检查下网络再试试',
    mascot: '{{mascotName}}没登录成功，再试一次就好~',
  },
  'restart-failed': {
    surface: 'toast-error',
    default: '重新开始失败，再试一次',
    mascot: '{{mascotName}}没能重新开始，再试一次~',
  },
  'navigate-failed': {
    surface: 'toast-error',
    default: '页面跳转失败，请重试',
    mascot: '{{mascotName}}没打开下一页，再点一次~',
  },
  POOL_CANCELLED: {
    surface: 'toast-error',
    default: '本场活动已取消',
  },
  POOL_CLOSED: {
    surface: 'toast-error',
    default: '本场活动已结束报名',
  },
  REGISTRATION_DEADLINE_PASSED: {
    surface: 'toast-error',
    default: '报名时间已截止',
  },
  POOL_FULL: {
    surface: 'toast-error',
    default: '本场活动报名已满',
  },
  // Duplicate registration is a terminal joined state, not a failure — the
  // copy reassures instead of implying the submit failed.
  ALREADY_REGISTERED: {
    surface: 'toast-error',
    default: '你已经报过名啦',
  },
  REGISTRATION_FAILED: {
    surface: 'toast-error',
    default: '提交没成功，再试一次',
  },
  REGISTRATION_DISABLED: {
    surface: 'toast-error',
    default: '报名通道暂时关闭',
  },
  PAYMENTS_DISABLED: {
    surface: 'full-page-error',
    default: '支付功能维护中',
    mascot: '{{mascotName}}正在升级支付系统，稍后回来试试~',
  },
  // Registration/payment-path codes emitted by the server. Without a template
  // every one of these collapsed to ERROR_CODE_GENERIC_FALLBACK in the client
  // ("出了点问题，稍后再试") — the same swallowed-error class as the duplicate
  // registration dead-end (2026-09-10). Keep this list in lock-step with the
  // codes the register/register-with-payment routes emit.
  POOL_NOT_FOUND: {
    surface: 'toast-error',
    default: '活动不存在或已下架',
  },
  // `POST /api/pool-groups/:groupId/reveal` 404s a stranger rather than
  // answering "already opened", so an outsider is never told what a table they
  // aren't in has done. The route shipped in the 2026-11-11 sealed-table batch
  // without a template, so the toast fell through to the generic
  // "出了点问题，稍后再试" instead of naming the real condition.
  NOT_GROUP_MEMBER: {
    surface: 'toast-error',
    default: '你还不在这一桌里',
  },
  ATTENDANCE_NOT_READY: {
    surface: 'toast-error',
    default: '暂不能确认出席',
  },
  GATHERING_ROOM_DISABLED: {
    surface: 'toast-error',
    default: '集结房间暂未开放',
  },
  INVALID_COUPON: {
    surface: 'toast-error',
    default: '优惠券暂不可用',
  },
  // Coupon fully covers the order — WeChat Pay cannot charge ¥0, so the
  // order is rejected at validation. No retry with the same coupon can
  // succeed; the copy must say "switch coupon", not "try again".
  COUPON_FULL_DISCOUNT: {
    surface: 'toast-error',
    default: '这张券会全额抵扣本单，请换一张券',
  },
  NO_ACTIVE_ENTITLEMENT: {
    surface: 'toast-error',
    default: '需要先开通权益',
  },
  NO_AVAILABLE_EVENT_PACK_CREDITS: {
    surface: 'toast-error',
    default: '次卡次数已用完',
  },
  PAYMENT_CREATION_FAILED: {
    surface: 'toast-error',
    default: '支付创建失败，请重试',
  },
  WECHAT_BINDING_REQUIRED: {
    surface: 'toast-error',
    default: '请重新登录后再试',
  },
  SUBSCRIPTION_ALREADY_ACTIVE: {
    surface: 'toast-error',
    default: '你的悦聚卡还在有效期内',
  },
  // T6-strict registration-funnel budget codes. Copy stays zero-emoji,
  // particle-free (system-ui toast), and avoids WeChat-review vocabulary.
  // "区间不在可选范围内" is accurate: the value was not a registry tier.
  INVALID_BUDGET_TIER: {
    surface: 'toast-error',
    default: '预算区间不在可选范围内',
  },
  BUDGET_TIER_REQUIRED: {
    surface: 'toast-error',
    default: '请先选择预算区间',
  },
  // Event-feedback activation gates (2026-10-16). Zero-emoji, particle-free,
  // 排桌/合拍 vocabulary per WeChat review posture.
  FEEDBACK_NOT_OPEN: {
    surface: 'toast-error',
    default: '活动还没结束，结束后再来聊聊感受吧',
  },
  FEEDBACK_WINDOW_CLOSED: {
    surface: 'toast-error',
    default: '评价窗口已关闭，下次活动再来聊聊感受吧',
  },
  ATTENDANCE_WINDOW_CLOSED: {
    surface: 'toast-error',
    default: '活动已开始，无法再更改出席确认',
  },
  ATTENDANCE_NOT_RELEASABLE: {
    surface: 'toast-error',
    default: '已记录为晚到，无法撤销',
  },
  FEEDBACK_NOT_ELIGIBLE: {
    surface: 'toast-error',
    default: '这场活动未成行，无法评价',
  },
  FEEDBACK_ALREADY_SUBMITTED: {
    surface: 'toast-error',
    default: '你已经评价过这场活动啦',
  },
  // Zero-emoji, particle-free system toast. The full format rule is carried
  // by the persistent field hint; this only fires when the server-side
  // backstop rejects a value the client validator already had a chance to
  // catch.
  INVALID_WECHAT_CONTACT_ID: {
    surface: 'toast-error',
    default: '微信号格式不对，检查一下？',
  },
  // Reveal-gated mutual selection (G0, 2026-11-10). 6 人桌只有 5 位同桌，所以
  // 超限只可能是客户端 bug 或恶意 payload —— 文案保持中性，不指责用户。
  TOO_MANY_SELECTIONS: {
    surface: 'toast-error',
    default: '最多只能选 5 位同桌',
  },
  SELECTION_WINDOW_CLOSED: {
    surface: 'toast-error',
    default: '本轮互选已经结束',
  },
  SELECTION_UNAVAILABLE: {
    surface: 'toast-error',
    default: '这场活动暂时不能改选择',
  },
  INVALID_SELECTION: {
    surface: 'toast-error',
    default: '选择里有人不在本场活动',
  },
  INVALID_TABLEMATE_SELECTION: {
    surface: 'toast-error',
    default: '只能选择同桌的伙伴',
  },
  INVALID_INTERESTS_PAYLOAD: {
    surface: 'toast-error',
    default: '兴趣数据没带全，再试一次',
  },
  MINIMUM_INTERESTS_REQUIRED: {
    surface: 'toast-error',
    default: '至少选 3 个兴趣',
  },
  CUSTOM_INTEREST_LABEL_INVALID: {
    surface: 'toast-error',
    default: '自定义兴趣要 1–8 个字',
  },
  CUSTOM_INTEREST_CATEGORY_INVALID: {
    surface: 'toast-error',
    default: '这个兴趣的分类不对',
  },
  CUSTOM_INTEREST_LIMIT_EXCEEDED: {
    surface: 'toast-error',
    default: '每个分类最多加 3 个自定义兴趣',
  },
  CUSTOM_INTEREST_TOPIC_INVALID: {
    surface: 'toast-error',
    default: '这个自定义兴趣无法识别',
  },
  CUSTOM_INTEREST_NOT_TAXONOMY: {
    surface: 'toast-error',
    default: '这个兴趣不在可选范围内',
  },
  CUSTOM_INTEREST_UNAVAILABLE: {
    surface: 'toast-error',
    default: '自定义兴趣暂时不可用，稍后再试',
  },
  CUSTOM_INTEREST_RATE_LIMITED: {
    surface: 'toast-error',
    default: '自定义兴趣提交太频繁，稍后再试',
  },
  CUSTOM_INTERESTS_SAVE_FAILED: {
    surface: 'toast-error',
    default: '兴趣没保存成功，再试一次',
  },
};

/**
 * Get error message for a given error code.
 * Auto-selects tone based on surface (toast vs full-page).
 *
 * @param code - ErrorCode
 * @param context - Optional context
 * @param context.mascotName - Override mascot name (defaults to MASCOT_NAME)
 * @returns Error message string
 */
export function getErrorMessage(
  code: ErrorCode,
  context?: { mascotName?: string }
): string {
  const template = ERROR_TEMPLATES[code];
  if (!template) {
    return ERROR_CODE_GENERIC_FALLBACK;
  }

  const mascotName = context?.mascotName ?? DEFAULT_MASCOT_DISPLAY_NAME;

  if (template.surface === 'full-page-error' && template.mascot) {
    return template.mascot.replace(/\{\{mascotName\}\}/g, mascotName);
  }

  return template.default;
}

/**
 * Get error message for a specific surface, overriding the default surface.
 * Use this when a full-page error surface needs a toast-level message, or
 * when a compact inline error row needs the 悦仔-voice (mascot) variant.
 */
export function getErrorForSurface(
  code: ErrorCode,
  surface: 'toast-error' | 'full-page-error' | 'inline-error',
  context?: { mascotName?: string }
): string {
  const template = ERROR_TEMPLATES[code];

  if (!template) {
    return surface === 'full-page-error' || surface === 'inline-error'
      ? `${context?.mascotName ?? DEFAULT_MASCOT_DISPLAY_NAME}遇到点问题，稍后再试试~`
      : ERROR_CODE_GENERIC_FALLBACK;
  }

  // If the template doesn't have a mascot variant, return default regardless
  if (!template.mascot) {
    return template.default;
  }

  const mascotName = context?.mascotName ?? DEFAULT_MASCOT_DISPLAY_NAME;

  if (surface === 'full-page-error' || surface === 'inline-error') {
    return template.mascot.replace(/\{\{mascotName\}\}/g, mascotName);
  }

  return template.default;
}

/**
 * PR-8: full-stage failure copy for the personality-test results ErrorStage
 * and the completing-error stage. Centralised so the 悦仔 voice stays
 * governed (zero emoji, WeChat-review vocabulary) instead of drifting as
 * hardcoded strings inside page components.
 */
export const ONBOARDING_ERROR_STAGE_COPY = {
  resultsError: {
    offlineTitle: '网络好像断开了',
    offlineBody: '请检查网络连接后点击重试，结果已经保存在本地。',
    offlineHint: '恢复网络后，点「再试试」就能继续揭晓。',
    interruptedTitle: '揭晓过程被打断了',
    fallbackBody: '同步遇到小状况，再试一次就好~',
    retryHint: '点「再试试」会重新获取结果，不会重复答题。',
    retryBusyLabel: '正在同步…',
    retryLabel: '再试试',
    retryTooltip: '网络不稳时可能要多点一次',
    restartLabel: '重新测试一次',
  },
  completingError: {
    title: '同步遇到小状况',
    serverBusyBody: '服务器开小差了，稍后再试',
    fallbackBody: `${DEFAULT_MASCOT_DISPLAY_NAME}马上帮你重试~`,
    handoffFailedBody: '结果页没打开，点下面再试一次~',
    syncFailedBody: '结果没同步上，再试一次就好~',
    retryLabel: '重新打开结果',
  },
} as const;

/**
 * Emoji are banned from error copy (zero-emoji guardrail): reactions and
 * status icons come from JoyJoinIcon / mascot art, never raw emoji.
 */
const EMOJI_PATTERN = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

/**
 * Validate all error templates against tone constraints.
 * Returns a map of violations per error code.
 *
 * - `default` copy is validated against its own surface's tone mode.
 * - `mascot` variants are validated against the `inline-error`/full-page
 *   tone mode (yuezai-voice), even when the template's default surface is a
 *   toast — the mascot variant is only ever consumed on 悦仔-voice surfaces.
 * - Both variants must be emoji-free.
 */
export function validateAllErrorTones(): Record<string, string[]> {
  const violations: Record<string, string[]> = {};

  for (const [code, template] of Object.entries(ERROR_TEMPLATES)) {
    const mode = getToneForSurface(template.surface);
    const v = validateCopyTone(template.default, mode);
    if (EMOJI_PATTERN.test(template.default)) {
      v.push('Emoji not allowed in error copy');
    }
    if (v.length > 0) {
      violations[code] = v;
    }
    if (template.mascot) {
      const resolved = template.mascot.replace(/\{\{mascotName\}\}/g, DEFAULT_MASCOT_DISPLAY_NAME);
      const mascotMode = getToneForSurface('inline-error');
      const v2 = validateCopyTone(resolved, mascotMode);
      if (EMOJI_PATTERN.test(resolved)) {
        v2.push('Emoji not allowed in error copy');
      }
      if (v2.length > 0) {
        violations[`${code}(mascot)`] = v2;
      }
    }
  }

  return violations;
}
