#!/usr/bin/env node
import { spawn, execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const PAGES = {
  events: {
    url: 'http://localhost:9000/events-footprint-oracle-card.png',
    altPort: 9003,
  },
  'tier-selector': {
    url: 'http://localhost:9000/tier-selector-preset-cards.png',
    altPort: 9003,
  },
  'discover-area': {
    url: 'http://localhost:9000/discover-area-drawer.png',
    altPort: 9003,
  },
  'pool-registration': {
    url: 'http://localhost:9000/pool-registration-step-0-brief.png',
    altPort: 9003,
  },
  'event-ticket-payment': {
    url: 'http://localhost:9000/event-ticket-payment.png',
    altPort: 9003,
  },
  'squad-unboxing': {
    url: 'http://localhost:9000/squad-unboxing-revealed.png',
    altPort: 9003,
  },
  'squad-unboxing-ready': {
    url: 'http://localhost:9000/squad-unboxing-ready.png',
    altPort: 9003,
  },
  'squad-unboxing-shaking': {
    url: 'http://localhost:9000/squad-unboxing-shaking.png',
    altPort: 9003,
  },
  'profile-review': {
    url: 'http://localhost:9000/profile-review-welcome-coupon.png',
    altPort: 9003,
  },
  'profile-page': {
    url: 'http://localhost:9000/profile-page.png',
    altPort: 9003,
  },
  'onboarding-extended-data': {
    url: 'http://localhost:9000/onboarding-extended-data.png',
    altPort: 9003,
  },
  'invite-page': {
    url: 'http://localhost:9000/invite-page.png',
    altPort: 9003,
  },
  'rewards-page': {
    url: 'http://localhost:9000/rewards-page.png',
    altPort: 9003,
  },
  'blind-box-payment-welcome-banner': {
    url: 'http://localhost:9000/blind-box-payment-welcome-banner.png',
    altPort: 9003,
  },
  'icebreaker-micro-challenge': { url: 'http://localhost:9000/icebreaker-micro-challenge.png', altPort: 9003 },
  'icebreaker-lie-detective': { url: 'http://localhost:9000/icebreaker-lie-detective.png', altPort: 9003 },
  'icebreaker-auction': { url: 'http://localhost:9000/icebreaker-auction.png', altPort: 9003 },
  'icebreaker-personality-dice': { url: 'http://localhost:9000/icebreaker-personality-dice.png', altPort: 9003 },
  'icebreaker-speed-friending': { url: 'http://localhost:9000/icebreaker-speed-friending.png', altPort: 9003 },
  'icebreaker-fuse': { url: 'http://localhost:9000/icebreaker-fuse.png', altPort: 9003 },
  'icebreaker-stall': { url: 'http://localhost:9000/icebreaker-stall.png', altPort: 9003 },
  'icebreaker-recap': { url: 'http://localhost:9000/icebreaker-recap.png', altPort: 9003 },
  'icebreaker-warmup-mood': { url: 'http://localhost:9000/icebreaker-warmup-mood.png', altPort: 9003 },
  'icebreaker-warmup-topic': { url: 'http://localhost:9000/icebreaker-warmup-topic.png', altPort: 9003 },
  'icebreaker-warmup-generating': { url: 'http://localhost:9000/icebreaker-warmup-generating.png', altPort: 9003 },
  'icebreaker-warmup-error': { url: 'http://localhost:9000/icebreaker-warmup-error.png', altPort: 9003 },
  'landing': { url: 'http://localhost:9000/landing-blind-box.png', altPort: 9003 },
  'flash-teaser-card': { url: 'http://localhost:9000/flash-teaser-card.png', altPort: 9003 },
  'flash-teaser-banner': { url: 'http://localhost:9000/flash-teaser-banner.png', altPort: 9003 },
  'flash-teaser-page': { url: 'http://localhost:9000/flash-teaser-page.png', altPort: 9003 },
  'landing-legal-hint': { url: 'http://localhost:9000/landing-legal-hint.png', altPort: 9003 },
  'event-feedback': { url: 'http://localhost:9000/event-feedback-wechat-step.png', altPort: 9003 },
  'event-detail-flow-strip': { url: 'http://localhost:9000/event-detail-flow-strip-375x667.png', altPort: 9003 },
  'event-detail-faq-collapsed': { url: 'http://localhost:9000/event-detail-faq-collapsed-375x667.png', altPort: 9003 },
  'event-detail-faq-open': { url: 'http://localhost:9000/event-detail-faq-open-375x667.png', altPort: 9003 },
  'event-detail-flow-strip-320': { url: 'http://localhost:9000/event-detail-flow-strip-320x568.png', altPort: 9003 },
  'event-detail-faq-collapsed-320': { url: 'http://localhost:9000/event-detail-faq-collapsed-320x568.png', altPort: 9003 },
  'event-detail-faq-open-320': { url: 'http://localhost:9000/event-detail-faq-open-320x568.png', altPort: 9003 },  'gathering-room': { url: 'http://localhost:9000/gathering-room.png', altPort: 9003 },
  'personality-test-slider': { url: 'http://localhost:9000/personality-test-slider-neutral.png', altPort: 9003 },
  'personality-test-slider-drag': { url: 'http://localhost:9000/personality-test-slider-drag.png', altPort: 9003 },
  'personality-test-slider-settled': { url: 'http://localhost:9000/personality-test-slider-settled.png', altPort: 9003 },
  'onboarding-essential-step1': { url: 'http://localhost:9000/onboarding-essential-step1.png', altPort: 9003 },
  'onboarding-essential-step2': { url: 'http://localhost:9000/onboarding-essential-step2.png', altPort: 9003 },
  'profile-v17': { url: 'http://localhost:9000/profile-v17.png', altPort: 9003 },
  'profile-guidance-tip': { url: 'http://localhost:9000/profile-guidance-tip.png', altPort: 9003 },
  'personality-test-return-interstitial': { url: 'http://localhost:9000/personality-test-return-interstitial.png', altPort: 9003 },
  'personality-results-final': { url: 'http://localhost:9000/personality-results-final.png', altPort: 9003 },
  'personality-results-holo': { url: 'http://localhost:9000/personality-results-holo.png', altPort: 9003 },
  'personality-results-detail': { url: 'http://localhost:9000/personality-results-detail.png', altPort: 9003 },
  'personality-results-detail-partners': { url: 'http://localhost:9000/personality-results-detail-partners.png', altPort: 9003 },
  'personality-results-portrait-chapter-1': { url: 'http://localhost:9000/personality-results-portrait-chapter-1.png', altPort: 9003 },
  'personality-results-portrait-transition': { url: 'http://localhost:9000/personality-results-portrait-transition.png', altPort: 9003 },
  'personality-results-portrait-colophon': { url: 'http://localhost:9000/personality-results-portrait-colophon.png', altPort: 9003 },
  'personality-results-portrait-partners': { url: 'http://localhost:9000/personality-results-portrait-partners.png', altPort: 9003 },
  'personality-results-signal-retest': { url: 'http://localhost:9000/personality-results-signal-retest.png', altPort: 9003 },
  // 转化 S5.3 checkout merge-gate captures (2026-10-21 audit car): P0d refund
  // narrative 全量拍板版 (flag off baseline / bucket 0 cohort / bucket 1 stack — 两行全量) + P1a duo
  // entry overlay, incl. the 320x568 short-phone viewport.
  'subtraction-pool-reg-joined': {
    url: 'http://localhost:9000/subtraction-pool-reg-joined-solo-390x844.png',
    altPort: 9003,
  },
  'checkout-conversion-baseline-flag-off': {
    url: 'http://localhost:9000/checkout-conversion-baseline-flag-off-375x667.png',
    altPort: 9003,
  },
  'checkout-conversion-bucket0-stack': {
    url: 'http://localhost:9000/checkout-conversion-bucket0-stack-375x667.png',
    altPort: 9003,
  },
  'checkout-conversion-bucket1-stack': {
    url: 'http://localhost:9000/checkout-conversion-bucket1-stack-375x667.png',
    altPort: 9003,
  },
  'checkout-conversion-bucket1-duo': {
    url: 'http://localhost:9000/checkout-conversion-bucket1-duo-375x667.png',
    altPort: 9003,
  },
  'checkout-conversion-bucket1-duo-320': {
    url: 'http://localhost:9000/checkout-conversion-bucket1-duo-320x568.png',
    altPort: 9003,
  },
}

const page = process.argv[2] || 'events'
// `--once` (CI / headless shells with no stdin): build, start both servers,
// poll the PNG URL until a capture succeeds, then exit WITHOUT stopping the
// servers so the URL stays servable. Stop them afterwards with:
//   pkill -f mock-h5-server.mjs; pkill -f screenshot-server.mjs
const runOnce = process.argv.includes('--once')

if (page === '--help' || page === '-h') {
  console.log('Usage: npm run screenshot:<page>')
  console.log('Available pages:')
  Object.keys(PAGES).forEach(k => console.log(`  - ${k}: ${PAGES[k].url}`))
  console.log('\nExamples:')
  console.log('  npm run screenshot:events')
  console.log('  npm run screenshot:tier-selector')
  process.exit(0)
}

const config = PAGES[page]
if (!config) {
  console.error(`Unknown screenshot page: "${page}"`)
  console.error(`Available: ${Object.keys(PAGES).join(', ')}`)
  process.exit(1)
}

function run(command, args, options = {}) {
  return spawn(command, args, {
    stdio: options.silent ? 'ignore' : 'inherit',
    shell: false,
    ...options,
  })
}

function killByName(name) {
  try {
    execSync(`pkill -f "${name}"`, { stdio: 'ignore' })
  } catch {
    // ignore if no process found
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function findFreePort(startPort) {
  const net = await import('node:net')
  return new Promise((resolve) => {
    const server = net.createServer()
    server.listen(startPort, () => {
      const port = server.address().port
      server.close(() => resolve(port))
    })
    server.on('error', () => {
      resolve(findFreePort(startPort + 1))
    })
  })
}

async function main() {
  console.log(`[screenshot-open] page: ${page}`)
  console.log('[screenshot-open] cleaning up existing servers...')
  killByName('mock-h5-server.mjs')
  killByName('screenshot-server.mjs')
  await sleep(1000)

  console.log('[screenshot-open] building H5...')
  const build = run(
    'npm',
    ['run', 'build:h5', '--workspace=mini-program'],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        TARO_APP_API_BASE_URL: 'http://localhost:5001',
        TARO_APP_ENABLE_STORY_MODE: 'true',
      },
    }
  )
  await new Promise((resolve, reject) => {
    build.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`H5 build failed with code ${code}`))
    })
  })

  // Profile-review screenshot needs the Lovart coupon image bundled in the H5
  // dist so the gift card renders; the default H5 build does not copy it.
  if (page === 'profile-review') {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const src = path.join(ROOT, 'apps/mini-program/src/assets/lovart/gift-card/coupon.webp')
    const dest = path.join(ROOT, 'apps/mini-program/dist/assets/lovart/gift-card/coupon.webp')
    if (fs.existsSync(src)) {
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.copyFileSync(src, dest)
      console.log('[screenshot-open] copied coupon image to H5 dist')
    }
  }

  // Personality-results captures need the onboarding subpackage attribute
  // icons in the H5 dist; Taro's H5 build does not copy page-scoped assets, so
  // the collectible card's identity rail would render a broken image.
  if (page.startsWith('personality-results')) {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const src = path.join(ROOT, 'apps/mini-program/src/pages/onboarding/assets')
    const dest = path.join(ROOT, 'apps/mini-program/dist/pages/onboarding/assets')
    if (fs.existsSync(src)) {
      fs.cpSync(src, dest, { recursive: true })
      console.log('[screenshot-open] copied onboarding subpackage assets to H5 dist')
    }
  }

  console.log('[screenshot-open] starting mock server on port 5001...')
  const mockServer = run('node', ['scripts/mock-h5-server.mjs'], {
    cwd: ROOT,
    silent: true,
    env: {
      ...process.env,
      // Flash teaser captures need the teaser-mode fixture (alangEnabled=false);
      // the banner capture additionally turns on the variant-D takeover.
      MOCK_FLASH_TEASER: page.startsWith('flash-teaser') ? 'true' : 'false',
      MOCK_FLASH_TEASER_HERO: page === 'flash-teaser-banner' ? 'true' : 'false',
    },
  })

  const screenshotPort = await findFreePort(9000)
  console.log(`[screenshot-open] starting screenshot server on port ${screenshotPort}...`)
  const screenshotServer = run('node', ['scripts/screenshot-server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, SCREENSHOT_PORT: String(screenshotPort) },
    silent: true,
  })

  await sleep(2000)

  const url = config.url.replace('localhost:9000', `localhost:${screenshotPort}`)

  if (runOnce) {
    console.log(`[screenshot-open] --once: verifying ${url}`)
    const deadline = Date.now() + 180_000
    let lastError = null
    while (Date.now() < deadline) {
      try {
        const res = await fetch(url)
        const contentType = res.headers.get('content-type') || ''
        if (res.ok && contentType.includes('image/png')) {
          await res.arrayBuffer() // drain the body so the request completes
          console.log(`[screenshot-open] OK — fresh PNG served at ${url}`)
          console.log(
            `[screenshot-open] servers left running (mock :5001, screenshot :${screenshotPort}). ` +
              'Stop with: pkill -f mock-h5-server.mjs; pkill -f screenshot-server.mjs'
          )
          process.exit(0)
        }
        lastError = new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
      } catch (err) {
        lastError = err
      }
      await sleep(3000)
    }
    console.error('[screenshot-open] --once verification failed:', lastError)
    mockServer.kill()
    screenshotServer.kill()
    process.exit(1)
  }

  console.log(`[screenshot-open] opening ${url}`)

  try {
    execSync(`open "${url}"`, { stdio: 'ignore' })
  } catch {
    console.log(`[screenshot-open] please open manually: ${url}`)
  }

  console.log('\n[screenshot-open] press Enter to stop servers and exit...')
  process.stdin.resume()
  await new Promise((resolve) => {
    process.stdin.once('data', resolve)
  })

  console.log('[screenshot-open] shutting down...')
  mockServer.kill()
  screenshotServer.kill()
  await sleep(500)
  process.exit(0)
}

main().catch((err) => {
  console.error('[screenshot-open] failed:', err)
  process.exit(1)
})
