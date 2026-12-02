import { Chess } from 'chess.js'
import { expect, test } from '@playwright/test'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const MIDDLE =
  'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'

const getMove = (page: import('@playwright/test').Page, fen: string) =>
  page.evaluate((f) => window.pawnstormEngine!.getBestMove(f), fen)

test('engine becomes ready without cross-origin isolation', async ({
  page,
}) => {
  const failed: string[] = []
  page.on('requestfailed', (r) => failed.push(r.url()))
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(r.url())
  })

  await page.goto('./')
  await expect(page.getByTestId('board')).toBeVisible()
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 10_000,
  })
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(false)
  expect(failed).toEqual([])
})

test('engine answers with a legal move', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 10_000,
  })
  for (const fen of [START, MIDDLE]) {
    const move = await getMove(page, fen)
    expect(move).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
    expect(new Chess(fen).moves({ verbose: true }).map((m) => m.lan)).toContain(
      move,
    )
  }
})

test('?engine=test gives the same move every time, quickly', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 10_000,
  })
  const moves: string[] = []
  for (let i = 0; i < 4; i++) {
    const started = Date.now()
    moves.push(await getMove(page, MIDDLE))
    expect(Date.now() - started).toBeLessThan(2000)
  }
  expect(new Set(moves).size).toBe(1)
})

test('shows Engine unavailable when the engine files fail to load', async ({
  page,
}) => {
  await page.route('**/*stockfish*', (route) => route.abort())
  await page.goto('./')
  await expect(page.getByTestId('engine-status')).toHaveText(
    'Engine unavailable',
  )
  await expect(page.getByTestId('board').locator('[data-piece]')).toHaveCount(
    32,
  )
})
