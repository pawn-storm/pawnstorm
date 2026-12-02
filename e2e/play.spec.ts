import { Chess } from 'chess.js'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const square = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)

const pieces = (page: Page) => page.getByTestId('board').locator('[data-piece]')

async function tap(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

/** Black has moved when some Black piece is off its starting square. */
const blackHasMoved = (page: Page) =>
  page.evaluate(() => {
    const start = new Set([...'abcdefgh'].flatMap((f) => [`${f}7`, `${f}8`]))
    return [
      ...document.querySelectorAll('[data-square] [data-piece^="b"]'),
    ].some(
      (el) =>
        !start.has(el.closest('[data-square]')!.getAttribute('data-square')!),
    )
  })

/** The board as sorted "square+piece" text, e.g. "a1wR,a2wP,...". */
const boardMap = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-square] [data-piece]')]
      .map(
        (el) =>
          el.closest('[data-square]')!.getAttribute('data-square')! +
          el.getAttribute('data-piece'),
      )
      .sort()
      .join(','),
  )

const placement = (game: Chess) =>
  game
    .board()
    .flat()
    .flatMap((p) => (p ? [`${p.square}${p.color}${p.type.toUpperCase()}`] : []))
    .sort()
    .join(',')

async function engineReady(page: Page) {
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 10_000,
  })
}

test('the engine replies as Black and Black cannot be moved by hand', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await engineReady(page)

  await tap(page, 'a7', 'a6')
  await expect(square(page, 'a7').locator('[data-piece]')).toHaveAttribute(
    'data-piece',
    'bP',
  )

  await tap(page, 'e2', 'e4')
  await expect.poll(() => blackHasMoved(page), { timeout: 2000 }).toBe(true)
  await expect(pieces(page)).toHaveCount(32)
})

test('nothing moves while the engine is thinking', async ({ page }) => {
  // A slow engine download keeps the engine "thinking" after the first move.
  await page.route('**/*stockfish*.wasm', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  await page.goto('./?engine=test')
  await tap(page, 'e2', 'e4')
  await tap(page, 'd2', 'd4')
  await tap(page, 'g1', 'f3')
  await expect(square(page, 'd2').locator('[data-piece]')).toHaveAttribute(
    'data-piece',
    'wP',
  )
  await expect(square(page, 'g1').locator('[data-piece]')).toHaveAttribute(
    'data-piece',
    'wN',
  )
  await expect.poll(() => blackHasMoved(page), { timeout: 10_000 }).toBe(true)
  await tap(page, 'd2', 'd4')
  await expect(square(page, 'd4').locator('[data-piece]')).toHaveAttribute(
    'data-piece',
    'wP',
  )
})

test('?engine=test replies the same way on two fresh page loads', async ({
  page,
}) => {
  const replies: string[] = []
  for (let i = 0; i < 2; i++) {
    await page.goto('./?engine=test')
    await engineReady(page)
    await tap(page, 'e2', 'e4')
    await expect.poll(() => blackHasMoved(page), { timeout: 2000 }).toBe(true)
    replies.push(await boardMap(page))
  }
  expect(replies[0]).toBe(replies[1])
})

test('plays ten moves against the engine and keeps the board in step', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await engineReady(page)
  const game = new Chess()
  for (let i = 0; i < 10; i++) {
    const move = game.moves({ verbose: true }).find((m) => !m.promotion)!
    game.move(move)
    const reply = await page.evaluate(
      (fen) => window.pawnstormEngine!.getBestMove(fen),
      game.fen(),
    )
    game.move({
      from: reply.slice(0, 2),
      to: reply.slice(2, 4),
      promotion: reply.slice(4) || undefined,
    })
    await tap(page, move.from, move.to)
    await expect
      .poll(() => boardMap(page), { timeout: 5000 })
      .toBe(placement(game))
  }
})

test('says the engine cannot reply when it is unavailable', async ({
  page,
}) => {
  await page.route('**/*stockfish*', (route) => route.abort())
  await page.goto('./')
  await expect(page.getByTestId('engine-status')).toHaveText(
    'Engine unavailable',
  )
  await tap(page, 'e2', 'e4')
  await expect(square(page, 'e4').locator('[data-piece]')).toHaveAttribute(
    'data-piece',
    'wP',
  )
  await expect(page.getByTestId('engine-message')).toHaveText(
    'The engine cannot reply.',
  )
})
