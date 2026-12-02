import Taro, { useDidShow } from '@tarojs/taro'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  confirmPoolGroupAttendance,
  getPoolGroupAnalysis,
  getPoolGroupDetails,
  markPoolGroupRevealed,
  type PoolGroupDetailsResponse,
} from '@shared/api'
import type { PairExplanation } from '@shared/types/groupAnalysis'
import { findReviewBlockedVocab } from '@shared/copy/terms'
import { ARCHETYPE_BY_ID, resolveArchetype } from '@shared/personality/archetypeNames'
import { apiRequest } from '../../lib/api/api'
import { useAuthGuard } from '../../hooks/useAuthGuard'
import { useMiniRevealMotion } from '../../hooks/useMiniRevealMotion'
import { useResetOnShow } from '../../hooks/useResetOnShow'
import { haptics } from '../../lib/utils/haptics'
import { logError, logInfo } from '../../lib/utils/logger'
import { STALE_TIME_GROUP_ANALYSIS_MS, TOAST_MEDIUM_MS, COLOR_DANGER } from '../../lib/utils/uiConstants'
import { openPoolGroupDetail, replaceWithGatheringRoom, switchToEventsTab } from '../../lib/navigation/matchingNavigation'
import { hasOpenedTable, markTableOpened, syncTableRevealedAt } from '../../lib/utils/tableRevealState'
import { squadUnboxingAnalytics, type SquadUnboxingEventType } from '../../lib/analytics/squadUnboxingAnalytics'
import { interactionLatency } from '../../lib/analytics/interactionLatency'
import {
  buildPairKeyMemberMap,
  buildSquadTease,
  buildTableDiagnosis,
  computeActionDockState,
  computeBestPartnerUserId,
  getSquadChemistryTokens,
  SQUAD_TEASE_BUBBLE_TEXT,
  type ActionDockState,
  type FlowState,
  type SquadTeaseVariant,
} from './squadUnboxingViewModels'
import { MAX_FAN_CARDS } from './computeFanLayout'
import {
  computeUnflippedCount,
  createSquadFlipSession,
  FLIP_IN_FLIGHT_GUARD_MS,
  type FlipSnapshot,
  type SquadFlipSession,
} from './squadFlipState'
import {
  HEARTBEAT_STAGGER_MS,
  computeFoldDelayById,
  computeUnfoldDelayById,
  getDeckCollapseHintKey,
  getDeckCollapseKey,
  type DeckPhase,
} from './squadDeckCollapseState'
import { createSquadAutoPocketSession, type SquadAutoPocketSession } from './squadAutoPocket'
import { useDeviceTier } from '../../hooks/useDeviceTier'
import { usePageVisibility } from '../../hooks/usePageVisibility'

// The reveal flag lives in lib/utils/tableRevealState so the Events card can ask
// the same question the ceremony answers. Never duplicate this key.
// ── "Pocket the deck" persistence (2026-07-15) ──────────────────────────────
// Mirrors the reveal-flag pattern: per-group keys, read === true, defensive
// try/catch with structured error logs. Only the stable phases are persisted
// (pocketed ⇄ fan); the folding/unfolding windows are transient.

function readDeckCollapsedFlag(groupId: string): boolean {
  try {
    return Taro.getStorageSync(getDeckCollapseKey(groupId)) === true
  } catch {
    return false
  }
}

function writeDeckCollapsedFlag(groupId: string, collapsed: boolean): void {
  try {
    Taro.setStorageSync(getDeckCollapseKey(groupId), collapsed)
  } catch (error) {
    logError('[SquadUnboxing] Failed to persist deck collapse flag', {
      groupId,
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

function readDeckCollapseHintFlag(groupId: string): boolean {
  try {
    return Taro.getStorageSync(getDeckCollapseHintKey(groupId)) === true
  } catch {
    return false
  }
}

function writeDeckCollapseHintFlag(groupId: string): void {
  try {
    Taro.setStorageSync(getDeckCollapseHintKey(groupId), true)
  } catch (error) {
    logError('[SquadUnboxing] Failed to persist deck collapse hint flag', {
      groupId,
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

export interface UseSquadUnboxingControllerArgs {
  groupId: string
  routerParams: Record<string, string | undefined>
  /**
   * Page-owned focused card index (-1 = none). Read by the auto-pocket
   * handoff (2026-08-19): a focused card at the all-cards-up beat blocks
   * arming, and any focus during the hold cancels it permanently.
   */
  focusedIndex: number
  /** Page swipe-back reset signal — a bump drops any pending auto-fold. */
  resetSignal: number
}

export function useSquadUnboxingController({ groupId, routerParams, focusedIndex, resetSignal }: UseSquadUnboxingControllerArgs) {
  const { user: currentUser, isLoading: authLoading } = useAuthGuard()
  const { shouldReduceMotion } = useMiniRevealMotion(routerParams)
  const { isDegradation } = useDeviceTier()
  const { isPageVisible } = usePageVisibility()
  const motionInstant = shouldReduceMotion || isDegradation

  // Pocket-deck kill switch (2026-07-15): when disabled remotely, the page
  // hides the "收起卡组" trigger and collapseDeck() below is a no-op, so the
  // deck stays in the fan phase. A user who already pocketed the deck stays
  // pocketed — the persisted-state restore (deckPhase init + groupId-change
  // effect) intentionally does NOT consult this flag (no forced re-fan).
  const pocketDeckEnabled = currentUser?.features?.squadUnboxingPocketDeckEnabled ?? true
  // Tease V2 预告片文案池 (2026-10-14 PRD): when disabled remotely the resting
  // voice falls back to the legacy static instruction line (variant 'legacy').
  // Default: true — rollback = DB flag off, no release needed.
  const teaseV2Enabled = currentUser?.features?.squadUnboxingTeaseV2Enabled ?? true

  /** 集结房间 (2026-08-09): post-confirm secondary entry. When the flag is on,
   *  the confirm-attendance success redirect hands off to the gathering room
   *  instead of event-detail/pool-group-detail (those stay reachable from the
   *  events tab). Flag off: redirect logic is byte-identical to before. */
  const gatheringRoomEnabled = currentUser?.features?.gatheringRoomEnabled ?? false

  const storyMode = process.env.TARO_APP_ENABLE_STORY_MODE === 'true'
  const storyName = routerParams['__story']

  const [flowState, setFlowState] = useState<FlowState>(() => (groupId ? (hasOpenedTable(groupId) ? 'revealed' : 'ready') : 'ready'))
  // Tap-to-reveal session interactivity (AC-01/AC-03): derived from the
  // reveal flag AT ARRIVAL only. First visit (flag absent) → interactive
  // face-down game; re-entry (flag present) → all-up, no chip, no shimmer.
  // Writing the flag at box-open must NOT flip this back mid-session.
  const [isInteractiveSession, setIsInteractiveSession] = useState(() => (groupId ? !hasOpenedTable(groupId) : false))
  // Pocket-the-deck phase (AC-01/AC-05): initialized from the persisted flag
  // ONLY when the reveal already happened — a first visit can never start
  // pocketed because the flag is only written from a revealed fan.
  const [deckPhase, setDeckPhase] = useState<DeckPhase>(() =>
    groupId && hasOpenedTable(groupId) && readDeckCollapsedFlag(groupId) ? 'pocketed' : 'fan',
  )
  const prevGroupIdRef = useRef<string>(groupId)
  // Ready-dwell anticipation metric (Batch A, 2026-07-24): timestamp of the
  // latest entry into the ready state; handleOpenBox reports the dwell so
  // PM can guard the ready→open conversion curve after the copy-card removal.
  // Review fix (CONCERN-2): re-armed on every page show while still in ready
  // — WeChat keeps the page alive in the nav stack, so without this a
  // backgrounded-for-hours ready page reports a multi-hour dwellMs outlier.
  const readyEnteredAtRef = useRef<number>(Date.now())
  // Batch B handoff (2026-07-24): after the lid pop the opened box keeps
  // rendering for ~240ms in a fixed overlay pinned to the ready-stage
  // geometry, rising + fading while the deck's 200ms anticipation beat plays
  // — the dealt fan visually continues the box's upward exit ("cards come
  // OUT of the box"). Skipped entirely on reduce-motion / degradation.
  const [boxExiting, setBoxExiting] = useState(false)
  const boxExitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (boxExitTimerRef.current) clearTimeout(boxExitTimerRef.current)
  }, [])
  // Deal-settled gate (post-review fix): the 团魂 bubble + 今晚这桌 chapter
  // hold their entrance until the deal finishes so the handoff never shows
  // an empty white slab and logistics never render before people. Cold
  // re-entry (reveal flag present) starts settled — nothing to wait for.
  const [dealSettled, setDealSettled] = useState(() => (groupId ? hasOpenedTable(groupId) : false))
  const flowStateRef = useRef<FlowState>(flowState)
  useEffect(() => {
    flowStateRef.current = flowState
  }, [flowState])
  useDidShow(() => {
    if (flowStateRef.current === 'ready') readyEnteredAtRef.current = Date.now()
  })
  useEffect(() => {
    if (!groupId) return
    if (prevGroupIdRef.current === groupId) return
    prevGroupIdRef.current = groupId
    const nextFlow = hasOpenedTable(groupId) ? 'revealed' : 'ready'
    setFlowState(nextFlow)
    setIsInteractiveSession(!hasOpenedTable(groupId))
    setDeckPhase(hasOpenedTable(groupId) && readDeckCollapsedFlag(groupId) ? 'pocketed' : 'fan')
    if (nextFlow === 'ready') readyEnteredAtRef.current = Date.now()
    if (boxExitTimerRef.current) clearTimeout(boxExitTimerRef.current)
    boxExitTimerRef.current = null
    setBoxExiting(false)
    setDealSettled(hasOpenedTable(groupId))
    reopenCountRef.current = 0
  }, [groupId])

  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false)

  // Tracked so the post-confirm redirect never fires after unmount.
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current)
  }, [])

  useResetOnShow(setIsSubmitting, setShowSuccessOverlay)

  // H5 screenshot story mode: force specific flow states when `__story` is
  // present. Only active in builds that opt in via `TARO_APP_ENABLE_STORY_MODE=true`.
  useEffect(() => {
    if (!storyMode) return
    // Every squad story state is a first-visit interactive session (the
    // face-down game); re-entry all-up is the non-story default when the
    // reveal flag is present.
    setIsInteractiveSession(true)
    if (storyName === 'ready') {
      setFlowState('ready')
      return
    }
    if (storyName === 'shaking') {
      setFlowState('shaking')
      return
    }
    if (
      storyName === 'focused' ||
      storyName === 'revealed' ||
      storyName === 'revealed-partial' ||
      storyName === 'revealed-allup' ||
      storyName === 'revealed-pocketed' ||
      storyName === 'revealed-soul'
    ) {
      setFlowState('revealed')
      // Audit CONCERN-3: screenshot coverage for the pocketed phase — jump
      // straight to the settled phase (no cascade) so H5 captures of the
      // pill/hint/spacer geometry are timer-independent.
      // `revealed-soul` is the fully-pocketed, fully-flipped column: the only
      // state that renders the long 团魂 paragraph above the full 今晚这桌
      // panel (2026-12-02 — the state the 桌卡 strip used to squeeze).
      if (storyName === 'revealed-pocketed' || storyName === 'revealed-soul') {
        setDeckPhase('pocketed')
      }
      return
    }
  }, [storyMode, storyName])

  const {
    data: poolGroup,
    isLoading,
    error: fetchError,
    refetch,
  } = useQuery<PoolGroupDetailsResponse>({
    queryKey: ['mini-program', 'pool-group', groupId],
    queryFn: () => getPoolGroupDetails(apiRequest, groupId),
    enabled: !!groupId && (!!currentUser || !authLoading),
    // While the venue is unassigned, poll gently so the "场地已确定" toast and
    // the 地点 row can flip without forcing the user to re-enter the page.
    // Stops as soon as a venue lands, and pauses when the page is hidden —
    // WeChat has no document.hidden, so React Query's default window-focus
    // pause is not enough (matching-status uses the same visibility hook).
    refetchInterval: (query) =>
      isPageVisible && query.state.data?.group?.venueAssignmentStatus === 'unassigned'
        ? 30_000
        : false,
  })

  const {
    data: groupAnalysis,
    isLoading: isLoadingAnalysis,
    error: analysisError,
    refetch: refetchAnalysis,
  } = useQuery({
    queryKey: ['mini-program', 'pool-group-analysis', groupId],
    queryFn: () => getPoolGroupAnalysis(apiRequest, groupId),
    enabled: !!groupId && flowState === 'revealed',
    staleTime: STALE_TIME_GROUP_ANALYSIS_MS,
    retry: 1,
  })

  const currentUserId = currentUser?.id
  const members = useMemo(() => poolGroup?.members ?? [], [poolGroup?.members])
  const group = poolGroup?.group
  const pool = poolGroup?.pool

  const confirmAttendanceMutation = useMutation({
    mutationFn: (_t0?: number) => confirmPoolGroupAttendance(apiRequest, groupId),
    onSuccess: (response, t0) => {
      logInfo('[SquadUnboxing] Attendance confirmed', {
        groupId,
        blindBoxEventId: response.blindBoxEventId,
      })

      squadUnboxingAnalytics.track('squad_unboxing_confirm_attendance_success', {
        groupId,
        screen: 'squad-unboxing',
        blindBoxEventId: response.blindBoxEventId,
      })

      haptics('success')
      // Interaction-latency baseline: seat locked, success overlay appears.
      interactionLatency.trackInteraction('seat_lock_confirm', t0 ?? Date.now())
      setShowSuccessOverlay(true)
      // Q1-3: the success overlay (title + subtitle) is the single confirm
      // channel — no duplicate toast mirroring it. Haptic + overlay are the
      // completion punctuation.

      // Allow the success overlay to register before redirecting. The
      // timer is tracked so a backgrounded/unmounted page never fires a stale
      // redirect.
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current)
      redirectTimerRef.current = setTimeout(() => {
        redirectTimerRef.current = null
        if (gatheringRoomEnabled) {
          replaceWithGatheringRoom(groupId)
          return
        }
        if (response.blindBoxEventId) {
          Taro.redirectTo({ url: `/pages/event-detail/index?id=${response.blindBoxEventId}` })
          return
        }
        openPoolGroupDetail(groupId)
      }, 900)
    },
    onError: (error) => {
      const rawMessage = error instanceof Error ? error.message : '确认出席没成功'
      const errorCode = (error as any)?.code ?? (error as any)?.response?.data?.code ?? 'UNKNOWN'
      const message = errorCode === 'ATTENDANCE_NOT_READY' || rawMessage.includes('not ready for attendance')
        ? '当前活动暂未开放确认出席，请稍后再试'
        : rawMessage
      logError('[SquadUnboxing] Attendance confirmation failed', {
        groupId,
        message,
        errorCode,
      })
      squadUnboxingAnalytics.track('squad_unboxing_confirm_attendance_error', {
        groupId,
        screen: 'squad-unboxing',
        errorCode,
      })
      setIsSubmitting(false)
      Taro.showToast({ title: message, icon: 'none', duration: TOAST_MEDIUM_MS })
    },
  })

  const chemistryTokens = useMemo(
    () => getSquadChemistryTokens(groupAnalysis?.overallChemistry),
    [groupAnalysis?.overallChemistry],
  )

  const sortedPairExplanations = useMemo<PairExplanation[]>(() => {
    if (!groupAnalysis?.pairExplanations) {
      return []
    }

    if (!currentUserId) {
      return groupAnalysis.pairExplanations
    }

    return [...groupAnalysis.pairExplanations].sort((left, right) => {
      const leftHasCurrentUser = left.pairKey.includes(currentUserId)
      const rightHasCurrentUser = right.pairKey.includes(currentUserId)

      if (leftHasCurrentUser && !rightHasCurrentUser) return -1
      if (!leftHasCurrentUser && rightHasCurrentUser) return 1
      return 0
    })
  }, [currentUserId, groupAnalysis?.pairExplanations])

  const pairKeyMemberMap = useMemo(() => buildPairKeyMemberMap(members), [members])

  const viewerPairs = useMemo<PairExplanation[]>(() => {
    if (Array.isArray(groupAnalysis?.myPairs) && groupAnalysis.myPairs.length > 0) {
      return groupAnalysis.myPairs
    }

    if (!currentUserId) {
      return []
    }

    return sortedPairExplanations.filter((pair) => {
      const pairMembers = pairKeyMemberMap.get(pair.pairKey)
      return Boolean(pairMembers && pairMembers.some((member) => member.userId === currentUserId))
    })
  }, [currentUserId, groupAnalysis?.myPairs, pairKeyMemberMap, sortedPairExplanations])

  const viewerPairByMemberId = useMemo(() => {
    const map = new Map<string, PairExplanation>()

    if (!currentUserId) {
      return map
    }

    viewerPairs.forEach((pair) => {
      const pairMembers = pairKeyMemberMap.get(pair.pairKey)
      const otherMember = pairMembers?.find((member) => member.userId !== currentUserId)
      if (otherMember) {
        map.set(otherMember.userId, pair)
      }
    })

    return map
  }, [currentUserId, pairKeyMemberMap, viewerPairs])

  // ── Tap-to-reveal flip session (AC-13: flip state is controller-owned) ────
  // The session is the single source of truth for which cards are face-up;
  // focus state stays page-owned. Re-created per groupId so a new table never
  // inherits the previous table's flips.
  const visibleIds = useMemo(
    () => members.slice(0, MAX_FAN_CARDS).map((member) => member.userId),
    [members],
  )

  const bestPartnerUserId = useMemo(
    () => computeBestPartnerUserId(members, currentUserId, viewerPairByMemberId),
    [members, currentUserId, viewerPairByMemberId],
  )

  const flipSessionRef = useRef<SquadFlipSession | null>(null)
  const flipSessionGroupRef = useRef<string | null>(null)
  // Tease-variant analytics dimension (2026-10-14 PRD E20): every session
  // event carries the currently displayed tease variant for A/B attribution.
  // Ref (not state) so the once-created session closure always reads current.
  const teaseVariantRef = useRef<SquadTeaseVariant>('legacy')
  // B6: the session has a declared groupId dependency (useMemo); the ref
  // guard inside the factory keeps creation safe if React discards the memo
  // cache or double-invokes it — a stale table's session can never survive.
  useMemo(() => {
    if (flipSessionRef.current === null || flipSessionGroupRef.current !== groupId) {
      flipSessionRef.current?.destroy()
      flipSessionRef.current = createSquadFlipSession({
        now: () => Date.now(),
        setTimer: (cb, ms) => setTimeout(cb, ms),
        clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
        track: (eventType, payload) =>
          squadUnboxingAnalytics.track(eventType as SquadUnboxingEventType, {
            groupId,
            screen: 'squad-unboxing',
            teaseVariant: teaseVariantRef.current,
            ...payload,
          }),
      })
      flipSessionGroupRef.current = groupId
    }
  }, [groupId])

  const [flipSnapshot, setFlipSnapshot] = useState<FlipSnapshot>(() => flipSessionRef.current!.getSnapshot())
  useEffect(() => {
    const session = flipSessionRef.current!
    setFlipSnapshot(session.getSnapshot())
    return session.subscribe(() => setFlipSnapshot(session.getSnapshot()))
  }, [groupId])
  useEffect(() => () => flipSessionRef.current?.destroy(), [])

  const flipOne = useCallback(
    (id: string, method: 'tap' | 'auto_me') =>
      flipSessionRef.current!.flipOne(id, method, {
        index: members.findIndex((member) => member.userId === id),
        isBestPartner: id === bestPartnerUserId,
      }),
    [members, bestPartnerUserId],
  )

  const flipAll = useCallback(
    () =>
      flipSessionRef.current!.flipAll((id) => ({
        index: members.findIndex((member) => member.userId === id),
        isBestPartner: id === bestPartnerUserId,
      })),
    [members, bestPartnerUserId],
  )

  const isFlipInFlight = useCallback(() => flipSessionRef.current!.isFlipInFlight(), [])

  const notifyDealSettled = useCallback(
    (instant: boolean) => {
      setDealSettled(true)
      flipSessionRef.current!.notifyDealSettled({
        visibleIds,
        currentUserId,
        bestPartnerUserId,
        interactive: isInteractiveSession,
        instant,
      })
    },
    [visibleIds, currentUserId, bestPartnerUserId, isInteractiveSession],
  )

  // Re-entry sessions are all-up: nothing left to flip, no hint chip.
  const unflippedCount = isInteractiveSession
    ? computeUnflippedCount(visibleIds, flipSnapshot.flippedIds)
    : 0

  // 桌型诊断 (deterministic role mix) — shared by the tease voice below and
  // the bubble footer chips (page consumes this memo; single derivation).
  const tableDiagnosis = useMemo(() => buildTableDiagnosis(members), [members])

  // Tease voice (2026-10-14 PRD C11–C13): the resting bubble while face-down
  // cards remain. Flag off → the legacy static instruction line. The variant
  // ref feeds the session analytics closure created above.
  const tease = useMemo(() => {
    if (!teaseV2Enabled) return { text: SQUAD_TEASE_BUBBLE_TEXT, variant: 'legacy' as SquadTeaseVariant }
    return buildSquadTease({
      unflippedCount,
      goldUnflipped: bestPartnerUserId !== null && !flipSnapshot.flippedIds.has(bestPartnerUserId),
      diagnosis: tableDiagnosis,
    })
  }, [teaseV2Enabled, unflippedCount, bestPartnerUserId, flipSnapshot.flippedIds, tableDiagnosis])

  useEffect(() => {
    teaseVariantRef.current = tease.variant
  }, [tease.variant])

  // ── Pocket-the-deck phase actions (2026-07-15) ────────────────────────────
  // Two-phase reveal: the full-screen fan is the emotional moment; pocketing
  // hands the viewport to the event content. The page owns focus dismissal
  // (REL-01: the focused lift is cleared BEFORE collapseDeck is called, in
  // the same render batch, so the fold never starts from a lifted pose).
  const foldDelayById = useMemo(
    () => computeFoldDelayById(visibleIds, bestPartnerUserId),
    [visibleIds, bestPartnerUserId],
  )
  const unfoldDelayById = useMemo(() => computeUnfoldDelayById(visibleIds), [visibleIds])

  const reopenCountRef = useRef(0)
  const heartbeatTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // One-time Xiaoyue hint near the pill (AC-10) — true only after the FIRST
  // collapse of this group (same storage flag as `firstCollapse`).
  const [showPocketHint, setShowPocketHint] = useState(false)

  const clearHeartbeatTimers = useCallback(() => {
    heartbeatTimersRef.current.forEach(clearTimeout)
    heartbeatTimersRef.current = []
  }, [])

  const clearHintTimer = useCallback(() => {
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
    hintTimerRef.current = null
  }, [])

  // Deferred collapse (audit NIT-1): a 收起卡组 tap that lands inside the
  // mid-flip guard window waits one guard period instead of being dropped.
  const collapseDeferTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearCollapseDeferTimer = useCallback(() => {
    if (collapseDeferTimerRef.current !== null) {
      clearTimeout(collapseDeferTimerRef.current)
      collapseDeferTimerRef.current = null
    }
  }, [])
  // Latest-callback ref so the defer timer re-enters collapseDeck through
  // the full guard set without the useCallback depending on itself.
  const collapseDeckRef = useRef<() => void>(() => {})

  useEffect(
    () => () => {
      clearHeartbeatTimers()
      clearHintTimer()
      clearCollapseDeferTimer()
    },
    [clearHeartbeatTimers, clearHintTimer, clearCollapseDeferTimer],
  )

  const dismissPocketHint = useCallback(() => {
    clearHintTimer()
    setShowPocketHint(false)
  }, [clearHintTimer])

  const collapseDeck = useCallback(() => {
    if (!pocketDeckEnabled) return
    if (deckPhase !== 'fan') return
    if (visibleIds.length === 0) return
    // Mid-flip fold geometry is undefined — the in-flight guard (≤380ms) also
    // protects the card taps, so reuse it here. Don't drop the tap silently
    // (audit NIT-1): defer one guard window, then re-enter through all the
    // same guards so the collapse lands as soon as the flip settles. If the
    // user keeps flipping, the defer re-arms; if the phase changed meanwhile,
    // the guards above no-op the stale fire.
    if (flipSessionRef.current!.isFlipInFlight()) {
      clearCollapseDeferTimer()
      collapseDeferTimerRef.current = setTimeout(() => {
        collapseDeferTimerRef.current = null
        collapseDeckRef.current()
      }, FLIP_IN_FLIGHT_GUARD_MS)
      return
    }

    haptics('medium')

    // First-collapse detection doubles as the one-time hint gate (AC-07/AC-10).
    const firstCollapse = !readDeckCollapseHintFlag(groupId)
    if (firstCollapse) {
      writeDeckCollapseHintFlag(groupId)
      setShowPocketHint(true)
    }

    writeDeckCollapsedFlag(groupId, true)
    squadUnboxingAnalytics.track('squad_unboxing_deck_collapse', {
      groupId,
      screen: 'squad-unboxing',
      firstCollapse,
      memberCount: visibleIds.length,
      faceDownCount: unflippedCount,
    })
    setDeckPhase('folding')

    // 最佳拍档 heartbeat (AC-02): two vibrateShort pulses with a ≥80ms
    // stagger, fired as that card's fold begins. Skipped on instant tiers —
    // the crossfade has no cascade for the pulses to punctuate.
    if (!motionInstant && bestPartnerUserId && visibleIds.includes(bestPartnerUserId)) {
      const foldDelay = foldDelayById.get(bestPartnerUserId) ?? 0
      clearHeartbeatTimers()
      heartbeatTimersRef.current.push(
        setTimeout(() => haptics('medium'), foldDelay),
        setTimeout(() => haptics('light'), foldDelay + HEARTBEAT_STAGGER_MS),
      )
    }
  }, [
    pocketDeckEnabled,
    deckPhase,
    visibleIds,
    groupId,
    unflippedCount,
    motionInstant,
    bestPartnerUserId,
    foldDelayById,
    clearHeartbeatTimers,
    clearCollapseDeferTimer,
  ])

  // Keep the defer-entry ref pointed at the latest collapseDeck (NIT-1).
  useEffect(() => {
    collapseDeckRef.current = collapseDeck
  }, [collapseDeck])

  const reopenDeck = useCallback(() => {
    if (deckPhase !== 'pocketed') return
    clearHeartbeatTimers()
    dismissPocketHint()
    reopenCountRef.current += 1
    writeDeckCollapsedFlag(groupId, false)
    squadUnboxingAnalytics.track('squad_unboxing_deck_reopen', {
      groupId,
      screen: 'squad-unboxing',
      reopenCount: reopenCountRef.current,
    })
    setDeckPhase('unfolding')
  }, [deckPhase, groupId, clearHeartbeatTimers, dismissPocketHint])

  // Phase-settle callbacks from the stage (phase-guarded so a late timer or
  // a swipe-back settle can never regress a stable phase).
  const notifyFoldSettled = useCallback(() => {
    setDeckPhase((phase) => (phase === 'folding' ? 'pocketed' : phase))
  }, [])

  const notifyUnfoldSettled = useCallback(() => {
    setDeckPhase((phase) => (phase === 'unfolding' ? 'fan' : phase))
  }, [])

  // ── Auto-pocket handoff (2026-08-19, UX Strategy A) ───────────────────────
  // Once EVERY card is face-up in an interactive session the fan has done its
  // job, but the locked fan-phase column clips the 桌型诊断 chips and the
  // transition line (~830-900rpx of content vs a ~563rpx budget). The deck
  // therefore folds itself into the top pill after the settle breath +
  // AUTO_POCKET_DELAY_MS, through the EXACT manual-collapse path
  // (collapseDeckRef → same cascade, heartbeat glow, spacer collapse, SR
  // announcement, RM crossfade tier, persisted flag). Arms ONLY on the live
  // all-cards-up transition; any card focus during the hold cancels the fold
  // permanently (掌控感 — the user took control).
  const deckPhaseRef = useRef<DeckPhase>(deckPhase)
  useEffect(() => {
    deckPhaseRef.current = deckPhase
  }, [deckPhase])
  const focusedIndexRef = useRef(focusedIndex)
  useEffect(() => {
    focusedIndexRef.current = focusedIndex
  }, [focusedIndex])

  // 2026-10-15: reactive mirror of the automatic handoff — the dock's fold chip
  // may only render when the auto-fold will NOT fire (otherwise it would flash
  // for ~1s on the reveal-all path). The session itself is a ref machine, so
  // this is re-read whenever a value that can change its outcome changes, which
  // also self-heals the case where a fire-time `canFire()` probe cancels it.
  const [autoFoldPending, setAutoFoldPending] = useState(false)
  const autoPocketRef = useRef<SquadAutoPocketSession | null>(null)
  const autoPocketGroupRef = useRef<string | null>(null)
  // Same creation discipline as the flip session (B6): the ref guard keeps
  // creation safe across memo-cache discards; a stale table's session can
  // never survive a groupId swap.
  useMemo(() => {
    if (autoPocketRef.current === null || autoPocketGroupRef.current !== groupId) {
      autoPocketRef.current?.destroy()
      autoPocketRef.current = createSquadAutoPocketSession({
        setTimer: (cb, ms) => setTimeout(cb, ms),
        clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
        canFire: () =>
          deckPhaseRef.current === 'fan' &&
          focusedIndexRef.current < 0 &&
          !flipSessionRef.current!.isFlipInFlight(),
        onFire: () => {
          squadUnboxingAnalytics.track('squad_unboxing_auto_pocket', {
            groupId,
            screen: 'squad-unboxing',
          })
          setAutoFoldPending(false)
          collapseDeckRef.current()
        },
      })
      autoPocketGroupRef.current = groupId
    }
  }, [groupId])
  useEffect(() => () => autoPocketRef.current?.destroy(), [])

  // Arm detector: the LIVE 1+ → 0 unflipped transition only — a revisit
  // (all-up arrival) or an already-pocketed deck never arms, and the
  // once-per-session state machine inside means it can never fire twice.
  const prevAutoPocketUnflippedRef = useRef(unflippedCount)
  useEffect(() => {
    const prev = prevAutoPocketUnflippedRef.current
    prevAutoPocketUnflippedRef.current = unflippedCount
    if (prev <= 0 || unflippedCount !== 0) return
    autoPocketRef.current?.arm({
      interactive: isInteractiveSession,
      deckPhase,
      focusedIndex,
      visibleCount: visibleIds.length,
      pocketDeckEnabled,
      motionInstant,
      storyMode,
      lastFlipCount: prev,
    })
  }, [
    unflippedCount,
    isInteractiveSession,
    deckPhase,
    focusedIndex,
    visibleIds.length,
    pocketDeckEnabled,
    motionInstant,
    storyMode,
  ])

  // Mirror the session's true state after the arm attempt (see autoFoldPending).
  useEffect(() => {
    setAutoFoldPending(autoPocketRef.current?.getState() === 'armed')
  }, [deckPhase, focusedIndex, unflippedCount])

  // Cancel-permanent: any card focus during the hold = user took control.
  useEffect(() => {
    if (focusedIndex >= 0) autoPocketRef.current?.cancelPermanently()
  }, [focusedIndex])

  // Swipe-back reset: a backgrounded page must never fire a stale fold.
  const prevAutoPocketResetRef = useRef(resetSignal)
  useEffect(() => {
    if (prevAutoPocketResetRef.current === resetSignal) return
    prevAutoPocketResetRef.current = resetSignal
    autoPocketRef.current?.cancelPermanently()
  }, [resetSignal])

  // Hint auto-dismiss: the bubble lingers 3.6s once the deck is pocketed.
  useEffect(() => {
    if (!showPocketHint || deckPhase !== 'pocketed') return undefined
    clearHintTimer()
    hintTimerRef.current = setTimeout(() => {
      hintTimerRef.current = null
      setShowPocketHint(false)
    }, 3600)
    return () => clearHintTimer()
  }, [showPocketHint, deckPhase, clearHintTimer])

  // Story-mode seeding: deterministic face-up sets for the screenshot states.
  // Seed (no analytics/timers) so captures are timer-independent.
  useEffect(() => {
    if (!storyMode || members.length === 0) return
    const meId = currentUserId
    if (storyName === 'revealed-partial') {
      const seeds = [meId, ...visibleIds.filter((id) => id !== meId).slice(0, 2)].filter(
        (id): id is string => Boolean(id),
      )
      flipSessionRef.current?.seedFlipped(seeds)
      return
    }
    if (storyName === 'revealed-pocketed') {
      // Partial seeds keep the pill's spoiler gating visible in captures:
      // face-up members render minis, the rest stay card-back chips.
      const seeds = [meId, ...visibleIds.filter((id) => id !== meId).slice(0, 2)].filter(
        (id): id is string => Boolean(id),
      )
      flipSessionRef.current?.seedFlipped(seeds)
      return
    }
    if (storyName === 'revealed-allup') {
      flipSessionRef.current?.seedFlipped(visibleIds)
      return
    }
    if (storyName === 'revealed-soul') {
      // Fully flipped + pocketed: the column that renders the 团魂 paragraph
      // and the complete 今晚这桌 panel (theme row + opener line included).
      flipSessionRef.current?.seedFlipped(visibleIds)
      return
    }
    if (storyName === 'focused') {
      const seeds = [meId, ...visibleIds.filter((id) => id !== meId).slice(0, 3)].filter(
        (id): id is string => Boolean(id),
      )
      flipSessionRef.current?.seedFlipped(seeds)
    }
  }, [storyMode, storyName, members.length, visibleIds, currentUserId])

  const groupThemeHighlights = useMemo(
    () =>
      Array.isArray(group?.highlights)
        ? group.highlights
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            // WeChat review posture: the reveal panel is a review surface, and
            // `eventPoolGroups.themeHighlights` rows written before the server
            // chokepoint existed can still carry blocked vocabulary (匹配/社交/
            // 灵魂/撮合/AI). Drop them at render so a stale row can never paint
            // 「匹配精准」 as a primary pill.
            .filter((item) => findReviewBlockedVocab(item) === null)
            .slice(0, 4)
        : [],
    [group?.highlights],
  )

  const actionDockState = useMemo<ActionDockState>(
    () => computeActionDockState(flowState),
    [flowState],
  )

  const archetypeMixCopy = useMemo(() => {
    const archetypes = members
      .map((member) => member.archetype)
      .filter((archetype): archetype is string => Boolean(archetype))
    const uniqueArchetypes = Array.from(new Set(archetypes))
    if (uniqueArchetypes.length === 0) return ''

    const names = uniqueArchetypes
      .slice(0, 3)
      // Values may be IDs or legacy nameCn — resolveArchetype handles both.
      .map((id) => resolveArchetype(id)?.nameCn ?? ARCHETYPE_BY_ID[id]?.nameCn ?? '小伙伴')
    const suffix = uniqueArchetypes.length > 3 ? '等多种能量' : '三种能量'
    const label = uniqueArchetypes.length >= 3 ? suffix : uniqueArchetypes.length === 2 ? '两种能量' : '一种能量'

    if (names.length === 1) return `这一桌凝聚了${names[0]}的${label}`
    const last = names.pop()
    return `这一桌集齐了${names.join('、')}和${last}${label}`
  }, [members])

  const rootClassName = ['squad-unboxing', shouldReduceMotion ? 'squad-unboxing--reduce-motion' : '']
    .filter(Boolean)
    .join(' ')

  const handleOpenBox = useCallback((source: 'box' | 'ribbon' = 'box') => {
    if (flowState !== 'ready') return
    haptics('medium')
    squadUnboxingAnalytics.track('squad_unboxing_ready_dwell', {
      groupId,
      screen: 'squad-unboxing',
      source,
      dwellMs: Math.max(0, Date.now() - readyEnteredAtRef.current),
    })
    if (source === 'box') {
      squadUnboxingAnalytics.track('squad_unboxing_box_tap', {
        groupId,
        screen: 'squad-unboxing',
      })
    }
    setIsAnalysisExpanded(false)
    setFlowState('shaking')
  }, [flowState, groupId])

  const handleConfirmAttendance = useCallback(() => {
    if (confirmAttendanceMutation.isPending || isSubmitting) {
      return
    }

    setIsSubmitting(true)
    haptics('medium')
    squadUnboxingAnalytics.track('squad_unboxing_confirm_attendance_tap', {
      groupId,
      screen: 'squad-unboxing',
    })
    const t0 = interactionLatency.startInteraction()
    confirmAttendanceMutation.mutate(t0)
  }, [confirmAttendanceMutation, groupId, isSubmitting])

  const handleSharePosterTap = useCallback(() => {
    squadUnboxingAnalytics.track('squad_unboxing_share_poster_tap', {
      groupId,
      screen: 'squad-unboxing',
    })
    haptics('light')
    Taro.showToast({
      title: '可以先截图保存这桌记忆，也可以从右上角转发给朋友',
      icon: 'none',
      duration: TOAST_MEDIUM_MS,
    })
  }, [groupId])

  const handleOpenGroupDetail = useCallback(() => {
    if (!groupId) {
      Taro.showToast({ title: '小队信息还在同步，请稍后再试', icon: 'none', duration: TOAST_MEDIUM_MS })
      return
    }

    haptics('light')
    openPoolGroupDetail(groupId)
  }, [groupId])

  const handleSkip = useCallback(async () => {
    haptics('light')
    const { confirm } = await Taro.showModal({
      title: '先离开这桌？',
      content: '确认后可以在「我的足迹」随时回看这桌的揭晓内容。',
      confirmText: '先离开',
      cancelText: '再看看',
      confirmColor: COLOR_DANGER,
    })

    if (confirm) {
      switchToEventsTab()
    }
  }, [])

  useEffect(() => {
    if (flowState !== 'shaking') {
      return undefined
    }

    // In story mode, keep the shaking state frozen for screenshots.
    if (storyMode && storyName === 'shaking') {
      return undefined
    }

    // Batch A (2026-07-24): anticipation hold — the lid waits an extra 150ms
    // (850→1000) so the open feels responsive-then-alive, not pre-recorded.
    // The `success` haptic fires at the lid apex (~550ms into the pop) instead
    // of the old end-of-shaking cardReveal+medium punch; per-card landing
    // haptics take over from the deal.
    const holdMs = shouldReduceMotion ? 220 : 1000
    const apexTimer = setTimeout(() => haptics('success'), shouldReduceMotion ? 150 : 550)
    const timer = setTimeout(() => {
      setFlowState('revealed')
      squadUnboxingAnalytics.track('squad_unboxing_box_open_milestone', {
        groupId,
        screen: 'squad-unboxing',
      })
      if (!motionInstant) {
        setBoxExiting(true)
        if (boxExitTimerRef.current) clearTimeout(boxExitTimerRef.current)
        boxExitTimerRef.current = setTimeout(() => {
          boxExitTimerRef.current = null
          setBoxExiting(false)
        }, 260)
      }
    }, holdMs)

    return () => {
      clearTimeout(apexTimer)
      clearTimeout(timer)
    }
  }, [flowState, groupId, shouldReduceMotion, motionInstant])


  useEffect(() => {
    if (flowState !== 'revealed') {
      return undefined
    }

    markTableOpened(groupId)
    // Server truth, fire-and-forget (2026-11-11). The local flag above is the
    // optimistic cache so the ceremony never waits on the network; this call is
    // what makes the *other* devices see a settled table. The endpoint is
    // idempotent (first write wins), so a re-run of this effect cannot move the
    // timestamp the receipt window reads.
    void markPoolGroupRevealed(apiRequest, groupId)
      .then((result) => {
        if (result.revealedAt) {
          syncTableRevealedAt(groupId, result.revealedAt)
        }
      })
      .catch((error) => {
        logError('[SquadUnboxing] Failed to record reveal on the server', {
          groupId,
          message: error instanceof Error ? error.message : String(error),
        })
      })
    // `squad_unboxing_tonights_table_view` moved to the page's panel toggle
    // (2026-07-16): the 今晚这桌 chapter is collapsed by default, so the
    // impression now fires on the user's first expand, not on reveal entry.
    return undefined
  }, [flowState, groupId])

  return {
    authLoading,
    isLoading,
    fetchError,
    poolGroup,
    group,
    pool,
    members,
    currentUserId,
    groupAnalysis,
    isLoadingAnalysis,
    analysisError,
    chemistryTokens,
    sortedPairExplanations,
    pairKeyMemberMap,
    viewerPairs,
    viewerPairByMemberId,
    groupThemeHighlights,
    flowState,
    boxExiting,
    dealSettled,
    isAnalysisExpanded,
    setIsAnalysisExpanded,
    actionDockState,
    rootClassName,
    shouldReduceMotion,
    confirmAttendanceMutation,
    isSubmitting,
    showSuccessOverlay,
    archetypeMixCopy,
    // Tap-to-reveal flip session (controller-owned per AC-13)
    flippedIds: flipSnapshot.flippedIds,
    flipDelayById: flipSnapshot.flipDelayById,
    unflippedCount,
    isInteractiveSession,
    bestPartnerUserId,
    flipOne,
    flipAll,
    isFlipInFlight,
    notifyDealSettled,
    // Tease voice + 桌型诊断 (2026-10-14 PRD): page renders tease.text while
    // face-down cards remain; tableDiagnosis feeds the bubble footer chips.
    tease,
    tableDiagnosis,
    // Pocket-the-deck phase (2026-07-15)
    deckPhase,
    pocketDeckEnabled,
    foldDelayById,
    unfoldDelayById,
    collapseDeck,
    reopenDeck,
    // 2026-10-15: true while the automatic handoff is holding — the page hides
    // the manual fold chip until the auto-fold is out of the picture.
    autoFoldPending,
    notifyFoldSettled,
    notifyUnfoldSettled,
    showPocketHint,
    dismissPocketHint,
    handleOpenBox,
    handleConfirmAttendance,
    handleOpenGroupDetail,
    handleSharePosterTap,
    handleSkip,
    refetch,
    refetchAnalysis,
  }
}
