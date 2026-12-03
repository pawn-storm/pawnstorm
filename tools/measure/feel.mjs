// npm run measure:feel -- <url> [--cpu N] [--runs N]   (Pawnstorm at <url>)
// npm run measure:feel -- --site chessground [--cpu N] [--runs N]   (the local reference board)
// Plays White's e2e4, g1f3, f1c4 by drag, then again by click on a fresh page, `runs` times, and
// prints JSON medians: move animation time, frames spent between squares (0: the move jumped),
// frame intervals and input-to-paint latency.
import { launch, measureMove, openBoard, VIEWPORT } from './browser.mjs'
import {
  frameStats,
  median,
  parseArgs,
  SITES,
  squareCenter,
  transitFrames,
} from './lib.mjs'
import { serveReference } from './serve.mjs'

const WHITE = [
  ['e2', 'e4'],
  ['g1', 'f3'],
  ['f1', 'c4'],
]
// Played by the script where the site does not answer White itself; not measured.
const BLACK = [
  ['e7', 'e5'],
  ['b8', 'c6'],
]

async function blackReplies(page, rect, site, ply) {
  if (SITES[site].replies) {
    await page.getByTestId(`move-${ply + 1}`).waitFor({ timeout: 20_000 })
    return
  }
  const reply = BLACK[(ply - 1) / 2]
  if (!reply) return
  for (const square of reply) {
    const { x, y } = squareCenter(rect, square, 'white')
    await page.mouse.click(x, y)
  }
  await page.waitForTimeout(400)
}

async function playGame(browser, options, mode) {
  const { context, page, rect } = await openBoard(browser, options)
  const moves = []
  try {
    for (const [i, [from, to]] of WHITE.entries()) {
      const result = await measureMove(page, rect, options.site, from, to, mode)
      if (result.animationMs === null)
        throw new Error(`${options.site}: ${mode} ${from}${to} never landed`)
      moves.push(result)
      if (i < WHITE.length - 1)
        await blackReplies(page, rect, options.site, 2 * i + 1)
    }
  } finally {
    await context.close()
  }
  return {
    animationMs: median(moves.map((m) => m.animationMs)),
    transitFrames: median(moves.map((m) => transitFrames(m.offsets))),
    inputToPaintMs: median(moves.map((m) => m.inputToPaintMs)),
    frames: frameStats(moves.flatMap((m) => m.intervals)),
  }
}

function medians(runs) {
  return {
    animationMs: Math.round(median(runs.map((r) => r.animationMs))),
    transitFrames: median(runs.map((r) => r.transitFrames)),
    inputToPaintMs: Math.round(median(runs.map((r) => r.inputToPaintMs))),
    frames: {
      p95Ms: Math.round(median(runs.map((r) => r.frames.p95Ms))),
      maxMs: Math.round(median(runs.map((r) => r.frames.maxMs))),
      over32: median(runs.map((r) => r.frames.over32)),
    },
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const reference = SITES[options.site].local ? await serveReference() : null
  if (reference) options.url = reference.url
  const browser = await launch()
  try {
    const drag = []
    const click = []
    for (let run = 0; run < options.runs; run++) {
      drag.push(await playGame(browser, options, 'drag'))
      click.push(await playGame(browser, options, 'click'))
    }
    const result = {
      site: options.site,
      url: options.url,
      conditions: {
        cpu: options.cpu,
        runs: options.runs,
        viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
      },
      drag: medians(drag),
      click: medians(click),
    }
    console.log(JSON.stringify(result, null, 2))
  } finally {
    await browser.close()
    reference?.close()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
