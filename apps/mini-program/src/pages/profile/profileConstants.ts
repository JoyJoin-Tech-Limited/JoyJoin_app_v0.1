import type { PoolRegistrationSummary } from '@shared/api'
import type { AuthUser } from '../../hooks/useAuth'
import { MILESTONE_BADGES } from '../../lib/milestoneBadges'
// Profile is a main-package tab, so its always-visible artwork must not depend
// on an Alang subpackage having already been downloaded on this device.
export const PROFILE_STORY_ARTWORK_PATH = '/assets/lovart/alang-result-candidate.webp'

// Badge art for the two rungs that own artwork. The 6/12 rungs are label-only
// since 2026-12-02 (the retired 5/10/20 art bakes its numbers into the pixels).
export const FIRST_EVENT_BADGE = MILESTONE_BADGES.firstEvent
export const STREAK_3_BADGE = MILESTONE_BADGES.streak3

export interface MilestoneConfig {
  key: string
  label: string
  threshold: number
  /** Badge artwork URL — null while the Batch-D2 Lovart assets (5/10/20场)
   *  are pending; locked cells then render the CSS lock medallion, unlocked
   *  cells a gold medallion. Wire the CDN path here when the art lands. */
  badge: string | null
  ariaLabel: string
}

/**
 * Server-owned rollout decision for the V1.7 Profile presentation.
 * An absent value preserves the existing production default (enabled), while
 * an explicit false always selects the deterministic compact fallback.
 */
export function isProfileV17Enabled(
  user?: Pick<AuthUser, 'features'> | null,
): boolean {
  return user?.features?.profileRedesignEnabled ?? true
}

export interface ProfileV17DataPolicy {
  gamificationEnabled: boolean
  equipmentEnabled: boolean
  personalStoryEnabled: boolean
}

export function getProfilePersonalityActionLabel(archetype?: string | null): string {
  return archetype ? '回看氛围报告' : '完成氛围测试'
}

/**
 * Keep the visual rollout and its optional data work on the same switch.
 * This prevents the compact fallback from silently fetching V1.7-only XP or
 * Alang archive data after the server turns the redesigned Profile off.
 */
export function getProfileV17DataPolicy(
  user: Pick<AuthUser, 'features'> | null | undefined,
): ProfileV17DataPolicy {
  const profileV17Enabled = isProfileV17Enabled(user)

  return {
    gamificationEnabled: profileV17Enabled,
    equipmentEnabled: profileV17Enabled
      && user?.features?.profilePixelAvatarEnabled === true,
    personalStoryEnabled: profileV17Enabled
      && user?.features?.personalStoryEnabled === true,
  }
}

export const MILESTONES: MilestoneConfig[] = [
  {
    key: 'firstEvent',
    label: '初次见面',
    threshold: 1,
    badge: FIRST_EVENT_BADGE,
    ariaLabel: '初次见面徽章',
  },
  {
    key: 'streak3',
    label: '三场连击',
    threshold: 3,
    badge: STREAK_3_BADGE,
    ariaLabel: '三场连击徽章',
  },
  // 2026-12-02 (growth-system sprint): the ladder is 1/3/6/12 场 and carries
  // labels only — no badge art. The retired 5/10/20 art files bake their numbers
  // into the image, so re-pointing them at new thresholds would mislabel them.
  // Badge art returns only when a milestone actually awards something.
  {
    key: 'familiar6',
    label: '熟面孔',
    threshold: 6,
    badge: null,
    ariaLabel: '熟面孔徽章',
  },
  {
    key: 'regular12',
    label: '老地方',
    threshold: 12,
    badge: null,
    ariaLabel: '老地方徽章',
  },
]

/** Archetype-specific family names — turns a generic badge into a tribe signal. */
export const ARCHETYPE_FAMILY_NAME: Record<string, string> = {
  corgi: '气氛组联盟',
  rooster: '小太阳家族',
  hamster_praise: '夸夸营地',
  fox: '探险家联盟',
  dolphin_calm: '灵感派',
  spider: '织网者营地',
  koala: '树洞家族',
  octopus: '脑洞星云',
  owl: '追问者联盟',
  elephant: '定海针家族',
  turtle: '慢热星球',
  cat: '静音模式',
}

/**
 * 2026-12-08 (profile-pass): `Lv.` is a marker, not a number — at 22rpx it
 * reads as part of the sentence and the level digit stops carrying the eye.
 * Splitting it out lets the page render the marker 0.78em with a -1rpx nudge
 * while `buildGrowthLine` keeps sole ownership of the sentence.
 */
export const LEVEL_MARKER = 'Lv.'

export interface LevelLabelPart {
  text: string
  marker: boolean
}

export function splitLevelLabel(label: string): LevelLabelPart[] {
  const index = label.indexOf(LEVEL_MARKER)
  if (index < 0) return label ? [{ text: label, marker: false }] : []

  // Each part becomes a flex item, and a blockified flex item drops the
  // trailing space that separated「悦历」from「Lv.」(rendered as 悦历Lv.2 on
  // device). The gap is CSS-owned instead, so both runtimes agree.
  const head = label.slice(0, index).trimEnd()
  const tail = label.slice(index + LEVEL_MARKER.length)
  const parts: LevelLabelPart[] = []
  if (head) parts.push({ text: head, marker: false })
  parts.push({ text: LEVEL_MARKER, marker: true })
  if (tail) parts.push({ text: tail, marker: false })
  return parts
}

/** The subset of the profile shell's `entitlement` payload the wallet reads. */
export interface TicketWalletEntitlement {
  mode?: 'subscription' | 'event_pack' | 'test' | null
  eventCredits?: number | null
  subscription?: {
    planType?: 'monthly' | 'quarterly' | null
    daysRemaining?: number | null
  } | null
}

/** The subset of a normalised shell coupon the wallet reads (see shellRepository). */
export interface TicketWalletCoupon {
  discountType?: string | null
  discountValue?: number | null
  validUntil?: string | number | Date | null
  status?: string | null
}

export interface TicketWalletModel {
  /** Credits the user can spend right now, or null when none are known. */
  balance: { value: string; unit: string; note: string | null } | null
  /** The soonest-expiring usable coupon, or null. */
  coupon: { value: string; note: string | null } | null
  /**
   * Plan/pack state with no spendable credits to lead with (e.g. a 月卡 whose
   * credits are used up). Carries the same sentence the balance note would.
   */
  statusLine: string | null
  /**
   * Fail-closed: with nothing to spend and nothing to say the card must not
   * render at all. An empty wallet is not a fact worth a band on this screen.
   */
  hasContent: boolean
}

const DAY_MS = 24 * 60 * 60 * 1000

function formatCouponExpiry(validUntil: TicketWalletCoupon['validUntil'], now: number): string | null {
  if (validUntil === null || validUntil === undefined) return null
  const timestamp = validUntil instanceof Date
    ? validUntil.getTime()
    : typeof validUntil === 'number'
      ? validUntil
      : Date.parse(validUntil)
  if (!Number.isFinite(timestamp) || timestamp <= now) return null

  const days = Math.ceil((timestamp - now) / DAY_MS)
  return days <= 0 ? '今天到期' : `${days} 天后过期`
}

function formatCouponValue(coupon: TicketWalletCoupon): string | null {
  const value = coupon.discountValue
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null

  // `fixed_amount` is stored in CENTS, not yuan — paymentService.ts:1028 caps it
  // directly against the order amount (also cents). Printing the raw field would
  // advertise ¥2000 for the seeded ¥20 WELCOME20 coupon (migration 0097).
  if (coupon.discountType === 'fixed_amount') {
    const yuan = value / 100
    const printed = Number.isInteger(yuan) ? String(yuan) : String(Number(yuan.toFixed(2)))
    return `¥${printed} 立减`
  }
  // `percentage` stores the discount itself; paymentService.ts:1030 charges
  // amount * (1 - value/100), so "立减 N%" is exactly what the math does.
  if (coupon.discountType === 'percentage') return `立减 ${value}%`
  return null
}

/**
 * 2026-12-08 (profile-pass): the wallet card. It replaces the standalone
 * 优惠券 row (one fact, one home) and spends only data the profile shell
 * already returns — `entitlement` used to ship and render nowhere.
 *
 * Pass `now` from the caller so the expiry line is pure and testable.
 */
export function buildTicketWallet(input: {
  entitlement?: TicketWalletEntitlement | null
  coupons?: TicketWalletCoupon[] | null
  availableCouponCount?: number | null
  now?: number
}): TicketWalletModel {
  const now = typeof input.now === 'number' ? input.now : Date.now()
  const entitlement = input.entitlement ?? null

  const credits = entitlement?.eventCredits
  const hasCredits = typeof credits === 'number' && Number.isFinite(credits) && credits > 0

  let note: string | null = null
  if (entitlement?.mode === 'subscription') {
    const plan = entitlement.subscription?.planType
    const days = entitlement.subscription?.daysRemaining
    const planLabel = plan === 'quarterly' ? '悦聚季卡' : plan === 'monthly' ? '悦聚月卡' : null
    if (planLabel && typeof days === 'number' && Number.isFinite(days) && days > 0) {
      note = `${planLabel}剩 ${Math.floor(days)} 天`
    }
  } else if (entitlement?.mode === 'event_pack') {
    note = '局包可用'
  } else if (entitlement?.mode === 'test') {
    note = '测试额度'
  }

  const balance: TicketWalletModel['balance'] = hasCredits
    ? { value: String(Math.floor(credits)), unit: '局可用', note }
    : null
  const statusLine = hasCredits ? null : note

  // An expired coupon is not a coupon: it is dropped before selection, otherwise
  // the card advertises money the user can no longer spend (the note would be
  // null, so nothing on screen would reveal it).
  const available = (input.coupons ?? [])
    .filter((coupon) => coupon.status === 'available')
    .map((coupon) => {
      const validUntil = coupon.validUntil
      const timestamp = validUntil instanceof Date
        ? validUntil.getTime()
        : typeof validUntil === 'number'
          ? validUntil
          : validUntil
            ? Date.parse(validUntil)
            : Number.POSITIVE_INFINITY
      return { coupon, timestamp: Number.isFinite(timestamp) ? timestamp : Number.POSITIVE_INFINITY }
    })
    .filter((entry) => entry.timestamp > now)
  const soonest = available.sort((a, b) => a.timestamp - b.timestamp)[0]

  let coupon: TicketWalletModel['coupon'] = null
  if (soonest) {
    const value = formatCouponValue(soonest.coupon)
    if (value) coupon = { value, note: formatCouponExpiry(soonest.coupon.validUntil, now) }
  }
  // The count fallback only fires when the payload is empty/uncontracted — it is
  // never used to resurrect a coupon the filter above just discarded.
  if (!coupon && (input.coupons ?? []).length === 0) {
    const count = input.availableCouponCount
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
      coupon = { value: `${Math.floor(count)} 张券`, note: null }
    }
  }

  return {
    balance,
    coupon,
    statusLine,
    hasContent: balance !== null || coupon !== null || statusLine !== null,
  }
}

/**
 * P0 (re-audit #3, 2026-10-23): the server's canonical chapter title is
 * `${YYYY.MM.DD} · ${activityType}` (formatPersonalStoryChapterTitle, locked
 * by server test) — the date is already IN the title. A2-3 appends
 * 「· M月D日写下」, so the display title must strip the server date prefix
 * first or the date renders twice. Titles without the prefix pass through
 * unchanged; null → null; a prefix-only title falls back to the original.
 */
export function stripChapterDatePrefix(title: string | null | undefined): string | null {
  if (!title) return null
  const stripped = title.replace(/^\d{4}\.\d{2}\.\d{2}\s*·\s*/, '').trim()
  return stripped.length > 0 ? stripped : title
}

/**
 * 2026-12-02 (growth-system sprint): the single growth line under the data
 * band — level on the left, distance to the next label on the right.
 *
 * No progress bar: the ladder is 1/3/6/12, so any proportional track would
 * imply a completion ratio that does not exist (2 场 is not 33%).
 *
 * Returns null when the event count is unknown. An unknown count must not
 * render as "0 场" (AC-17: no placeholder zeros).
 *
 * 2026-12-07 (profile-pass): `compact` renders the same two facts for the
 * hero's hairline stub, where both ends share ONE 22rpx row at 320px. It only
 * shortens the ink — the milestone ladder, the level fallback and the null
 * contract stay identical, so there is still one owner for the sentences.
 */
export function buildGrowthLine(input: {
  level?: number | null
  levelNameCn?: string | null
  joinedEventsCount?: number | null
  compact?: boolean
}): { left: string; right: string } | null {
  const count = input.joinedEventsCount
  if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) return null

  const compact = input.compact === true
  const level = typeof input.level === 'number' && input.level > 0 ? input.level : 1
  const levelName = (input.levelNameCn ?? '').trim()
  const levelLabel = !compact && levelName ? `悦历 Lv.${level} ${levelName}` : `悦历 Lv.${level}`
  // The stub leads with the count (its left end), so the two ends never repeat
  // the same number.
  const left = compact && count > 0 ? `${count} 局 · ${levelLabel}` : levelLabel

  if (count === 0) {
    return {
      left,
      right: compact
        ? `第一场 · ${MILESTONES[0].label}`
        : `第一场之后，你会是「${MILESTONES[0].label}」`,
    }
  }

  const next = MILESTONES.find((milestone) => milestone.threshold > count)
  if (!next) {
    const last = MILESTONES[MILESTONES.length - 1]
    return {
      left,
      right: compact ? `已是「${last.label}」` : `${count} 场了，「${last.label}」就是你家`,
    }
  }

  const remaining = next.threshold - count
  return {
    left,
    right: compact ? `再 ${remaining} 场 · ${next.label}` : `再 ${remaining} 场，就是「${next.label}」`,
  }
}
