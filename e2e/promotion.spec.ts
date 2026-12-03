import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// A spare pawn keeps a knight or bishop promotion from ending the game as
// a draw by insufficient material.
const PUSH = '?engine=test&fen=k7/4P3/8/8/8/8/7P/4K3%20w%20-%20-%200%201'
const CAPTURE = '?engine=test&fen=k2r4/4P3/8/8/8/8/8/4K3%20w%20-%20-%200%201'

const sq = (page: Page, name: string) => page.getByTestId(`square-${name}`)
const moveList = (page: Page) => page.getByTestId('move-list')

async function drag(page: Page, from: string, to: string) {
  const a = (await sq(page, from).boundingBox())!
  const b = (await sq(page, to).boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 })
  await page.mouse.up()
}

async function click(page: Page, from: string, to: string) {
  await sq(page, from).click()
  await sq(page, to).click()
}

const PIECES = [
  ['queen', 'wQ', 'Q'],
  ['rook', 'wR', 'R'],
  ['bishop', 'wB', 'B'],
  ['knight', 'wN', 'N'],
] as const

test('the picker opens for a click move and plays nothing yet', async ({
  page,
}) => {
  await page.goto(PUSH)
  await click(page, 'e7', 'e8')
  const picker = page.getByTestId('promotion-picker')
  await expect(picker).toBeVisible()
  await expect(picker).toHaveAttribute('role', 'dialog')
  for (const [name] of PIECES) {
    await expect(
      picker.getByRole('button', { name: `Promote to ${name}` }),
    ).toBeVisible()
  }
  await expect(sq(page, 'e7').locator('[data-piece="wP"]')).toBeVisible()
  await expect(moveList(page)).not.toContainText('e8')
  await page.waitForTimeout(500)
  await expect(moveList(page)).not.toContainText('e8')
})

test('the picker opens for a drag too', async ({ page }) => {
  await page.goto(PUSH)
  await drag(page, 'e7', 'e8')
  await expect(page.getByTestId('promotion-picker')).toBeVisible()
  await expect(sq(page, 'e7').locator('[data-piece="wP"]')).toBeVisible()
})

for (const [name, piece, letter] of PIECES) {
  test(`promote to ${name}, and the engine replies`, async ({ page }) => {
    await page.goto(PUSH)
    await click(page, 'e7', 'e8')
    await page.getByRole('button', { name: `Promote to ${name}` }).click()
    await expect(page.getByTestId('promotion-picker')).toHaveCount(0)
    await expect(
      sq(page, 'e8').locator(`[data-piece="${piece}"]`),
    ).toBeVisible()
    await expect(sq(page, 'e7').locator('[data-piece]')).toHaveCount(0)
    await expect(moveList(page)).toContainText(`e8=${letter}`)
    // The engine (Black) answers: the move list gains a second move.
    await expect(page.getByTestId('move-2')).toBeVisible()
  })
}

test('Escape cancels the promotion', async ({ page }) => {
  await page.goto(PUSH)
  await click(page, 'e7', 'e8')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('promotion-picker')).toHaveCount(0)
  await expect(sq(page, 'e7').locator('[data-piece="wP"]')).toBeVisible()
  await expect(moveList(page)).not.toContainText('e8')
  // Still White's turn: the pawn can be moved again.
  await click(page, 'e7', 'e8')
  await expect(page.getByTestId('promotion-picker')).toBeVisible()
})

test('a click outside the picker cancels the promotion', async ({ page }) => {
  await page.goto(PUSH)
  await drag(page, 'e7', 'e8')
  await page.getByRole('heading', { name: 'Pawnstorm' }).click()
  await expect(page.getByTestId('promotion-picker')).toHaveCount(0)
  await expect(sq(page, 'e7').locator('[data-piece="wP"]')).toBeVisible()
  await expect(moveList(page)).not.toContainText('e8')
})

test('a promotion that captures removes the captured piece', async ({
  page,
}) => {
  await page.goto(CAPTURE)
  await click(page, 'e7', 'd8')
  await page.getByRole('button', { name: 'Promote to rook' }).click()
  await expect(sq(page, 'd8').locator('[data-piece="wR"]')).toBeVisible()
  await expect(page.locator('[data-piece="bR"]')).toHaveCount(0)
  await expect(moveList(page)).toContainText('exd8=R')
})

test('the picker is inside the viewport', async ({ page }) => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size)
    await page.goto(PUSH)
    await click(page, 'e7', 'e8')
    const picker = page.getByTestId('promotion-picker')
    await expect(picker).toBeVisible()
    const box = (await picker.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(size.width)
    expect(box.y + box.height).toBeLessThanOrEqual(size.height)
    const target = (await page
      .getByRole('button', { name: 'Promote to queen' })
      .boundingBox())!
    expect(target.width).toBeGreaterThanOrEqual(40)
    expect(target.height).toBeGreaterThanOrEqual(40)
    const e8 = (await sq(page, 'e8').boundingBox())!
    expect(Math.abs(box.x - e8.x)).toBeLessThan(2)
  }
})

test('the engine can promote to a piece other than a queen', async ({
  page,
}) => {
  // Black pawn on a2 promotes; the engine's choice must show on the board.
  await page.goto('?engine=test&fen=4k3/8/8/8/8/8/p7/4K3%20b%20-%20-%200%201')
  const mark = page.locator('[data-square="a1"] [data-piece]')
  await expect(mark).toHaveAttribute('data-piece', /^b[QRBN]$/)
})
