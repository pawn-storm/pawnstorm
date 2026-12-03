// npm run measure:a11y -- <url>
// Prints JSON: axe-core violations across both themes and both sizes, the keyboard tab order with
// whether each stop shows visible focus, and the controls Tab never reaches.
import AxeBuilder from '@axe-core/playwright'
import { launch, withQuery } from './browser.mjs'
import { parseArgs } from './lib.mjs'

const SIZES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]
const THEMES = ['light', 'dark']
const MAX_TABS = 60

async function openPage(browser, url, viewport, theme) {
  const context = await browser.newContext({ viewport })
  await context.addInitScript(
    (value) => localStorage.setItem('pawnstorm-theme', value),
    theme,
  )
  const page = await context.newPage()
  await page.goto(withQuery(url, 'engine=test'))
  await page.getByTestId('board').waitFor({ timeout: 20_000 })
  return { context, page }
}

// Runs in the page: defines a short description of an element, used for tab stops and controls.
function installDescribe() {
  window.__describe = (el) => ({
    tag: el.tagName.toLowerCase(),
    testid: el.dataset?.testid ?? null,
    label:
      el.getAttribute('aria-label') ||
      el.textContent?.trim().slice(0, 40) ||
      '',
    key: el.outerHTML.slice(0, 120),
  })
}

async function tabOrder(page) {
  await page.evaluate(installDescribe)
  const stops = []
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press('Tab')
    const stop = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return null
      const style = getComputedStyle(el)
      return {
        ...window.__describe(el),
        focusVisible:
          style.outlineStyle !== 'none' || style.boxShadow !== 'none',
      }
    })
    if (!stop || (stops.length && stop.key === stops[0].key)) break
    stops.push(stop)
  }
  const controls = await page.evaluate(() =>
    [...document.querySelectorAll('button, a[href], select, input')]
      .filter((el) => el.getClientRects().length > 0 && !el.disabled)
      .map((el) => window.__describe(el)),
  )
  const reached = new Set(stops.map((s) => s.key))
  const strip = ({ key: _key, ...rest }) => rest
  return {
    tabStops: stops.map(strip),
    unreachable: controls.filter((c) => !reached.has(c.key)).map(strip),
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const browser = await launch()
  const violations = new Map()
  try {
    for (const viewport of SIZES) {
      for (const theme of THEMES) {
        const { context, page } = await openPage(
          browser,
          options.url,
          viewport,
          theme,
        )
        try {
          const { violations: found } = await new AxeBuilder({ page }).analyze()
          for (const v of found) {
            const where = `${theme} ${viewport.width}x${viewport.height}`
            const seen = violations.get(v.id) ?? {
              id: v.id,
              impact: v.impact,
              count: 0,
              sample: v.nodes[0]?.target,
              seenIn: [],
            }
            seen.count = Math.max(seen.count, v.nodes.length)
            seen.seenIn.push(where)
            violations.set(v.id, seen)
          }
        } finally {
          await context.close()
        }
      }
    }
    const { context, page } = await openPage(
      browser,
      options.url,
      SIZES[0],
      'light',
    )
    let keyboard
    try {
      keyboard = await tabOrder(page)
    } finally {
      await context.close()
    }
    console.log(
      JSON.stringify(
        { url: options.url, violations: [...violations.values()], ...keyboard },
        null,
        2,
      ),
    )
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
