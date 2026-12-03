import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const square = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)

async function tap(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

/** Holds the engine's download, so it stays thinking until `release()`. */
async function slowEngine(page: Page) {
  let release = () => {}
  const gate = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/*stockfish*.wasm', async (route) => {
    await gate
    await route.continue()
  })
  return release
}

const boxOf = async (page: Page, testId: string) => {
  const box = await page.getByTestId(testId).boundingBox()
  if (!box) throw new Error(`${testId} has no box`)
  return box
}

// The footer's text changes width when the engine finishes loading, so only
// its vertical position is compared.
const layout = async (page: Page) => {
  const footer = await page.locator('.app-footer').boundingBox()
  return {
    board: await boxOf(page, 'board'),
    header: await page.locator('.app-header').boundingBox(),
    footer: footer && { y: footer.y, height: footer.height },
  }
}

test('shows Thinking… from the player’s move until the engine replies', async ({
  page,
}) => {
  const release = await slowEngine(page)
  await page.goto('./?engine=test')
  const indicator = page.getByTestId('engine-thinking')
  await expect(indicator).toBeHidden()

  await tap(page, 'e2', 'e4')
  await expect(square(page, 'e4').locator('[data-piece]')).toHaveAttribute(
    'data-piece',
    'wP',
  )
  await expect(indicator).toBeVisible()
  await expect(indicator).toHaveText('Thinking…')

  release()
  await expect(indicator).toBeHidden({ timeout: 10_000 })
})

test('is hidden when the engine cannot reply', async ({ page }) => {
  await page.route('**/*stockfish*', (route) => route.abort())
  await page.goto('./')
  await tap(page, 'e2', 'e4')
  await expect(page.getByTestId('engine-message')).toHaveText(
    'The engine cannot reply.',
  )
  await expect(page.getByTestId('engine-thinking')).toBeHidden()
})

test('showing it moves nothing', async ({ page }) => {
  const release = await slowEngine(page)
  await page.goto('./?engine=test')
  const before = await layout(page)
  await tap(page, 'e2', 'e4')
  await expect(page.getByTestId('engine-thinking')).toBeVisible()
  expect(await layout(page)).toEqual(before)
  release()
  await expect(page.getByTestId('engine-thinking')).toBeHidden({
    timeout: 10_000,
  })
  expect(await layout(page)).toEqual(before)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false)
})

test('announces once per engine move in a polite status region', async ({
  page,
}) => {
  const release = await slowEngine(page)
  await page.addInitScript(() => {
    const heard: string[] = []
    ;(window as unknown as { heard: string[] }).heard = heard
    new MutationObserver(() => {
      const text = document.querySelector(
        '[data-testid="engine-thinking-status"]',
      )?.textContent
      if (text && heard[heard.length - 1] !== text) heard.push(text)
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  await page.goto('./?engine=test')
  const status = page.getByTestId('engine-thinking-status')
  await expect(status).toHaveAttribute('role', 'status')
  await expect(status).toBeAttached()
  await expect(status).toBeEmpty()

  await tap(page, 'e2', 'e4')
  await expect(status).toContainText('Engine is thinking')
  await expect(page.getByTestId('engine-thinking')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  // Unrelated re-renders (theme toggle) do not announce again.
  await page.getByTestId('theme-toggle').click()
  release()
  await expect(page.getByTestId('engine-thinking')).toBeHidden({
    timeout: 10_000,
  })
  await expect(status).toBeAttached()
  const heard = await page.evaluate(
    () => (window as unknown as { heard: string[] }).heard,
  )
  expect(heard.filter((t) => t.startsWith('Engine is thinking'))).toHaveLength(
    1,
  )
})

for (const theme of ['light', 'dark'] as const) {
  for (const [name, width, height] of [
    ['desktop', 1280, 800],
    ['phone', 390, 844],
  ] as const) {
    test(`fits and is readable: ${theme}, ${name}`, async ({ page }) => {
      const release = await slowEngine(page)
      await page.setViewportSize({ width, height })
      await page.addInitScript(
        (t) => localStorage.setItem('pawnstorm-theme', t),
        theme,
      )
      await page.goto('./?engine=test')
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await tap(page, 'e2', 'e4')
      const indicator = page.getByTestId('engine-thinking')
      await expect(indicator).toBeVisible()
      const box = await boxOf(page, 'engine-thinking')
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(box.y + box.height).toBeLessThanOrEqual(height)
      const slot = await page
        .getByTestId('engine-thinking-status')
        .boundingBox()
      expect(box.height).toBeLessThanOrEqual(slot!.height)
      const board = await boxOf(page, 'board')
      expect(board.y + board.height).toBeLessThanOrEqual(box.y + 1)
      const contrast = await indicator.evaluate((el) => {
        const lum = (c: string) => {
          const [r, g, b] = c
            .match(/\d+(\.\d+)?/g)!
            .slice(0, 3)
            .map((v) => {
              const s = Number(v) / 255
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
            })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const fg = lum(getComputedStyle(el).color)
        const bg = lum(
          getComputedStyle(document.documentElement).backgroundColor,
        )
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
      })
      expect(contrast).toBeGreaterThanOrEqual(4.5)
      release()
    })
  }
}

test('does not cover the footer on a short, wide screen', async ({ page }) => {
  const release = await slowEngine(page)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('./?engine=test')
  await tap(page, 'e2', 'e4')
  await expect(page.getByTestId('engine-thinking')).toBeVisible()
  const thinking = await boxOf(page, 'engine-thinking')
  const footer = await page.locator('.app-footer').boundingBox()
  expect(thinking.y + thinking.height).toBeLessThanOrEqual(footer!.y)
  release()
})
