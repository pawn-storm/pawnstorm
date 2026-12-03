// npm run measure:shots -- <url> [--out DIR]
// Screenshots Pawnstorm in a few game states, in both themes, at desktop and phone sizes, and
// prints the file list as JSON. Files are named <state>-<theme>-<width>x<height>.png.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { launch, withQuery } from './browser.mjs'
import { parseArgs } from './lib.mjs'

const SIZES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]
const THEMES = ['light', 'dark']
const square = (page, name) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)
const fen = (value) => `fen=${encodeURIComponent(value)}`

// Each state: the query to load, then what to do before the screenshot.
const STATES = {
  start: { query: 'engine=test', act: async () => {} },
  'after-e4': {
    query: 'engine=test',
    act: async (page) => {
      await square(page, 'e2').click()
      await square(page, 'e4').click()
      await page.getByTestId('move-2').waitFor()
    },
  },
  promotion: {
    query: `engine=test&${fen('8/4P3/8/8/8/8/k7/4K3 w - - 0 1')}`,
    act: async (page) => {
      await square(page, 'e7').click()
      await square(page, 'e8').click()
      await page.getByTestId('promotion-picker').waitFor()
    },
  },
  result: {
    query: `engine=test&${fen('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1')}`,
    act: async (page) => {
      await square(page, 'a1').click()
      await square(page, 'a8').click()
      await page.getByTestId('result-dialog').waitFor()
    },
  },
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const out = options.out ?? 'shots'
  await mkdir(out, { recursive: true })
  const browser = await launch()
  const files = []
  try {
    for (const viewport of SIZES) {
      for (const theme of THEMES) {
        for (const [state, { query, act }] of Object.entries(STATES)) {
          const context = await browser.newContext({ viewport })
          await context.addInitScript(
            (value) => localStorage.setItem('pawnstorm-theme', value),
            theme,
          )
          const page = await context.newPage()
          try {
            await page.goto(withQuery(options.url, query))
            await page.getByTestId('board').waitFor({ timeout: 20_000 })
            await act(page)
            await page.waitForTimeout(400)
            const file = join(
              out,
              `${state}-${theme}-${viewport.width}x${viewport.height}.png`,
            )
            await page.screenshot({ path: file })
            files.push(file)
          } catch (error) {
            throw new Error(
              `${state} (${theme}, ${viewport.width}x${viewport.height}): ${error.message}`,
            )
          } finally {
            await context.close()
          }
        }
      }
    }
    console.log(JSON.stringify({ url: options.url, files }, null, 2))
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
