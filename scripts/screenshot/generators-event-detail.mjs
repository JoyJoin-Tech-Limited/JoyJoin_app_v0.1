#!/usr/bin/env node
// Event-detail action bar preview generators (2026-10-16 feedback activation +
// action-bar redesign; docs/proposals/2026-10-16-event-detail-action-bar-design.md).
//
// Captures the action-bar states of pages/event-detail:
//   locked        — grey-but-TAPPABLE 去评价 + 「结束后可评价」hint
//   open          — primary 去评价 (solid brand purple)
//   live-overlap  — primary 进入破冰 (👥 chip + live dot) with 去评价 demoted to
//                   the --secondary outline variant (at most one solid CTA)
//   submitted     — quiet 看看下一场, no solid CTA
//   prematch      — 招募中: no action bar at all
//
// The page is server-gated (`GET /api/events/:id/feedback-state`) and resolves
// pool liveness client-side from dateTime (lib/utils/eventLiveWindow.ts), so
// each capture mocks the pool fixture's status/dateTime, the feedback state and
// the joined-events row carrying the group id. Motion is reduced
// (prefers-reduced-motion) so the live dot renders at its static full-opacity
// fallback instead of a random breathing frame.

const POOL_ID = 'pool-screenshot-detail'
const GROUP_ID = 'group-screenshot-detail'

export function registerEventDetailGenerators(ctx) {
  const {
    register,
    withBrowserPage,
    clearAndSeedStorage,
    waitForContent,
    interceptAuthUserOverrides,
    H5_BASE_URL,
  } = ctx

  const VIEWPORT = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }

  // Every other endpoint in this generator is mocked, so requiring a live API
  // just to read a base object was an accident of history: the capture failed
  // with "event-pools mock returned 404/403" whenever the dev server was not
  // running, which is most of the time. The fallback below is the same shape the
  // pool route serves, so the mocks derived from it are unchanged. Live data is
  // still preferred when it is genuinely there.
  const POOL_FALLBACK = {
    id: POOL_ID,
    title: '单人调试局',
    // `eventType` is localized by the API, not by the client: the shared
    // `EVENT_TICKET_TAIL_ASSETS` map is keyed on '饭局' | '酒局', and no
    // type→label mapper exists anywhere in the mini-program. Inventing a
    // machine slug here made the hero pill read `dinner` in the capture.
    eventType: '饭局',
    venueName: '悦聚调试小馆',
    city: '深圳',
    district: '南山区',
    description: '六个人，一桌饭，不用自己找话题。',
    registrationCount: 6,
    currentParticipants: 6,
    maxParticipants: 6,
    status: 'active',
  }

  async function loadPoolBase() {
    try {
      const res = await fetch(`${H5_BASE_URL}/api/event-pools/${POOL_ID}`)
      if (res.ok) {
        const json = await res.json()
        if (json && typeof json === 'object' && json.id) return json
      }
      console.warn(`[event-detail] pool base unavailable (${res.status}); using the local fixture`)
    } catch (err) {
      console.warn(`[event-detail] pool base unreachable (${err.message}); using the local fixture`)
    }
    return POOL_FALLBACK
  }

  /**
   * @param {object} options
   * @param {string} options.status     pool status (matched / completed / active)
   * @param {number} options.startOffsetMs  dateTime relative to now
   * @param {string} options.feedbackState  GET /feedback-state → state
   * @param {boolean} options.withGroup     serve /api/events/joined with a groupId
   * @param {object} [options.authOverrides] merged into the /api/auth/user mock
   *   (e.g. `{ features: { preRevealRefundEnabled: true } }`); registered AFTER
   *   the base override so Playwright's last-registered-wins routing keeps it.
   */
  async function openEventDetail(page, { status, startOffsetMs, feedbackState, withGroup, authOverrides }) {
    const poolBase = await loadPoolBase()
    const dateTime = new Date(Date.now() + startOffsetMs).toISOString()

    await interceptAuthUserOverrides(page, {})

    await page.route('**/api/event-pools/*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...poolBase, id: POOL_ID, status, dateTime }),
      }))

    await page.route('**/api/events/*/feedback-state', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ state: feedbackState }),
      }))

    await page.route('**/api/events/joined', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          withGroup
            ? [
                {
                  id: POOL_ID,
                  title: poolBase.title,
                  dateTime,
                  status,
                  eventType: poolBase.eventType,
                  city: poolBase.city,
                  district: poolBase.district,
                  venueName: poolBase.venueName,
                  groupId: GROUP_ID,
                  finalDateTime: dateTime,
                  // Post-event facts (2026-12-07). The ended detail page reads
                  // these straight off the joined-events row — venue name + long
                  // address, the seat-ordered archetypes behind 这桌人, the
                  // chemistry score, and the theme line — so a fixture without
                  // them would render a page that looks ended-but-empty and
                  // would pass for the wrong reason.
                  venueAddress: '悦聚测试路 1 号 2 层',
                  groupSize: 6,
                  matchScore: 85,
                  theme: '高能充电站',
                  themeSubtitle: '行动派和脑洞星人的碰撞',
                  // Canonical V4 archetype ids, not translated slugs. The first
                  // pass invented English descriptors ('social-butterfly'), which
                  // `resolveArchetype` could not resolve, so every seat fell
                  // through to the unknown-seat placeholder and the capture showed
                  // six broken images instead of six heads — a fixture bug that
                  // looked exactly like a production asset regression.
                  memberArchetypes: ['corgi', 'fox', 'owl', 'koala', 'spider', 'cat'],
                },
              ]
            : [],
        ),
      }))

    await page.route('**/api/analytics/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      }))

    if (authOverrides) {
      await interceptAuthUserOverrides(page, authOverrides)
    }

    await page.goto(`${H5_BASE_URL}/#/pages/event-detail/index?id=${POOL_ID}&motion=reduce`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    })
    await clearAndSeedStorage(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 })
    await waitForContent(page, '.event-detail__scroll-inner')
  }

  const HOUR_MS = 60 * 60 * 1000

  register('event-detail-action-locked', () =>
    withBrowserPage(VIEWPORT, async (page) => {
      await openEventDetail(page, {
        status: 'matched',
        startOffsetMs: 48 * HOUR_MS,
        feedbackState: 'locked',
        withGroup: false,
      })
      await page.waitForFunction(() => {
        const locked = document.querySelector('.event-detail__cta--locked')
        const hint = document.querySelector('.event-detail__action-hint')
        return Boolean(locked && hint) && (locked.textContent || '').includes('去评价')
      }, undefined, { timeout: 10000 })
      await page.waitForTimeout(500)
      return page.screenshot({ fullPage: false })
    }))

  register('event-detail-action-open', () =>
    withBrowserPage(VIEWPORT, async (page) => {
      await openEventDetail(page, {
        status: 'completed',
        startOffsetMs: -5 * HOUR_MS,
        feedbackState: 'open',
        withGroup: false,
      })
      await page.waitForFunction(() => {
        const primary = document.querySelector('.event-detail__cta')
        return Boolean(primary) && (primary.textContent || '').includes('去评价')
      }, undefined, { timeout: 10000 })
      await page.waitForTimeout(500)
      return page.screenshot({ fullPage: false })
    }))

  register('event-detail-action-live-overlap', () =>
    withBrowserPage(VIEWPORT, async (page) => {
      await openEventDetail(page, {
        status: 'matched',
        startOffsetMs: 15 * 60 * 1000,
        feedbackState: 'open',
        withGroup: true,
      })
      await page.waitForFunction(() => {
        const live = document.querySelector('.event-detail__cta--live')
        const secondary = document.querySelector('.event-detail__cta--secondary')
        return (
          Boolean(live && secondary) &&
          (live.textContent || '').includes('进入破冰') &&
          (secondary.textContent || '').includes('去评价')
        )
      }, undefined, { timeout: 10000 })
      await page.waitForTimeout(500)
      return page.screenshot({ fullPage: false })
    }))

  register('event-detail-action-submitted', () =>
    withBrowserPage(VIEWPORT, async (page) => {
      await openEventDetail(page, {
        status: 'completed',
        startOffsetMs: -5 * HOUR_MS,
        feedbackState: 'submitted',
        withGroup: false,
      })
      await page.waitForFunction(() => {
        // 2026-12-07: 已评价 stopped rendering as a native-disabled pill. The
        // reviewed state now closes on the only thing a finished reader can still
        // do — 看看下一场 — as a single secondary. The old wait for
        // `.event-detail__cta--done` timed out silently into an empty capture.
        const next = document.querySelector('.event-detail__cta--secondary')
        if (!next || !(next.textContent || '').includes('看看下一场')) return false
        // At most one solid primary may render; a terminal page owes zero.
        return document.querySelectorAll('.event-detail__cta:not(.event-detail__cta--secondary)').length === 0
      }, undefined, { timeout: 10000 })
      await page.waitForTimeout(500)
      return page.screenshot({ fullPage: false })
    }))

  register('event-detail-action-prematch', () =>
    withBrowserPage(VIEWPORT, async (page) => {
      await openEventDetail(page, {
        status: 'active',
        startOffsetMs: 72 * HOUR_MS,
        feedbackState: 'locked',
        withGroup: false,
      })
      await page.waitForTimeout(1200)
      const hasBar = await page.evaluate(
        () => Boolean(document.querySelector('.event-detail__action-bar')),
      )
      if (hasBar) throw new Error('pre-match state must not render the action bar')
      return page.screenshot({ fullPage: false })
    }))

  // ─── 已结束 captures (2026-12-07, review finding: the hole that hid the bug) ─
  // Every capture above is `fullPage: false`, so the ~1,000rpx of pre-purchase
  // teaching content never entered frame and the page read as "fine" right up
  // until a tester scrolled. These capture the WHOLE terminal page and assert
  // the absence of the block that should not be there — a screenshot alone
  // cannot fail a build, so the assertions are the real gate.
  async function openEndedDetail(page, feedbackState) {
    await openEventDetail(page, {
      status: 'completed',
      startOffsetMs: -5 * HOUR_MS,
      feedbackState,
      withGroup: true,
    })
    // The left-aligned hero is the 割裂感 fix: date kicker, title, then the
    // venue/address footer on the same rail. If only the table layer rendered,
    // the page would be a post-event block grafted onto a pre-purchase hero.
    await page.waitForSelector('.event-detail__hero-kicker', { state: 'visible', timeout: 10000 })
    await page.waitForSelector('.event-detail__hero-place', { state: 'visible', timeout: 10000 })
    await page.waitForSelector('.event-detail__table-faces', { state: 'visible', timeout: 10000 })
    const teaching = await page.evaluate(() => ({
      flow: document.querySelectorAll('.event-flow-strip').length,
      faq: document.querySelectorAll('.event-faq-accordion').length,
      guide: document.querySelectorAll('.event-activity-guide').length,
      facts: document.querySelectorAll('.event-detail__info-row').length,
    }))
    if (teaching.flow || teaching.faq || teaching.guide) {
      throw new Error(
        `terminal page mounted pre-purchase teaching (flow=${teaching.flow} faq=${teaching.faq} guide=${teaching.guide})`,
      )
    }
    if (teaching.facts !== 0) {
      throw new Error(`terminal facts card must be absorbed into the hero (rows=${teaching.facts})`)
    }
    const faceCount = await page.evaluate(
      () => document.querySelectorAll('.event-detail__table-face, .event-detail__table-face-unknown').length,
    )
    if (faceCount !== 6) throw new Error(`expected 6 seats in 这桌人, got ${faceCount}`)
  }

  for (const feedbackState of ['open', 'submitted', 'closed']) {
    register(`event-detail-ended-${feedbackState}`, () =>
      withBrowserPage(VIEWPORT_375, async (page) => {
        await openEndedDetail(page, feedbackState)
        await page.waitForTimeout(500)
        return page.screenshot({ fullPage: true })
      }))
  }

  register('event-detail-ended-cancelled', () =>
    withBrowserPage(VIEWPORT_375, async (page) => {
      // A cancelled night has no table to show. It must still read as the same
      // page (hero facts + one 看看下一场) rather than falling back to a template.
      await openEventDetail(page, {
        status: 'cancelled',
        startOffsetMs: -5 * HOUR_MS,
        feedbackState: 'ineligible',
        withGroup: false,
      })
      await page.waitForFunction(
        () => Boolean(document.querySelector('.event-detail__cta--secondary')),
        undefined,
        { timeout: 10000 },
      )
      await page.waitForTimeout(500)
      return page.screenshot({ fullPage: true })
    }))

  // H1 must be the brand face. The page once rendered a synthetic PingFang 900
  // here — the only major Chinese headline in the app outside Alimama — and no
  // amount of happy-path screenshots could catch a font-family.
  register('event-detail-ended-hero-typeface', () =>
    withBrowserPage(VIEWPORT_320, async (page) => {
      await openEndedDetail(page, 'open')
      const family = await page.evaluate(() => {
        const title = document.querySelector('.event-detail__title')
        return title ? getComputedStyle(title).fontFamily : ''
      })
      if (!/alimama/i.test(family)) {
        throw new Error(`hero title must render in the brand display face, got "${family}"`)
      }
      return page.screenshot({ fullPage: false })
    }))


  // Six states across the two short-phone reference viewports:
  //   flow   — EventFlowStrip in view + FAQ collapsed + action bar visible in
  //            the same viewport (CTA first-screen composition check)
  //   faq    — FAQ card in view, all answers closed
  //   faqopen— exactly one FAQ answer expanded (tap the first Q row)
  // 375×667 = iPhone SE 2/3 class; 320×568 = iPhone SE 1 class / 320px floor.
  // The 320px captures additionally MEASURE the 集结房间等开席 node label for
  // orphan glyphs (last wrapped line narrower than one CJK glyph) and hard-fail
  // the generator if one appears — a silent screenshot would hide the defect.

  const VIEWPORT_375 = { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 }
  const VIEWPORT_320 = { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2 }

  async function openTrustLayerDetail(page) {
    // preRevealRefundEnabled=true serves the full 8-item FAQ (incl. the
    // promise-locked cancel_refund entry); matched + 48h keeps the action bar
    // mounted (去评价) for the CTA-visibility composition check.
    await openEventDetail(page, {
      status: 'matched',
      startOffsetMs: 48 * HOUR_MS,
      feedbackState: 'locked',
      withGroup: false,
      authOverrides: { features: { preRevealRefundEnabled: true } },
    })
    await page.waitForSelector('.event-flow-strip', { state: 'visible', timeout: 10000 })
    await page.waitForSelector('.event-faq-accordion', { state: 'visible', timeout: 10000 })
    // 8 items = 7 unconditional + cancel_refund with the flag forced on.
    await page.waitForFunction(
      () => document.querySelectorAll('.event-faq-accordion__item').length === 8,
      undefined,
      { timeout: 10000 },
    )
    // No answer mounted = the accordion starts fully collapsed.
    await page.waitForFunction(
      () => document.querySelectorAll('.event-faq-accordion__answer').length === 0,
      undefined,
      { timeout: 5000 },
    )
  }

  /** Per-line rect widths of each strip label via Range.getClientRects. */
  async function measureStripLabels(page) {
    return page.evaluate(() => {
      const labels = Array.from(
        document.querySelectorAll('.event-flow-strip__node-label'),
      )
      return labels.map((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const rects = Array.from(range.getClientRects()).map((r) =>
          Math.round(r.width * 10) / 10,
        )
        const fontSize = parseFloat(getComputedStyle(el).fontSize)
        const box = el.getBoundingClientRect()
        return {
          text: (el.textContent || '').trim(),
          lineWidths: rects,
          fontSize: Math.round(fontSize * 10) / 10,
          lineCount: Math.round(box.height / (fontSize * 1.4)),
          clientHeight: el.clientHeight,
          scrollHeight: el.scrollHeight,
        }
      })
    })
  }

  /** Orphan = wrapped label whose final line is narrower than one CJK glyph. */
  function orphanFindings(measurements) {
    return measurements
      .map((m) => {
        if (m.lineWidths.length <= 1) return null
        const lastWidth = m.lineWidths[m.lineWidths.length - 1]
        return lastWidth < m.fontSize * 1.2 ? { ...m, lastWidth } : null
      })
      .filter(Boolean)
  }

  async function captureFlowStrip(page, viewportLabel) {
    await openTrustLayerDetail(page)
    // Land the strip mid-viewport; scroll the inner ScrollView (page-level
    // scrollTo does not reach inside Taro ScrollView).
    await page.evaluate(() => {
      document
        .querySelector('.event-detail__flow-card')
        ?.scrollIntoView({ behavior: 'instant', block: 'center' })
    })
    await page.waitForTimeout(400)
    const [barVisible, collapsed, measurements] = await Promise.all([
      page.evaluate(() => {
        const bar = document.querySelector('.event-detail__action-bar')
        if (!bar) return false
        const rect = bar.getBoundingClientRect()
        return rect.bottom <= window.innerHeight && rect.height > 0
      }),
      page.evaluate(
        () => document.querySelectorAll('.event-faq-accordion__answer').length === 0,
      ),
      measureStripLabels(page),
    ])
    if (!barVisible) throw new Error(`${viewportLabel}: action bar not visible with flow strip in view`)
    if (!collapsed) throw new Error(`${viewportLabel}: FAQ must start collapsed in the flow capture`)
    const orphans = orphanFindings(measurements)
    if (orphans.length > 0) {
      throw new Error(
        `${viewportLabel}: orphan glyph in flow-strip label(s): ${JSON.stringify(orphans)}`,
      )
    }
    const clipped = measurements.filter((m) => m.scrollHeight > m.clientHeight + 1)
    if (clipped.length > 0) {
      throw new Error(
        `${viewportLabel}: flow-strip label clipped by line-clamp: ${JSON.stringify(clipped)}`,
      )
    }
    console.log(`[event-detail] flow-strip ${viewportLabel} label lines:`, JSON.stringify(measurements))
    return page.screenshot({ fullPage: false })
  }

  async function captureFaq(page, viewportLabel, { openFirst }) {
    await openTrustLayerDetail(page)
    // The wrapper `.event-detail__faq-card` was deleted 2026-12-02 when the FAQ
    // moved inside the shared flow card. The optional chain kept swallowing the
    // miss, so every "FAQ" capture silently framed the page top while still
    // asserting answer counts — a screenshot that proved nothing. Scroll to the
    // accordion itself and fail loudly if it is gone.
    const faqFound = await page.evaluate(() => {
      const faq = document.querySelector('.event-faq-accordion')
      if (!faq) return false
      faq.scrollIntoView({ behavior: 'instant', block: 'start' })
      return true
    })
    if (!faqFound) throw new Error(`${viewportLabel}: .event-faq-accordion not found to frame`)
    if (openFirst) {
      await page.click('.event-faq-accordion__row')
      // Enter animation is 250ms; with reduced motion the swap is instant.
      await page.waitForFunction(
        () => document.querySelectorAll('.event-faq-accordion__answer').length === 1,
        undefined,
        { timeout: 5000 },
      )
      await page.waitForTimeout(400)
      await page.waitForFunction(
        () => {
          const answer = document.querySelector('.event-faq-accordion__answer')
          if (!answer) return false
          const box = answer.getBoundingClientRect()
          return box.height > 10
        },
        undefined,
        { timeout: 5000 },
      )
      const openCount = await page.evaluate(
        () => document.querySelectorAll('.event-faq-accordion__item--open').length,
      )
      if (openCount !== 1) throw new Error(`${viewportLabel}: exactly one FAQ item must be open`)
    } else {
      const answerCount = await page.evaluate(
        () => document.querySelectorAll('.event-faq-accordion__answer').length,
      )
      if (answerCount !== 0) throw new Error(`${viewportLabel}: FAQ collapsed capture has mounted answers`)
    }
    await page.waitForTimeout(300)
    return page.screenshot({ fullPage: false })
  }

  register('event-detail-flow-strip-375x667', () =>
    withBrowserPage(VIEWPORT_375, (page) => captureFlowStrip(page, '375x667')))

  register('event-detail-faq-collapsed-375x667', () =>
    withBrowserPage(VIEWPORT_375, (page) => captureFaq(page, '375x667', { openFirst: false })))

  register('event-detail-faq-open-375x667', () =>
    withBrowserPage(VIEWPORT_375, (page) => captureFaq(page, '375x667', { openFirst: true })))

  register('event-detail-flow-strip-320x568', () =>
    withBrowserPage(VIEWPORT_320, (page) => captureFlowStrip(page, '320x568')))

  register('event-detail-faq-collapsed-320x568', () =>
    withBrowserPage(VIEWPORT_320, (page) => captureFaq(page, '320x568', { openFirst: false })))

  register('event-detail-faq-open-320x568', () =>
    withBrowserPage(VIEWPORT_320, (page) => captureFaq(page, '320x568', { openFirst: true })))
}
