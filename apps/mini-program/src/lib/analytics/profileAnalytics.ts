// Import first: zod's JIT parser cannot run on device (see zodJitless.ts).
import '../utils/zodJitless'
import { z } from 'zod'
import { apiRequest } from '../api/api'
import { logWarn } from '../utils/logger'

const ProfileAnalyticsEventSchema = z.object({
  eventType: z.enum([
    'profile_stat_tap',
    'profile_archetype_cta_tap',
    'profile_menu_tap',
    'profile_logout_tap',
    'profile_logout_cancel',
    'profile_shell_retry',
    'profile_share_app_message',
    'profile_share_timeline',
    'profile_milestone_impression',
    'profile_pull_refresh',
    'profile_share_card_generated',
    'profile_share_card_error',
    'profile_view',
    // Profile edit + hero art-window telemetry (2026-12-08). Server allowlist
    // parity lives in routes/domains/analytics.ts and is enforced by
    // profileAnalyticsRoutes.test.ts — an event listed here but missing there is
    // silently dropped (HTTP 200 + success:false, nothing written), which is how
    // `profile_edit_save` went unrecorded since the edit page shipped.
    'profile_edit_tap',
    'profile_edit_save',
    'identity_stage_shown',
    'identity_stage_asset_error',
    'identity_stage_fallback_static',
    'profile_personality_action_tap',
    'profile_entitlement_pill_tap',
    // Profession-persona P4 (2026-12-01): persona line view / "这不是我".
    // Server whitelist parity lives in routes/domains/analytics.ts.
    'persona_line_view',
    'persona_line_veto',
  ]),
  metadata: z.record(z.string(), z.unknown()).optional(),
  timestamp: z.number(),
})

export type ProfileAnalyticsEventType = z.infer<typeof ProfileAnalyticsEventSchema>['eventType']

export interface ProfileAnalyticsEvent {
  eventType: ProfileAnalyticsEventType
  metadata?: Record<string, unknown>
  timestamp: number
}

class ProfileAnalytics {
  track(eventType: ProfileAnalyticsEventType, metadata?: Record<string, unknown>): void {
    const payload: ProfileAnalyticsEvent = {
      eventType,
      metadata,
      timestamp: Date.now(),
    }

    const parsed = ProfileAnalyticsEventSchema.safeParse(payload)
    if (!parsed.success) {
      logWarn('[ProfileAnalytics] Invalid event payload; dropping', {
        eventType,
        metadata,
        issues: parsed.error.issues,
      })
      return
    }

    void apiRequest<{ success?: boolean }>({
      path: '/api/analytics/profile',
      method: 'POST',
      data: parsed.data,
      handleUnauthorized: false,
    }).catch((error) => {
      const message = error instanceof Error ? error.message : 'unknown error'
      logWarn('[ProfileAnalytics] Failed to send profile event', {
        eventType,
        message,
      })
    })
  }
}

export const profileAnalytics = new ProfileAnalytics()
