/**
 * Wave 0.5 surface instrumentation contract (2026-12-02).
 *
 * Five user-facing surfaces had no comparable denominator before the
 * reduction work, so a smaller screen could not be distinguished from a
 * conversion loss. One enum table is shared by the mini-program client and the
 * server whitelist; no IDs, no free text, no PII cross this boundary.
 */

export const SURFACE_IDS = [
  'matching_status',
  'connections',
  'notifications',
  'rewards',
  'pool_group_detail',
] as const

export type SurfaceId = (typeof SURFACE_IDS)[number]

export const SURFACE_STATES: Record<SurfaceId, readonly string[]> = {
  matching_status: ['waiting', 'matched', 'revealed', 'cancelled'],
  connections: ['list', 'empty'],
  notifications: ['list', 'empty', 'read_only'],
  rewards: ['wallet', 'empty'],
  pool_group_detail: ['assigned', 'pending', 'completed', 'cancelled'],
}

export const SURFACE_ACTIONS: Record<SurfaceId, readonly string[]> = {
  matching_status: ['open_group', 'retry', 'cancel'],
  connections: ['open_connection', 'copy_wechat'],
  notifications: ['open_item', 'mark_all_read'],
  rewards: ['open_coupon', 'browse_events'],
  pool_group_detail: ['open_credential', 'copy_address'],
}

export const SURFACE_EVENT_TYPES = ['surface_view', 'surface_action'] as const

export type SurfaceEventType = (typeof SURFACE_EVENT_TYPES)[number]

export function isSurfaceId(value: unknown): value is SurfaceId {
  return typeof value === 'string' && (SURFACE_IDS as readonly string[]).includes(value)
}

export function isSurfaceState(surface: SurfaceId, value: unknown): value is string {
  return typeof value === 'string' && SURFACE_STATES[surface].includes(value)
}

export function isSurfaceAction(surface: SurfaceId, value: unknown): value is string {
  return typeof value === 'string' && SURFACE_ACTIONS[surface].includes(value)
}
