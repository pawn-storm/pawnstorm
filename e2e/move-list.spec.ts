import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const sq = (page: Page, name: string) => page.getByTestId(`square-${name}`)
const list = (page: Page) => page.getByTestId('move-list')
const piece = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"] [data-piece]`)

async function tap(page: Page, from: string, to: string) {
  await sq(page, from).click()
  await sq(page, to).click()
}

// The player's moves cannot be blocked by the engine in the first moves.
const PLAYER_MOVES = [
  ['a2', 'a3'],
  ['a3', 'a4'],
  ['b2', 'b3'],
  ['b3', 'b4'],
  ['c2', 'c3'],
  ['c3', 'c4'],
]

async function playGame(page: Page, count = PLAYER_MOVES.length) {
  for (const [i, [from, to]] of PLAYER_MOVES.slice(0, count).entries()) {
    await tap(page, from, to)
    await expect(page.locator('.move')).toHaveCount((i + 1) * 2)
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('./?engine=test')
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready')
})

test('the list is empty at the start and fills with both sides in order', async ({
  page,
}) => {
  await expect(list(page)).toBeVisible()
  await expect(page.locator('.move')).toHaveCount(0)
  await tap(page, 'e2', 'e4')
  await expect(page.locator('.move')).toHaveCount(2)
  await tap(page, 'g1', 'f3')
  await expect(page.locator('.move')).toHaveCount(4)
  const text = (await list(page).innerText()).replace(/\s+/g, ' ').trim()
  expect(text).toMatch(/^1\. e4 \S+ 2\. Nf3 \S+$/)
})

test('moves are a list of buttons and the latest one is current', async ({
  page,
}) => {
  await tap(page, 'e2', 'e4')
  await expect(page.locator('.move')).toHaveCount(2)
  await expect(page.getByRole('list')).toHaveCount(1)
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'e4' })).toBeVisible()
  await expect(page.getByTestId('move-2')).toHaveAttribute(
    'aria-current',
    'true',
  )
})

test('clicking an earlier move shows that position and locks the board', async ({
  page,
}) => {
  await playGame(page)
  await page.getByTestId('move-3').click() // 2. a4... white's second move
  await expect(page.getByTestId('move-3')).toHaveAttribute(
    'aria-current',
    'true',
  )
  await expect(page.locator('[aria-current]')).toHaveCount(1)
  await expect(piece(page, 'a4')).toHaveAttribute('data-piece', 'wP')
  await expect(piece(page, 'b3')).toHaveCount(0)
  await expect(sq(page, 'a3')).toHaveAttribute('data-last-move', 'true')
  await expect(sq(page, 'a4')).toHaveAttribute('data-last-move', 'true')

  // Nothing moves while an earlier position is shown.
  await tap(page, 'd2', 'd4')
  await expect(piece(page, 'd2')).toHaveAttribute('data-piece', 'wP')
  await expect(piece(page, 'd4')).toHaveCount(0)
  await expect(page.locator('.move')).toHaveCount(12)
})

test('the step buttons walk through the game', async ({ page }) => {
  await playGame(page)
  const current = page.locator('[aria-current]')
  const first = page.getByRole('button', { name: 'First move' })
  const previous = page.getByRole('button', { name: 'Previous move' })
  const next = page.getByRole('button', { name: 'Next move' })
  const latest = page.getByRole('button', { name: 'Latest move' })

  await expect(next).toBeDisabled()
  await expect(latest).toBeDisabled()
  await previous.click()
  await expect(current).toHaveAttribute('data-testid', 'move-11')
  await previous.click()
  await expect(current).toHaveAttribute('data-testid', 'move-10')
  await next.click()
  await expect(current).toHaveAttribute('data-testid', 'move-11')
  await first.click()
  await expect(current).toHaveAttribute('data-testid', 'move-1')
  await expect(first).toBeDisabled()
  await expect(previous).toBeDisabled()
  await expect(piece(page, 'a3')).toHaveAttribute('data-piece', 'wP')
  await latest.click()
  await expect(current).toHaveAttribute('data-testid', 'move-12')
  await expect(page.locator('[data-last-move]')).toHaveCount(2)
  await expect(piece(page, 'a3')).toHaveAttribute('data-piece', 'wP')
})

test('after the latest move play continues and nothing is lost', async ({
  page,
}) => {
  await playGame(page, 3)
  const before = (await list(page).innerText()).replace(/\s+/g, ' ')
  await page.getByTestId('move-2').click()
  await page.getByRole('button', { name: 'Latest move' }).click()
  await tap(page, 'b3', 'b4')
  await expect(page.locator('.move')).toHaveCount(8)
  const after = (await list(page).innerText()).replace(/\s+/g, ' ')
  expect(after.startsWith(before.trim())).toBe(true)
  await expect(page.getByTestId('move-8')).toHaveAttribute(
    'aria-current',
    'true',
  )
})

test('a click on an earlier move while the engine thinks keeps the reply', async ({
  page,
}) => {
  await playGame(page, 2)
  await tap(page, 'g1', 'f3')
  await page.getByTestId('move-1').click()
  await expect(page.locator('.move')).toHaveCount(6)
  await expect(page.getByTestId('move-1')).toHaveAttribute(
    'aria-current',
    'true',
  )
  await expect(page.getByTestId('move-5')).toHaveText('Nf3')
  await page.getByRole('button', { name: 'Latest move' }).click()
  await expect(piece(page, 'f3')).toHaveAttribute('data-piece', 'wN')
  await expect(page.getByTestId('move-6')).toHaveAttribute(
    'aria-current',
    'true',
  )
})

test.describe('with both sides played by hand', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/*stockfish*', (route) => route.abort())
    await page.goto('./')
    await expect(page.getByTestId('engine-status')).toHaveText(
      'Engine unavailable',
    )
  })

  test('a long list scrolls in its own area and the newest move is visible', async ({
    page,
  }) => {
    // A pawn pair after each shuffle, so no position comes up three times
    // and ends the game as a draw.
    for (const file of 'abcdeghf') {
      await tap(page, 'g1', 'f3')
      await tap(page, 'g8', 'f6')
      await tap(page, 'f3', 'g1')
      await tap(page, 'f6', 'g8')
      await tap(page, `${file}2`, `${file}3`)
      await tap(page, `${file}7`, `${file}6`)
    }
    await expect(page.locator('.move')).toHaveCount(48)
    const scroller = page.locator('.moves-scroll')
    const newest = page.getByTestId('move-48')
    await expect(newest).toBeInViewport()
    const box = (await scroller.boundingBox())!
    const nb = (await newest.boundingBox())!
    expect(nb.y + nb.height).toBeLessThanOrEqual(box.y + box.height + 1)
    expect(
      await scroller.evaluate((el) => el.scrollHeight > el.clientHeight),
    ).toBe(true)
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollHeight <= window.innerHeight &&
          document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)

    // Stepping back keeps the shown move in view inside the list.
    await page.getByTestId('first-move').click()
    await expect(page.getByTestId('move-1')).toBeInViewport()
    await page.getByTestId('latest-move').click()
    await expect(newest).toBeInViewport()
  })

  test('check and mate are marked with + and #', async ({ page }) => {
    for (const [from, to] of [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ]) {
      await tap(page, from, to)
    }
    await expect(page.getByTestId('move-4')).toHaveText('Qh4#')
  })
})

test('layout: beside the board on a wide screen, below it on a phone', async ({
  page,
}) => {
  const board = (await page.getByTestId('board').boundingBox())!
  const moves = (await page.locator('.moves').boundingBox())!
  const viewport = page.viewportSize()!
  expect(board.width).toBeGreaterThan(250)
  expect(board.x).toBeGreaterThanOrEqual(0)
  expect(board.x + board.width).toBeLessThanOrEqual(viewport.width)
  expect(board.y + board.height).toBeLessThanOrEqual(viewport.height)
  if (viewport.width >= 800) {
    expect(moves.x).toBeGreaterThanOrEqual(board.x + board.width)
  } else {
    expect(moves.y).toBeGreaterThanOrEqual(board.y + board.height)
    expect(moves.y + moves.height).toBeLessThanOrEqual(viewport.height)
  }
})
