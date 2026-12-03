/**
 * Tests for POST /api/analytics/surface (Wave 0.5, 2026-12-02).
 *
 * The five reduced surfaces need a denominator that cannot be inflated by
 * free-text metadata. These tests lock the enum boundary: valid view/action
 * accepted, unknown surface/action/state rejected, and any extra client key
 * dropped before persistence.
 */

import express from 'express'
import { withServerForApp as withServer } from '../test-utils/withServer'
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockInsert = vi.fn()
const mockValues = vi.fn()
const mockTransaction = vi.fn()

vi.mock('../db', () => ({
  db: {
    transaction: mockTransaction,
  },
}))

vi.mock('@shared/schema', () => ({
  discoverAnalyticsEvents: 'discover_analytics_events',
  participationExperimentEvents: 'participation_experiment_events',
  paymentRitualEvents: 'payment_ritual_events',
}))

async function buildTestApp() {
  const { registerAnalyticsRoutes } = await import('../routes/domains/analytics')
  const app = express()
  app.use(express.json())
  app.use((req, _res, next) => {
    ;(req as any).requestId = 'test-request-id'
    next()
  })
  registerAnalyticsRoutes(app)
  return app
}

async function post(app: express.Express, body: unknown) {
  return withServer(app, async (base) => {
    const res = await fetch(`${base}/api/analytics/surface`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { status: res.status, body: (await res.json()) as any }
  })
}

describe('POST /api/analytics/surface', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockValues.mockReturnValue(undefined)
    mockInsert.mockReturnValue({ values: mockValues })
    mockTransaction.mockImplementation(async (cb: any) => {
      await cb({ insert: mockInsert })
    })
  })

  it('accepts a surface_view and drops keys outside the contract', async () => {
    const app = await buildTestApp()
    const { status, body } = await post(app, {
      eventType: 'surface_view',
      metadata: { surface: 'notifications', state: 'list', userId: 'should-drop' },
      timestamp: Date.now(),
    })

    expect(status).toBe(200)
    expect(body.success).toBe(true)
    expect(mockValues).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'surface_view',
        poolId: null,
        metadata: { surface: 'notifications', state: 'list' },
      }),
    )
  })

  it('accepts a surface_action for the matching_status surface', async () => {
    const app = await buildTestApp()
    const { body } = await post(app, {
      eventType: 'surface_action',
      metadata: { surface: 'matching_status', action: 'retry', state: 'waiting' },
      timestamp: Date.now(),
    })

    expect(body.success).toBe(true)
    expect(mockValues).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { surface: 'matching_status', action: 'retry', state: 'waiting' },
      }),
    )
  })

  it('rejects an unknown surface', async () => {
    const app = await buildTestApp()
    const { body } = await post(app, {
      eventType: 'surface_view',
      metadata: { surface: 'admin_console' },
      timestamp: Date.now(),
    })

    expect(body.success).toBe(false)
    expect(mockTransaction).not.toHaveBeenCalled()
  })

  it('rejects an action that is not valid for its surface', async () => {
    const app = await buildTestApp()
    const { body } = await post(app, {
      eventType: 'surface_action',
      metadata: { surface: 'rewards', action: 'copy_wechat' },
      timestamp: Date.now(),
    })

    expect(body.success).toBe(false)
    expect(mockTransaction).not.toHaveBeenCalled()
  })

  it('rejects a view that smuggles an action', async () => {
    const app = await buildTestApp()
    const { body } = await post(app, {
      eventType: 'surface_view',
      metadata: { surface: 'connections', action: 'open_connection' },
      timestamp: Date.now(),
    })

    expect(body.success).toBe(false)
    expect(mockTransaction).not.toHaveBeenCalled()
  })
})
