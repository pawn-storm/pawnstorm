import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const square = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)
const piece = (page: Page, name: string) =>
  square(page, name).locator('[data-piece]')
const moves = (page: Page) => page.locator('.move')
const newGame = (page: Page) => page.getByTestId('new-game-button')
const takeBack = (page: Page) => page.getByTestId('take-back-button')

const link = (fen: string) => `./?engine=test&fen=${encodeURIComponent(fen)}`
const MATE_IN_ONE = link('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')
// h4-h5 is safe for White but the engine then mates with ...Rb1 or ...Ra1.
const GET_MATED = link('1r4k1/8/8/8/7P/8/r7/6K1 w - - 0 1')
const STALEMATE_NEXT = link('7k/8/5K2/6Q1/8/8/8/8 w - - 0 1')

async function tap(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

/** Plays e2-e4 and waits for the engine's reply: two moves in the list. */
async function playE4(page: Page) {
  await tap(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2, { timeout: 15_000 })
}

async function expectStartPosition(page: Page) {
  await expect(moves(page)).toHaveCount(0)
  await expect(page.locator('[data-last-move]')).toHaveCount(0)
  await expect(page.locator('[data-piece]')).toHaveCount(32)
  await expect(piece(page, 'e2')).toHaveAttribute('data-piece', 'wP')
  await expect(piece(page, 'e7')).toHaveAttribute('data-piece', 'bP')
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

test.describe('New game', () => {
  test('returns to the start position from a game in progress', async ({
    page,
  }) => {
    await page.goto('./?engine=test')
    await playE4(page)
    await newGame(page).click()
    await expectStartPosition(page)
    await tap(page, 'd2', 'd4')
    await expect(piece(page, 'd4')).toHaveAttribute('data-piece', 'wP')
  })

  test('leaves a linked position for the normal start', async ({ page }) => {
    await page.goto(MATE_IN_ONE)
    await newGame(page).click()
    await expectStartPosition(page)
  })

  test('is offered by the result dialog, which clears the result', async ({
    page,
  }) => {
    await page.goto(MATE_IN_ONE)
    await tap(page, 'a1', 'a8')
    await expect(page.getByRole('dialog')).toContainText('Checkmate. You win.')
    await page.getByTestId('result-new-game-button').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByTestId('game-result')).toHaveCount(0)
    await expect(page.getByText('Checkmate')).toHaveCount(0)
    await expectStartPosition(page)
    await tap(page, 'e2', 'e4')
    await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')
  })

  test('while the engine is thinking, its late move never appears', async ({
    page,
  }) => {
    const release = await slowEngine(page)
    await page.goto('./?engine=test')
    await tap(page, 'e2', 'e4')
    await expect(page.getByTestId('engine-thinking')).toBeVisible()
    await newGame(page).click()
    await expect(page.getByTestId('engine-thinking')).toBeHidden()
    release()
    await expect(page.getByTestId('engine-status')).toHaveText('Engine ready')
    await page.waitForTimeout(1500)
    await expectStartPosition(page)
    await tap(page, 'e2', 'e4')
    await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')
  })

  test('leaves a move-list review', async ({ page }) => {
    await page.goto('./?engine=test')
    await playE4(page)
    await page.getByTestId('first-move').click()
    await newGame(page).click()
    await expectStartPosition(page)
    await tap(page, 'e2', 'e4')
    await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')
  })
})

test.describe('Take back', () => {
  test('is disabled until the player moves, and again once all is taken back', async ({
    page,
  }) => {
    await page.goto('./?engine=test')
    await expect(takeBack(page)).toBeDisabled()
    await playE4(page)
    await expect(takeBack(page)).toBeEnabled()
    await takeBack(page).click()
    await expect(takeBack(page)).toBeDisabled()
    await newGame(page).click()
    await expect(takeBack(page)).toBeDisabled()
    await tap(page, 'e2', 'e4')
    await expect(takeBack(page)).toBeEnabled()
  })

  test('removes the player move and the engine reply', async ({ page }) => {
    await page.goto('./?engine=test')
    await playE4(page)
    await takeBack(page).click()
    await expectStartPosition(page)
    await tap(page, 'd2', 'd4')
    await expect(piece(page, 'd4')).toHaveAttribute('data-piece', 'wP')
  })

  test('twice returns to the position two moves earlier', async ({ page }) => {
    await page.goto('./?engine=test')
    await playE4(page)
    const afterFirst = await moves(page).allTextContents()
    await tap(page, 'g1', 'f3')
    await expect(moves(page)).toHaveCount(4, { timeout: 15_000 })
    await takeBack(page).click()
    await expect(moves(page)).toHaveCount(2)
    expect(await moves(page).allTextContents()).toEqual(afterFirst)
    await expect(piece(page, 'g1')).toHaveAttribute('data-piece', 'wN')
    await takeBack(page).click()
    await expectStartPosition(page)
  })

  test('while the engine is thinking, its late move never appears', async ({
    page,
  }) => {
    const release = await slowEngine(page)
    await page.goto('./?engine=test')
    await tap(page, 'e2', 'e4')
    await expect(page.getByTestId('engine-thinking')).toBeVisible()
    await takeBack(page).click()
    await expect(page.getByTestId('engine-thinking')).toBeHidden()
    release()
    await expect(page.getByTestId('engine-status')).toHaveText('Engine ready')
    await page.waitForTimeout(1500)
    await expectStartPosition(page)
    await tap(page, 'e2', 'e4')
    await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')
  })

  test('after being mated, undoes the mate from the dialog and play continues', async ({
    page,
  }) => {
    await page.goto(GET_MATED)
    await tap(page, 'h4', 'h5')
    await expect(page.getByRole('dialog')).toContainText(
      'Checkmate. The engine wins.',
      { timeout: 15_000 },
    )
    await page.getByTestId('result-take-back-button').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByTestId('game-result')).toHaveCount(0)
    await expect(moves(page)).toHaveCount(0)
    await expect(piece(page, 'h4')).toHaveAttribute('data-piece', 'wP')
    await tap(page, 'g1', 'f1')
    await expect(piece(page, 'f1')).toHaveAttribute('data-piece', 'wK')
  })

  test('after a draw and closing the dialog, still undoes the last move', async ({
    page,
  }) => {
    await page.goto(STALEMATE_NEXT)
    await tap(page, 'g5', 'g6')
    await expect(page.getByRole('dialog')).toContainText('stalemate')
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.getByTestId('game-result')).toBeVisible()
    await expect(takeBack(page)).toBeEnabled()
    await takeBack(page).click()
    await expect(page.getByTestId('game-result')).toHaveCount(0)
    await expect(moves(page)).toHaveCount(0)
    await expect(piece(page, 'g5')).toHaveAttribute('data-piece', 'wQ')
  })

  test('acts on the live game while an earlier position is on show', async ({
    page,
  }) => {
    await page.goto('./?engine=test')
    await playE4(page)
    await tap(page, 'g1', 'f3')
    await expect(moves(page)).toHaveCount(4, { timeout: 15_000 })
    await page.getByTestId('first-move').click()
    await takeBack(page).click()
    await expect(moves(page)).toHaveCount(2)
    await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')
    await expect(piece(page, 'g1')).toHaveAttribute('data-piece', 'wN')
    await tap(page, 'd2', 'd4')
    await expect(piece(page, 'd4')).toHaveAttribute('data-piece', 'wP')
  })
})

for (const size of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`both buttons fit and work by keyboard at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await page.goto('./?engine=test')
    const buttons = [newGame(page), takeBack(page)]
    const boxes = []
    for (const button of buttons) {
      await expect(button).toBeVisible()
      const box = (await button.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(size.width)
      expect(box.y + box.height).toBeLessThanOrEqual(size.height)
      boxes.push(box)
    }
    const [a, b] = boxes
    const apart =
      a.x + a.width <= b.x ||
      b.x + b.width <= a.x ||
      a.y + a.height <= b.y ||
      b.y + b.height <= a.y
    expect(apart).toBe(true)
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - window.innerWidth,
      y: document.documentElement.scrollHeight - window.innerHeight,
    }))
    expect(overflow.x).toBeLessThanOrEqual(0)
    expect(overflow.y).toBeLessThanOrEqual(0)

    await playE4(page)
    await takeBack(page).focus()
    await page.keyboard.press('Enter')
    await expectStartPosition(page)
    await tap(page, 'e2', 'e4')
    await newGame(page).focus()
    await page.keyboard.press('Space')
    await expectStartPosition(page)
  })
}
