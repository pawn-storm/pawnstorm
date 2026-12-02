import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const sq = (page: Page, name: string) => page.getByTestId(`square-${name}`)

async function tap(page: Page, name: string) {
  await sq(page, name).click()
}

async function drag(page: Page, from: string, to: string, release = true) {
  const a = (await sq(page, from).boundingBox())!
  const b = (await sq(page, to).boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 })
  if (release) await page.mouse.up()
}

const marked = (page: Page) => page.locator('[data-legal-move]')

test.beforeEach(async ({ page }) => {
  await page.route('**/*stockfish*', (route) => route.abort())
  await page.goto('./')
})

test('selecting the g1 knight marks f3 and h3 only', async ({ page }) => {
  await tap(page, 'g1')
  await expect(marked(page)).toHaveCount(2)
  await expect(sq(page, 'f3')).toHaveAttribute('data-legal-move', 'true')
  await expect(sq(page, 'h3')).toHaveAttribute('data-legal-move', 'true')
})

test('dragging the g1 knight marks f3 and h3 while held', async ({ page }) => {
  await drag(page, 'g1', 'e4', false)
  await expect(sq(page, 'f3')).toHaveAttribute('data-legal-move', 'true')
  await expect(sq(page, 'h3')).toHaveAttribute('data-legal-move', 'true')
  await expect(marked(page)).toHaveCount(2)
  await page.mouse.up()
})

test('e2 pawn marks e3 and e4, cleared on move or deselect', async ({
  page,
}) => {
  await tap(page, 'e2')
  await expect(sq(page, 'e3')).toHaveAttribute('data-legal-move', 'true')
  await expect(sq(page, 'e4')).toHaveAttribute('data-legal-move', 'true')
  await expect(marked(page)).toHaveCount(2)
  await tap(page, 'e2')
  await expect(marked(page)).toHaveCount(0)
  await tap(page, 'e2')
  await tap(page, 'e4')
  await expect(marked(page)).toHaveCount(0)
})

test('last move stays highlighted until the next move', async ({ page }) => {
  await expect(page.locator('[data-last-move]')).toHaveCount(0)
  await tap(page, 'e2')
  await tap(page, 'e4')
  await expect(page.locator('[data-last-move]')).toHaveCount(2)
  await expect(sq(page, 'e2')).toHaveAttribute('data-last-move', 'true')
  await expect(sq(page, 'e4')).toHaveAttribute('data-last-move', 'true')
  await tap(page, 'e7')
  await tap(page, 'e5')
  await expect(sq(page, 'e2')).not.toHaveAttribute('data-last-move')
  await expect(sq(page, 'e5')).toHaveAttribute('data-last-move', 'true')
})

test('check highlights the king until it is out of check', async ({ page }) => {
  for (const [from, to] of [
    ['e2', 'e4'],
    ['f7', 'f5'],
    ['d1', 'h5'],
  ]) {
    await tap(page, from)
    await tap(page, to)
  }
  await expect(sq(page, 'e8')).toHaveAttribute('data-check', 'true')
  await tap(page, 'g7')
  await tap(page, 'g6')
  await expect(page.locator('[data-check]')).toHaveCount(0)
})

test('captures are marked differently from empty destinations', async ({
  page,
}) => {
  for (const [from, to] of [
    ['e2', 'e4'],
    ['d7', 'd5'],
  ]) {
    await tap(page, from)
    await tap(page, to)
  }
  await tap(page, 'e4')
  await expect(sq(page, 'd5')).toHaveAttribute('data-capture', 'true')
  await expect(sq(page, 'e5')).toHaveAttribute('data-legal-move', 'true')
  await expect(sq(page, 'e5')).not.toHaveAttribute('data-capture')
})
