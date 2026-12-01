import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Express matches routes in registration order, so `GET /api/admin/users/stalled`
 * must be declared before `GET /api/admin/users/:id`. If the order flips, the
 * stalled list is never reached: "stalled" is parsed as a user id and the admin
 * gets a 404 (or, worse, a user whose id happens to be "stalled").
 *
 * A behavioural test would need a full app + DB, so this locks the source order
 * instead — the failure mode is pure declaration order, nothing else.
 */
const adminUsersRouteSource = readFileSync(
  fileURLToPath(new URL('../routes/domains/adminUsers.ts', import.meta.url)),
  'utf8'
)

function indexOfRoute(declaration: string): number {
  const index = adminUsersRouteSource.indexOf(declaration)
  expect(index, `route ${declaration} must exist in adminUsers.ts`).toBeGreaterThan(-1)
  return index
}

describe('admin user route order', () => {
  it('registers /api/admin/users/stalled before /api/admin/users/:id', () => {
    const stalled = indexOfRoute('"/api/admin/users/stalled"')
    const byId = indexOfRoute('"/api/admin/users/:id"')

    expect(stalled).toBeLessThan(byId)
  })
})
