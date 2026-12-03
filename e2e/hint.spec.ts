import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const square = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)

async function tap(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

const arrow = (page: Page) =>
  page.getByTestId('board').locator('svg path[marker-end]')

/** A straight arrow has no width, so Playwright calls it hidden: check the
 * path is there and that the layer it is drawn on is on screen. */
async function expectArrow(page: Page) {
  await expect(arrow(page)).toHaveCount(1)
  await expect(page.getByTestId('board').locator('svg').first()).toBeVisible()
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

test('shows the same hint arrow and text from the start position', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  const button = page.getByTestId('hint-button')
  await expect(button).toBeEnabled()
  await expect(page.getByTestId('hint-text')).toHaveAttribute('role', 'status')
  await expect(arrow(page)).toHaveCount(0)

  await button.click()
  const text = page.getByTestId('hint-text')
  await expect(text).toHaveText(/^Hint: \w+ from [a-h][1-8] to [a-h][1-8]/)
  await expectArrow(page)
  const first = await text.textContent()
  const path = await arrow(page).first().getAttribute('d')

  await tap(page, 'a2', 'a3')
  await expect(text).toBeEmpty()
  await expect(arrow(page)).toHaveCount(0)

  await page.goto('./?engine=test')
  await page.getByTestId('hint-button').click()
  await expect(page.getByTestId('hint-text')).toHaveText(first!)
  await expect(arrow(page).first()).toHaveAttribute('d', path!)
})

test('the hint goes away on a different move and a new hint fits the new position', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await page.getByTestId('hint-button').click()
  await expect(page.getByTestId('hint-text')).toHaveText(/^Hint:/)
  await tap(page, 'h2', 'h3')
  await expect(page.getByTestId('hint-text')).toBeEmpty()
  await expect(arrow(page)).toHaveCount(0)
  // The engine replies, then the player may ask again.
  await expect(page.getByTestId('hint-button')).toBeEnabled()
  await page.getByTestId('hint-button').click()
  await expect(page.getByTestId('hint-text')).toHaveText(/^Hint:/)
  await expectArrow(page)
})

test('is disabled while the engine replies', async ({ page }) => {
  const release = await slowEngine(page)
  await page.goto('./?engine=test')
  await tap(page, 'e2', 'e4')
  await expect(page.getByTestId('hint-button')).toBeDisabled()
  release()
  await expect(page.getByTestId('hint-button')).toBeEnabled()
})

test('is busy while working, and a hint that arrives after a move is dropped', async ({
  page,
}) => {
  const release = await slowEngine(page)
  await page.goto('./?engine=test')
  const button = page.getByTestId('hint-button')
  await button.click()
  await expect(button).toHaveAttribute('aria-busy', 'true')
  await expect(button).toHaveText('Thinking…')

  await tap(page, 'a2', 'a3')
  release()
  await expect(page.getByTestId('engine-thinking')).toBeHidden()
  await expect(button).toBeEnabled()
  await expect(button).toHaveAttribute('aria-busy', 'false')
  await expect(page.getByTestId('hint-text')).toBeEmpty()
  await expect(arrow(page)).toHaveCount(0)
})

test('keeps the board in place and on screen', async ({ page }) => {
  await page.goto('./?engine=test')
  const before = await page.getByTestId('board').boundingBox()
  await page.getByTestId('hint-button').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('hint-text')).toHaveText(/^Hint:/)
  const after = await page.getByTestId('board').boundingBox()
  expect(after).toEqual(before)
  await expectArrow(page)
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  const text = await page.getByTestId('hint-text').boundingBox()
  const viewport = page.viewportSize()!
  expect(text!.y + text!.height).toBeLessThanOrEqual(viewport.height)
  expect(before!.x + before!.width).toBeLessThanOrEqual(viewport.width)
})

test('works in the dark theme too', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('./?engine=test')
  await page.getByTestId('hint-button').click()
  await expectArrow(page)
})
