// npm run measure:load -- <url> [--cpu N]
// Prints JSON: a Lighthouse performance summary for mobile and desktop, and how long the real
// engine takes to report ready after navigation (under the same CPU throttling as measure:feel).
import { createServer } from 'node:net'
import lighthouse from 'lighthouse'
import desktopConfig from 'lighthouse/core/config/desktop-config.js'
import { launch, VIEWPORT } from './browser.mjs'
import { parseArgs, SITES } from './lib.mjs'

function freePort() {
  return new Promise((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

function summary(lhr) {
  const audit = (id) => lhr.audits[id]?.numericValue ?? null
  const requests = lhr.audits['network-requests']?.details?.items ?? []
  const scriptBytes = requests
    .filter((r) => r.resourceType === 'Script')
    .reduce((sum, r) => sum + (r.transferSize ?? 0), 0)
  return {
    score: Math.round((lhr.categories.performance.score ?? 0) * 100),
    lcpMs: Math.round(audit('largest-contentful-paint')),
    tbtMs: Math.round(audit('total-blocking-time')),
    cls: Number((audit('cumulative-layout-shift') ?? 0).toFixed(3)),
    jsKb: Math.round(scriptBytes / 1024),
  }
}

async function engineReadyMs(browser, url, cpu) {
  const context = await browser.newContext({ viewport: VIEWPORT })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  try {
    await page.goto(url, { waitUntil: 'commit' })
    const status = page.getByTestId('engine-status')
    await status
      .filter({ hasText: 'Engine ready' })
      .waitFor({ timeout: 60_000 })
    return Math.round(await page.evaluate(() => performance.now()))
  } finally {
    await context.close()
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.site !== 'pawnstorm' || SITES[options.site].local)
    throw new Error('measure:load measures Pawnstorm only')
  const port = await freePort()
  const browser = await launch([`--remote-debugging-port=${port}`])
  try {
    const flags = {
      port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance'],
    }
    const mobile = await lighthouse(options.url, flags)
    const desktop = await lighthouse(options.url, flags, desktopConfig)
    const result = {
      site: options.site,
      url: options.url,
      conditions: {
        lighthouse: 'default mobile and desktop presets',
        engineCpu: options.cpu,
      },
      mobile: summary(mobile.lhr),
      desktop: summary(desktop.lhr),
      engineReadyMs: await engineReadyMs(browser, options.url, options.cpu),
    }
    console.log(JSON.stringify(result, null, 2))
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
