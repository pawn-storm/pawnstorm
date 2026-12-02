import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const square = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)

const piece = (page: Page, name: string) =>
  square(page, name).locator('[data-piece]')

async function drag(page: Page, from: string, to: string) {
  // The board listens for pointer events, so move in steps like a real hand.
  const a = (await square(page, from).boundingBox())!
  const b = (await square(page, to).boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 })
  await page.mouse.up()
}

async function tap(page: Page, name: string) {
  await square(page, name).click()
}

test.beforeEach(async ({ page }) => {
  // Without an engine both sides are moved by hand, which these tests need.
  await page.route('**/*stockfish*', (route) => route.abort())
  await page.goto('./')
  await expect(page.getByTestId('engine-status')).toHaveText(
    'Engine unavailable',
  )
})

test('drag e2 to e4', async ({ page }) => {
  await drag(page, 'e2', 'e4')
  await expect(piece(page, 'e4')).toHaveAttribute('data-piece', 'wP')
  await expect(piece(page, 'e2')).toHaveCount(0)
})

test('click g1 then f3 moves the knight', async ({ page }) => {
  await tap(page, 'g1')
  await tap(page, 'f3')
  await expect(piece(page, 'f3')).toHaveAttribute('data-piece', 'wN')
  await expect(piece(page, 'g1')).toHaveCount(0)
})

test('illegal move e2 to e5 changes nothing', async ({ page }) => {
  await drag(page, 'e2', 'e5')
  await expect(piece(page, 'e2')).toHaveAttribute('data-piece', 'wP')
  await expect(piece(page, 'e5')).toHaveCount(0)
  await tap(page, 'e2')
  await tap(page, 'e5')
  await expect(piece(page, 'e2')).toHaveAttribute('data-piece', 'wP')
  await expect(piece(page, 'e5')).toHaveCount(0)
})

test('players alternate turns', async ({ page }) => {
  await drag(page, 'e7', 'e5')
  await expect(piece(page, 'e7')).toHaveAttribute('data-piece', 'bP')
  await drag(page, 'e2', 'e4')
  await drag(page, 'e7', 'e5')
  await expect(piece(page, 'e5')).toHaveAttribute('data-piece', 'bP')
})

test('castling moves the rook too', async ({ page }) => {
  for (const [from, to] of [
    ['e2', 'e4'],
    ['e7', 'e5'],
    ['g1', 'f3'],
    ['b8', 'c6'],
    ['f1', 'c4'],
    ['f8', 'c5'],
  ]) {
    await tap(page, from)
    await tap(page, to)
  }
  await tap(page, 'e1')
  await tap(page, 'g1')
  await expect(piece(page, 'g1')).toHaveAttribute('data-piece', 'wK')
  await expect(piece(page, 'f1')).toHaveAttribute('data-piece', 'wR')
  await expect(piece(page, 'h1')).toHaveCount(0)
})

test('en passant removes the captured pawn', async ({ page }) => {
  for (const [from, to] of [
    ['e2', 'e4'],
    ['g8', 'f6'],
    ['e4', 'e5'],
    ['d7', 'd5'],
    ['e5', 'd6'],
  ]) {
    await tap(page, from)
    await tap(page, to)
  }
  await expect(piece(page, 'd6')).toHaveAttribute('data-piece', 'wP')
  await expect(piece(page, 'd5')).toHaveCount(0)
})

test('clicking a selected piece or an unreachable square deselects', async ({
  page,
}) => {
  await tap(page, 'g1')
  await tap(page, 'g1')
  await tap(page, 'f3')
  await expect(piece(page, 'g1')).toHaveAttribute('data-piece', 'wN')
  await expect(piece(page, 'f3')).toHaveCount(0)

  await tap(page, 'g1')
  await tap(page, 'g5')
  await tap(page, 'f3')
  await expect(piece(page, 'g1')).toHaveAttribute('data-piece', 'wN')
  await expect(piece(page, 'f3')).toHaveCount(0)
})
