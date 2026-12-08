/**
 * Pool-group terminal (桌友册) screenshot generators.
 *
 * The ended/cancelled branch is a new page state and cannot be reached from the
 * mock server's default matched fixture, so each capture rewrites only the
 * fixture's status/date while keeping the six-member roster and pair analysis
 * from `scripts/mock-h5-server.mjs`.
 *
 * Names:
 *   pool-group-ended-collapsed
 *   pool-group-ended-tall
 *   pool-group-ended-expanded
 *   pool-group-ended-self
 *   pool-group-cancelled
 */
const GROUP_ID = 'group-screenshot-006'
const API_BASE = process.env.MOCK_API_BASE_URL || 'http://localhost:5001'
const SUMMARY_SELECTOR = '.pool-group-detail__roster-page'
const CANCELLED_SELECTOR = '.pool-group-detail__terminal-card'

async function loadFixture() {
  try {
    const [detailsResponse, analysisResponse] = await Promise.all([
      fetch(`${API_BASE}/api/pool-groups/${GROUP_ID}`),
      fetch(`${API_BASE}/api/pool-groups/${GROUP_ID}/analysis`),
    ])
    if (!detailsResponse.ok || !analysisResponse.ok) {
      throw new Error(
        `mock fixture failed: details ${detailsResponse.status}, analysis ${analysisResponse.status}`,
      )
    }
    const [details, analysis] = await Promise.all([
      detailsResponse.json(),
      analysisResponse.json(),
    ])
    return { details, analysis }
  } catch (error) {
    throw new Error(`Unable to load pool-group screenshot fixture from ${API_BASE}: ${String(error)}`)
  }
}

async function openRoster(page, baseUrl, { details, analysis }, status) {
  const ended = status === 'completed'
  const group = {
    ...details.group,
    status,
    finalDateTime: ended ? '2026-12-05T10:00:00.000Z' : details.group.finalDateTime,
  }
  const pool = {
    ...details.pool,
    status,
  }
  const payload = { ...details, group, pool }

  await page.route('**/api/pool-groups/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname
    if (pathname.endsWith('/analysis')) {
      await route.fulfill({ json: analysis })
      return
    }
    await route.fulfill({ json: payload })
  })
  await page.route('**/api/analytics/**', (route) => route.fulfill({ status: 204 }))

  await page.goto(
    `${baseUrl}/#/pages/pool-group-detail/index?groupId=${GROUP_ID}&motion=reduce`,
    { waitUntil: 'domcontentloaded', timeout: 60000 },
  )
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector(ended ? SUMMARY_SELECTOR : CANCELLED_SELECTOR, {
    state: 'visible',
    timeout: 15000,
  })
  await page.waitForTimeout(800)
}

async function captureTall(page) {
  await page.setViewportSize({ width: 375, height: 1600 })
  await page.waitForTimeout(500)
  return page.screenshot({ fullPage: true })
}

export function registerPoolGroupGenerators({
  register,
  withBrowserPage,
  waitForContent,
  interceptAuthUserOverrides,
  H5_BASE_URL,
}) {
  const VIEWPORT_375 = {
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
  }

  const withPage = (fn) =>
    withBrowserPage(VIEWPORT_375, async (page) => {
      await interceptAuthUserOverrides(page, {})
      return await fn(page)
    })

  register('pool-group-ended-collapsed', () =>
    withPage(async (page) => {
      const fixture = await loadFixture()
      await openRoster(page, H5_BASE_URL, fixture, 'completed')
      await page.waitForTimeout(300)
      // Album rhythm guard: every collapsed card must share one height, including
      // the self card, which has no chemistry chip and no expand hint.
      const heights = await page
        .locator('.tablemate-roster-card')
        .evaluateAll((nodes) =>
          nodes.map((card) => Math.round(card.getBoundingClientRect().height)),
        )
      const max = Math.max(...heights)
      const min = Math.min(...heights)
      if (max - min > 2) {
        throw new Error(`roster card height mismatch: ${heights.join(', ')}`)
      }
      return page.screenshot({ fullPage: false })
    }),
  )

  register('pool-group-ended-tall', () =>
    withPage(async (page) => {
      const fixture = await loadFixture()
      await openRoster(page, H5_BASE_URL, fixture, 'completed')
      return captureTall(page)
    }),
  )

  register('pool-group-ended-expanded', () =>
    withPage(async (page) => {
      const fixture = await loadFixture()
      await openRoster(page, H5_BASE_URL, fixture, 'completed')
      await page.setViewportSize({ width: 375, height: 1600 })
      await page.waitForTimeout(300)
      const faces = page.locator('.tablemate-roster-card__face')
      await faces.nth(1).click()
      await waitForContent(page, '.tablemate-roster-card__panel--open')
      return page.screenshot({ fullPage: true })
    }),
  )

  register('pool-group-ended-expanded-320', () =>
    withPage(async (page) => {
      const fixture = await loadFixture()
      await openRoster(page, H5_BASE_URL, fixture, 'completed')
      await page.setViewportSize({ width: 320, height: 1400 })
      await page.waitForTimeout(300)
      await page.locator('.tablemate-roster-card__face').nth(1).click()
      await waitForContent(page, '.tablemate-roster-card__panel--open')
      return page.screenshot({ fullPage: true })
    }),
  )

  register('pool-group-ended-self', () =>
    withPage(async (page) => {
      const fixture = await loadFixture()
      await openRoster(page, H5_BASE_URL, fixture, 'completed')
      await page.setViewportSize({ width: 375, height: 1600 })
      await page.waitForTimeout(300)
      await page.locator('.tablemate-roster-card__face').first().click()
      await page.waitForTimeout(600)
      const openPanels = await page.locator('.tablemate-roster-card__panel--open').count()
      if (openPanels !== 0) {
        throw new Error(`self card should not expand; found ${openPanels} open panel(s)`)
      }
      return page.screenshot({ fullPage: true })
    }),
  )

  register('pool-group-cancelled', () =>
    withPage(async (page) => {
      const fixture = await loadFixture()
      await openRoster(page, H5_BASE_URL, fixture, 'cancelled')
      await page.waitForTimeout(300)
      return page.screenshot({ fullPage: false })
    }),
  )
}
