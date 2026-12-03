# Venue Assignment Service

> Canonical reference for automatic venue-to-group assignment after pool matching. Last updated: 2026-06-29

## Overview

After an admin triggers pool matching (`POST /api/admin/event-pools/:poolId/match`), the matching algorithm forms groups. The **Venue Assignment Service** then automatically assigns the optimal partner venue to each matched group based on budget, time slot availability, capacity, and district alignment.

**Entry point:** `apps/server/src/venueAssignmentService.ts`

## Architecture

```
Pool Matching completes
    ↓
saveMatchResults() calls assignVenuesToGroups()
    ↓
assignVenuesToGroups()  →  scoring + filtering  →  assignments + unassigned maps
    ↓
saveVenueAssignments()  →  atomic transaction  →  venue_time_slot_bookings + event_pool_groups
    ↓
WeCom alert (if unassigned) + in-app notifications (venue_assigned / venue_tbd)
```

## Assignment Criteria

A venue must satisfy **all** of the following to be eligible:

| Criterion | Field | Rule |
|-----------|-------|------|
| **Status** | `isActive`, `onboardingStatus`, `partnerStatus` | All three must be `true` / `'active'` |
| **Contract** | `contractEndDate` | Must be `NULL` or `>= CURRENT_DATE` |
| **District** | `city`, `area` | Must match the event pool's city and district |
| **Type** | `venueType` | `bar` / `homebar` for 酒局; `restaurant` / `cafe` for 饭局 |
| **Time slot** | `venue_time_slots` | Must have an active slot covering the event time with `bookingCount < maxConcurrentEvents` |
| **Budget** | `budgetCategories` vs group consensus | Must overlap with group budget (≥30% threshold) |
| **Capacity** | `seatingCapacity` | Hard constraint: `seatingCapacity >= groupSize` (score=0 if violated) |

## Scoring Algorithm

`scoreVenueForGroup()` returns 0–100:

1. **Capacity Hard Constraint** (gate): `seatingCapacity < groupSize` → score=0, immediate rejection
2. **Budget Match** (40 pts): overlap between group consensus budgets and venue `budgetCategories`
3. **Cuisine Match** (30 pts): overlap between group cuisine preferences and venue `cuisines`
4. **Capacity Bonus** (20 pts): awarded if `seatingCapacity >= groupSize`
5. **Location** (10 pts): default (district matching is future work)

## Time Slot Availability

`checkTimeSlotAvailability()` checks both:
- **Weekly recurring slots**: `dayOfWeek` matching the event date
- **Specific date slots**: `specificDate` matching the event date

Returns the first slot where `bookingCount < maxConcurrentEvents`.

## Concurrency & Race Condition Protection

Two mechanisms prevent overbooking:

1. **In-memory tracker** (`slotUsageTracker`): prevents multiple groups in the same pool from being assigned to the same slot beyond capacity
2. **Transaction-level row locking**: `saveVenueAssignments()` uses `FOR UPDATE` on both:
   - `venue_time_slots` rows (serializes per-slot access even when zero bookings exist)
   - `venue_time_slot_bookings` rows (ensures count consistency)

## Database Schema

### Tables

| Table | Purpose |
|-------|---------|
| `venues` | Partner venue catalog |
| `venue_time_slots` | Available time slots per venue (weekly + specific date) |
| `venue_time_slot_bookings` | Confirmed bookings per slot per date |
| `event_pool_groups` | Matched groups with `venueAssignmentStatus` / `venueAssignmentReason` |

### Indexes

```sql
-- venue_time_slots
idx_venue_time_slots_lookup   (venue_id, day_of_week, is_active, start_time, end_time)
idx_venue_time_slots_specific (venue_id, specific_date, is_active, start_time, end_time)

-- venue_time_slot_bookings
idx_vtsb_slot_date_status (time_slot_id, booking_date, status)
idx_vtsb_group_status     (event_group_id, status)
idx_vtsb_venue_date       (venue_id, booking_date, status)

-- event_pool_groups
idx_event_pool_groups_pool         (pool_id)
idx_event_pool_groups_venue_status (venue_assignment_status)
```

## API Integration

### User-facing

`GET /api/pool-groups/:groupId` returns:
```json
{
  "group": {
    "venueName": "Delete Bar大喇叭精酿",
    "venueAddress": "深圳市南山区...",
    "venueAssignmentStatus": "assigned",
    "venueAssignmentReason": null
  }
}
```

`venueName` is resolved as `COALESCE(brand_name, name)` so the public brand name is shown when populated, falling back to the internal venue name otherwise.

When `venueAssignmentStatus === 'unassigned'`, the mini-program shows a "地点待定" state.

### User-facing status derivation (2026-06-29)

`GET /api/users/me/events` and shell endpoints return `JoinedEventSummary` with a server-derived `displayStatus`:

| `matchStatus` | `poolStatus` | `venueAssignmentStatus` | `venueName` | `displayStatus` | Meaning shown to user |
|---------------|--------------|------------------------|-------------|-----------------|-----------------------|
| `pending` | `active`/`matching` | — | — | `pending` | 匹配中 |
| `matched` | `active`/`matching`/`matched` | `pending` / `unassigned` | any | `matched` | 已匹配，场地安排中 |
| `matched` | `matched` | `assigned` / `manual_override` | `NULL` | `matched` | 已匹配，场地安排中 |
| `matched` | `matched` | `assigned` / `manual_override` | non-empty | `venue_unlocked` | 场地已解锁 |
| any | `cancelled` | — | — | `cancelled` | 已取消 |
| any | `completed` | — | — | `attended` | 已完成 |
| `unmatched` | any | — | — | `cancelled` | 已取消 |

The `poolStatus` terminal overrides (`completed`/`cancelled`) ensure a matched registration does not keep showing as "matched" after the pool is cancelled or the event has finished.

Venue location (name + address) is disclosed in the mini-program only when `displayStatus` is `confirmed` or `venue_unlocked`. The raw `status` field is preserved for backwards compatibility.

### Admin-facing

`GET /api/admin/event-pools` and pool detail pages show:
- Assigned groups: green "已分配: {venueName}" badge
- Unassigned groups: "未分配场地" badge + reason chip (预算不匹配 / 容量不足 / 无可用时段 / 时段已满)

#### Manual venue assignment fallback (2026-06-28)

When auto-assignment cannot place a group, admins can manually assign a venue:

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/admin/venue-assignment/groups/:groupId/candidates` | Admin | List eligible venues + available slots for the group |
| `POST` | `/api/admin/venue-assignment/groups/:groupId/assign` | Operator+ | Atomically assign `venueId` + `timeSlotId` + `bookingDate` to the group |

The admin portal event-pools page exposes these via a **分配场地** button on unassigned group cards. The assignment is logged to `admin_audit_logs` with action `VENUE_ASSIGNED`.

## Unassigned Reason Codes

| Code | Label | Meaning |
|------|-------|---------|
| `budget_mismatch` | 预算不匹配 | Group budget ranges don't overlap with any venue's `budgetCategories` |
| `capacity_insufficient` | 容量不足 | All available venues have `seatingCapacity < groupSize` |
| `no_available_slots` | 无可用时段 | No venues have active time slots covering the event time |
| `slot_fully_booked_at_save` | 时段已满 | Slot was available at scoring time but reached capacity during transaction |
| `no_suitable_venue` | 无合适场地 | Catch-all when none of the above apply |

## Observability

- **Log prefix:** `[VenueAssignment]`
- **WeCom alert:** Fires when any pool has ≥1 unassigned group (reason breakdown included)
- **In-app notifications:** `venue_assigned` / `venue_tbd` sent to all group members

## 24h venue promise (2026-11-11)

The venue is a promise with a deadline, not an open-ended state:

1. `registrationDeadline` must be **at least 26h before** `dateTime`
   (`packages`-side rule lives in `apps/server/src/lib/poolScheduleRules.ts`,
   enforced on admin create and update). Without the buffer the T-24h run could
   not happen, so a pool with a later deadline is rejected with
   `REGISTRATION_DEADLINE_TOO_LATE`.
2. `lib/venueTbdRetryScheduler.ts` keeps retrying assignment every 30 minutes.
   Outside T-24h it only alerts ops (warning after repeated unresolved passes).
   **Inside T-24h it cancels instead of alerting:** `cancelPoolForUnresolvedVenue`
   closes the 互选 window, refunds every paid registration in full
   (`refundPoolCancellation`) and flips the pool to `cancelled`. A refund failure
   aborts the cancellation, so the next tick retries rather than stranding paid
   users on a dead event.
3. Result for the user: two outcomes only — 场地已定, or 已取消并退款. No
   "venue pending" limbo on the eve of the event, and no user-facing 地点待定 on
   post-matching surfaces (`场地安排中` → `活动开始前 24 小时确认场地`).

The operational root cause is supply, not scheduling: keeping 1–2 partner venues
per district with backup slots is what stops this path from firing.

## Feature Flag

`venueAssignmentEnabled` is a **DB-backed feature flag** (2026-06-17) registered in `FLAG_ENV_MAP` at `apps/server/src/lib/featureFlags.ts`. The DB row is the source of truth; env var `VENUE_ASSIGNMENT_ENABLED` is the fallback.

| Identifier | Admin toggle key | Default | Description |
|-----------|-----------------|---------|-------------|
| `venueAssignmentEnabled` | `venueAssignmentEnabled` | `true` | When `false`, venue assignment is skipped after matching. Server-side only — not exposed in auth response `features`. |

## Launch Gate Checklist

- [ ] DB indexes created and `EXPLAIN ANALYZE` confirms usage
- [ ] Timezone consistency verified (`parseEventDate` helper)
- [ ] Capacity hard constraint enforced
- [ ] Race condition test passes (concurrent assignment simulation)
- [ ] Contract expiry check active
- [ ] WeCom alert fires for unassigned groups
- [ ] Mini-program shows 场地安排中 before the deadline and never 地点待定 after matching
- [ ] 24h venue promise verified: unresolved at T-24h cancels + fully refunds
- [ ] Admin dashboard shows unassigned reason codes
- [ ] Unit tests pass (9 scenarios)

## Venue supply gate (D5, 2026-11-11)

A pool may only be listed when the catalog can actually seat the tables it promises. `apps/server/src/lib/venueSupplyGate.ts` counts eligible venues for the pool's city + district + event type (+ `seatingCapacity >= maxGroupSize`) that have a `venue_time_slots` row covering the start time, and compares that count with `targetGroups`. Short of it, `POST /api/admin/event-pools` and the edit path answer `400 VENUE_SUPPLY_INSUFFICIENT` with the shortfall spelled out (e.g. 「南山该时段只有 1 家可承接 2 桌饭局的场地（需要 2 家）」).

Deliberate boundaries: budget overlap is **not** a condition (`budgetAdjacencyEnabled` relaxes budgets at assignment time, so blocking on strict overlap would reject serviceable pools); missing city / event type / start time never blocks; slot-lookup errors count as unknown rather than rejecting; the whole gate sits behind the DB flag `venueSupplyGateEnabled` (default off) and fails open, because a supply guard that throws would block every pool creation. Existing pools are not re-checked — they stay on the 24h venue promise + auto-refund path.
