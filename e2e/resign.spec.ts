import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const square = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)
const piece = (page: Page, name: string) =>
  square(page, name).locator('[data-piece]')

async function tap(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

async function expectInView(page: Page, testId: string) {
  const box = (await page.getByTestId(testId).boundingBox())!
  const view = page.viewportSize()!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(view.width)
  expect(box.y + box.height).toBeLessThanOrEqual(view.height)
}

const resignButton = (page: Page) => page.getByTestId('resign-button')
const confirm = (page: Page) => page.getByTestId('resign-dialog')

test('the Resign button is visible and enabled during a game', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await expect(resignButton(page)).toBeVisible()
  await expect(resignButton(page)).toBeEnabled()
  await expectInView(page, 'resign-button')
})

test('the confirmation is an accessible dialog that fits the screen', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await resignButton(page).click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName(
    'Resign this game?',
  )
  await expect(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
  await expect(
    confirm(page).getByRole('button', { name: 'Resign' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
  await expectInView(page, 'resign-dialog')
})

test('Cancel and Escape leave the game as it was', async ({ page }) => {
  await page.goto('./?engine=test')
  await tap(page, 'e2', 'e4')
  await expect(page.locator('.move')).toHaveCount(2)
  await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')

  await resignButton(page).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(confirm(page)).toHaveCount(0)
  await expect(resignButton(page)).toBeFocused()
  await expect(page.getByTestId('result-dialog')).toHaveCount(0)
  await expect(page.locator('.move')).toHaveCount(2)

  await resignButton(page).click()
  await page.keyboard.press('Escape')
  await expect(confirm(page)).toHaveCount(0)
  await expect(resignButton(page)).toBeFocused()

  // The game goes on: the player can still move.
  await tap(page, 'd2', 'd4')
  await expect(piece(page, 'd4')).toHaveAttribute('data-piece', 'wP')
})

test('keyboard focus moves into the dialog and stays there', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await resignButton(page).click()
  const cancel = page.getByRole('button', { name: 'Cancel' })
  const resign = confirm(page).getByRole('button', { name: 'Resign' })
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(resign).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(resign).toBeFocused()
})

test('resigning after a few moves ends the game and keeps the position', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await tap(page, 'e2', 'e4')
  await expect(page.locator('.move')).toHaveCount(2)
  await tap(page, 'd2', 'd4')
  await expect(page.locator('.move')).toHaveCount(4)
  const piecesOf = () =>
    page
      .getByTestId('board')
      .locator('[data-piece]')
      .evaluateAll((els) =>
        els
          .map(
            (el) =>
              `${el.closest('[data-square]')?.getAttribute('data-square')}:${el.getAttribute('data-piece')}`,
          )
          .sort(),
      )
  // The board animates the engine's move; let the pieces come to rest.
  await page.waitForTimeout(1000)
  const before = await piecesOf()

  await resignButton(page).click()
  await confirm(page).getByRole('button', { name: 'Resign' }).click()
  await expect(page.getByTestId('result-dialog')).toContainText(
    'You resigned. The engine wins.',
  )
  await expectInView(page, 'result-dialog')
  await expect(resignButton(page)).toBeDisabled()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByTestId('game-result')).toHaveText(
    'You resigned. The engine wins.',
  )
  await expect(page.locator('.move')).toHaveCount(4)
  expect(await piecesOf()).toEqual(before)

  await square(page, 'g1').click()
  await expect(page.locator('[data-legal-move]')).toHaveCount(0)
  await tap(page, 'g1', 'f3')
  await expect(piece(page, 'g1')).toHaveAttribute('data-piece', 'wN')
})

test('resigning while the engine thinks drops its reply', async ({ page }) => {
  let release = () => {}
  const gate = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/*stockfish*.wasm', async (route) => {
    await gate
    await route.continue()
  })
  await page.goto('./')
  await tap(page, 'e2', 'e4')
  await expect(page.getByTestId('engine-thinking')).toBeVisible()

  await resignButton(page).click()
  await confirm(page).getByRole('button', { name: 'Resign' }).click()
  await expect(page.getByTestId('result-dialog')).toContainText(
    'You resigned. The engine wins.',
  )
  await expect(page.getByTestId('engine-thinking')).toBeHidden()

  release()
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 30_000,
  })
  await page.waitForTimeout(1500)
  await expect(page.locator('.move')).toHaveCount(1)
  await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')
  for (const sq of ['e7', 'd7', 'g8', 'b8']) {
    await expect(piece(page, sq).first()).toBeAttached()
  }
  await expect(piece(page, 'e5')).toHaveCount(0)
})
