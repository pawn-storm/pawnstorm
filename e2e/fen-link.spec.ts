import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const ENDING = '?engine=test&fen=k7/4P3/8/8/8/8/8/4K3%20w%20-%20-%200%201'
const AFTER_E4 =
  '?engine=test&fen=rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR%20b%20KQkq%20-%200%201'

const sq = (page: Page, name: string) => page.getByTestId(`square-${name}`)
const pieces = (page: Page) => page.getByTestId('board').locator('[data-piece]')

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

test('a fen link shows that position with the whole board visible', async ({
  page,
}) => {
  await page.goto(ENDING)
  await expect(pieces(page)).toHaveCount(3)
  await expect(sq(page, 'e7').locator('[data-piece="wP"]')).toBeVisible()
  await expect(page.getByTestId('fen-message')).toHaveCount(0)
  const board = (await page.getByTestId('board').boundingBox())!
  const view = page.viewportSize()!
  expect(board.x).toBeGreaterThanOrEqual(0)
  expect(board.x + board.width).toBeLessThanOrEqual(view.width)
  expect(board.y + board.height).toBeLessThanOrEqual(view.height)
  await noSidewaysScroll(page)
})

test('with White to move the player moves and the engine replies', async ({
  page,
}) => {
  await page.goto(ENDING)
  await sq(page, 'e1').click()
  await sq(page, 'e2').click()
  await expect(sq(page, 'e2').locator('[data-piece="wK"]')).toBeVisible()
  await expect(page.locator('[data-last-move]')).toHaveCount(2, {
    timeout: 10_000,
  })
  // The engine's king moved off a8.
  await expect(sq(page, 'a8').locator('[data-piece="bK"]')).toHaveCount(0)
})

test('with Black to move the engine plays first, then the player can move', async ({
  page,
}) => {
  await page.goto(AFTER_E4)
  await expect(pieces(page)).toHaveCount(32)
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 10_000,
  })
  await expect(page.locator('[data-last-move]')).toHaveCount(2, {
    timeout: 10_000,
  })
  await expect(page.locator('[data-last-move] [data-piece^="b"]')).toHaveCount(
    1,
  )
  await expect(page.locator('html')).toHaveAttribute('data-last-sound', 'move')
  // The list starts with the engine's move as Black, on move 1.
  await expect(page.getByTestId('move-list')).toContainText('1. …')
  // Now it is White's turn: the e4 pawn can move.
  await sq(page, 'e4').click()
  await expect(page.locator('[data-legal-move]').first()).toBeVisible()
})

test('an invalid fen is ignored with a message', async ({ page }) => {
  for (const fen of ['nonsense', '8/8/8/8/8/8/8/8%20w%20-%20-%200%201']) {
    await page.goto(`./?fen=${fen}`)
    await expect(pieces(page)).toHaveCount(32)
    await expect(page.getByTestId('fen-message')).toBeVisible()
    await noSidewaysScroll(page)
    const msg = (await page.getByTestId('fen-message').boundingBox())!
    expect(msg.x).toBeGreaterThanOrEqual(0)
    expect(msg.x + msg.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

test('without the parameter nothing changes', async ({ page }) => {
  await page.goto('./')
  await expect(pieces(page)).toHaveCount(32)
  await expect(page.getByTestId('fen-message')).toHaveCount(0)
})

test('the address is unchanged by moves and reload restarts from the link', async ({
  page,
}) => {
  await page.goto(ENDING)
  const url = page.url()
  await sq(page, 'e1').click()
  await sq(page, 'e2').click()
  await expect(sq(page, 'e2').locator('[data-piece="wK"]')).toBeVisible()
  expect(page.url()).toBe(url)
  await page.reload()
  await expect(sq(page, 'e1').locator('[data-piece="wK"]')).toBeVisible()
  await expect(pieces(page)).toHaveCount(3)
})
