// Browser side of the measure:* scripts: opening a board under CPU throttling, recording
// frames, input-to-paint latency and the moment a moved piece comes to rest.
import { chromium } from '@playwright/test'
import { SITES, squareCenter } from './lib.mjs'

export const VIEWPORT = { width: 1280, height: 800 }

export function withQuery(url, query) {
  if (!query) return url
  return url + (url.includes('?') ? '&' : '?') + query
}

// Runs in the page before any of its scripts. Frames are recorded only while `recording` is on;
// event entries carry input-to-next-paint durations (Event Timing API).
function installRecorder() {
  const m = (window.__measure = {
    recording: false,
    frames: [],
    events: [],
    upAt: null,
  })
  const tick = (t) => {
    if (m.recording) m.frames.push(t)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  addEventListener('pointerup', (e) => (m.upAt = e.timeStamp), true)
  new PerformanceObserver((list) => {
    if (m.recording)
      for (const e of list.getEntries()) m.events.push(e.duration)
  }).observe({ type: 'event', durationThreshold: 16 })
}

/** Opens `url` on `site` and returns the page and board geometry; throws when the board is missing. */
export async function openBoard(browser, { url, site, cpu }) {
  const { board, query } = SITES[site]
  const context = await browser.newContext({ viewport: VIEWPORT })
  const page = await context.newPage()
  await page.addInitScript(installRecorder)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  const target = withQuery(url, query)
  await page.goto(target, { waitUntil: 'load' })
  try {
    await page
      .locator(board)
      .first()
      .waitFor({ state: 'visible', timeout: 20_000 })
  } catch {
    throw new Error(`${site}: board "${board}" not found at ${target}`)
  }
  const rect = await page.locator(board).first().boundingBox()
  return { context, page, rect }
}

export async function launch(args = []) {
  return chromium.launch({ args })
}

/**
 * Plays one move by `mode` ('drag' or 'click') and measures it: milliseconds from the last
 * pointer-up until the piece nearest the target is within a quarter square of its centre and has
 * stopped moving (under 0.5 px between frames) for two frames, frame
 * intervals while it moved, each frame's largest piece offset from a square centre (see
 * transitFrames), and the slowest input-to-paint latency. `null` animationMs means the
 * piece never arrived (an illegal or ignored move).
 */
export async function measureMove(page, rect, site, from, to, mode) {
  const a = squareCenter(rect, from, 'white')
  const b = squareCenter(rect, to, 'white')
  await page.evaluate(() =>
    Object.assign(window.__measure, {
      recording: true,
      frames: [],
      events: [],
      upAt: null,
    }),
  )
  if (mode === 'drag') {
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(b.x, b.y, { steps: 12 })
    await page.mouse.up()
  } else {
    await page.mouse.click(a.x, a.y)
    await page.mouse.click(b.x, b.y)
  }
  const { board, piece } = SITES[site]
  return page.evaluate(
    ({ board, piece, target, cell, origin }) =>
      new Promise((resolve) => {
        const m = window.__measure
        const started = performance.now()
        let restingFrames = 0
        let restAt = null
        let previous = null
        // Per frame, the largest distance (in squares) of any piece from its nearest square centre.
        const offsets = []
        const finish = (settledAt) =>
          // A few more frames, so a jank right after the piece lands is counted too.
          setTimeout(() => {
            m.recording = false
            const intervals = m.frames.slice(1).map((t, i) => t - m.frames[i])
            resolve({
              animationMs:
                settledAt === null || m.upAt === null
                  ? null
                  : Math.max(0, settledAt - m.upAt),
              intervals,
              offsets,
              inputToPaintMs: m.events.length ? Math.max(...m.events) : 0,
            })
          }, 150)
        const check = () => {
          const root = document.querySelector(board)
          // Piece boxes need not be square (an SVG can be taller than its cell), so "at rest" is
          // near the target and no longer moving, not an exact centre match.
          let nearest = null
          let offset = 0
          for (const el of root ? root.querySelectorAll(piece) : []) {
            const r = el.getBoundingClientRect()
            const centre = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
            const fx = (centre.x - origin.x) / cell - 0.5
            const fy = (centre.y - origin.y) / cell - 0.5
            offset = Math.max(
              offset,
              Math.hypot(fx - Math.round(fx), fy - Math.round(fy)),
            )
            const distance = Math.hypot(
              centre.x - target.x,
              centre.y - target.y,
            )
            if (!nearest || distance < nearest.distance)
              nearest = { distance, ...centre }
          }
          offsets.push(offset)
          const still =
            nearest &&
            previous &&
            Math.hypot(nearest.x - previous.x, nearest.y - previous.y) < 0.5
          previous = nearest
          restingFrames =
            nearest && nearest.distance < cell / 4 && still
              ? restingFrames + 1
              : 0
          if (restingFrames === 1) restAt = performance.now()
          if (restingFrames >= 2) return finish(restAt)
          if (performance.now() - started > 3000) return finish(null)
          requestAnimationFrame(check)
        }
        requestAnimationFrame(check)
      }),
    {
      board,
      piece,
      target: b,
      cell: rect.width / 8,
      origin: { x: rect.x, y: rect.y },
    },
  )
}
