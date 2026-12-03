import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const link = (fen: string) => `./?engine=test&fen=${encodeURIComponent(fen)}`
const MATE_IN_ONE = link('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')
const ENGINE_MATES = link('r5k1/8/8/8/8/8/5PPP/6K1 b - - 0 1')
const STALEMATE = link('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
const INSUFFICIENT = link('8/8/8/4k3/8/8/8/4K3 w - - 0 1')

const sq = (page: Page, name: string) => page.getByTestId(`square-${name}`)
const dialog = (page: Page) => page.getByRole('dialog')
const result = (page: Page) => page.getByTestId('game-result')

async function expectInView(page: Page, testId: string) {
  const box = (await page.getByTestId(testId).boundingBox())!
  const view = page.viewportSize()!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(view.width)
  expect(box.y + box.height).toBeLessThanOrEqual(view.height)
}

test('the player gives checkmate and is told they win', async ({ page }) => {
  await page.goto(MATE_IN_ONE)
  await expect(dialog(page)).toHaveCount(0)
  await expect(result(page)).toHaveCount(0)
  await sq(page, 'a1').click()
  await sq(page, 'a8').click()
  await expect(dialog(page)).toContainText('Checkmate. You win.')
  await expectInView(page, 'result-dialog')
})

test('the engine gives checkmate and the player is told it wins', async ({
  page,
}) => {
  await page.goto(ENGINE_MATES)
  await expect(dialog(page)).toContainText('Checkmate. The engine wins.', {
    timeout: 20_000,
  })
  await expect(page.getByTestId('engine-message')).toHaveCount(0)
  await expectInView(page, 'result-dialog')
})

test('a stalemate on load shows at once and the engine is not asked', async ({
  page,
}) => {
  await page.goto(STALEMATE)
  await expect(dialog(page)).toContainText('Draw by stalemate.')
  await expectInView(page, 'result-dialog')
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready')
  await expect(page.getByTestId('engine-message')).toHaveCount(0)
  await expect(page.locator('.move')).toHaveCount(0)
})

test('insufficient material on load shows at once', async ({ page }) => {
  await page.goto(INSUFFICIENT)
  await expect(dialog(page)).toContainText('Draw by insufficient material.')
})

test('the dialog is a labelled modal that takes focus and closes with Escape', async ({
  page,
}) => {
  await page.goto(INSUFFICIENT)
  await expect(dialog(page)).toHaveAccessibleName(
    'Draw by insufficient material.',
  )
  await expect(dialog(page)).toHaveAttribute('aria-modal', 'true')
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(result(page)).toHaveText('Draw by insufficient material.')
})

test('after Close the position stays, the result line shows and nothing can be moved', async ({
  page,
}) => {
  await page.goto(MATE_IN_ONE)
  await sq(page, 'a1').click()
  await sq(page, 'a8').click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(result(page)).toHaveText('Checkmate. You win.')
  await expectInView(page, 'game-result')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(
    page.getByTestId('board').locator('[data-square="a8"] [data-piece="wR"]'),
  ).toBeVisible()
  await sq(page, 'g1').click()
  await expect(page.locator('[data-legal-move]')).toHaveCount(0)
  await expect(page.getByTestId('engine-message')).toHaveCount(0)
})

test('stepping back through the moves does not reopen the dialog', async ({
  page,
}) => {
  // Rb7 leaves the engine only Kg8, then Ra8 is mate.
  await page.goto(link('7k/8/8/8/8/8/1R6/R5K1 w - - 0 1'))
  await sq(page, 'b2').click()
  await sq(page, 'b7').click()
  await expect(page.locator('.move')).toHaveCount(2)
  await sq(page, 'a1').click()
  await sq(page, 'a8').click()
  await expect(dialog(page)).toContainText('Checkmate. You win.')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByTestId('first-move').click()
  await expect(dialog(page)).toHaveCount(0)
  await page.getByTestId('latest-move').click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(result(page)).toBeVisible()
})
