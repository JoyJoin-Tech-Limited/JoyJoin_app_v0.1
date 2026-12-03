import { apiRequest } from '../api/api'
import { logWarn } from '../utils/logger'
import type { SurfaceId, SurfaceEventType } from '@shared/analytics/surfaceAnalyticsContract'

interface SurfaceEventPayload {
  eventType: SurfaceEventType
  metadata: {
    surface: SurfaceId
    state?: string
    action?: string
  }
  timestamp: number
}

function send(payload: SurfaceEventPayload): void {
  void Promise.resolve(
    apiRequest<{ success?: boolean }>({
      path: '/api/analytics/surface',
      method: 'POST',
      data: payload,
      handleUnauthorized: false,
    }),
  ).catch((error) => {
    const message = error instanceof Error ? error.message : 'unknown error'
    logWarn('[SurfaceAnalytics] Failed to send surface event', {
      surface: payload.metadata.surface,
      eventType: payload.eventType,
      message,
    })
  })
}

/** Fired once per page show (`useDidShow` + session ref at the call site). */
export function trackSurfaceView(surface: SurfaceId, state: string): void {
  send({
    eventType: 'surface_view',
    metadata: { surface, state },
    timestamp: Date.now(),
  })
}

/** Fired on the accepted tap, after the handler's guard — never on disabled controls. */
export function trackSurfaceAction(surface: SurfaceId, action: string, state?: string): void {
  send({
    eventType: 'surface_action',
    metadata: state ? { surface, action, state } : { surface, action },
    timestamp: Date.now(),
  })
}
