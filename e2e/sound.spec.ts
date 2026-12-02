import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const square = (page: Page, name: string) =>
  page.getByTestId('board').locator(`[data-square="${name}"]`)
const root = (page: Page) => page.locator('html')
const mute = (page: Page) => page.getByTestId('mute-toggle')

async function tapMove(page: Page, from: string, to: string, settle = true) {
  await square(page, from).click()
  await square(page, to).click()
  if (settle) {
    await expect(square(page, to).locator('[data-piece]')).toBeVisible()
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __contexts: number }
    w.__contexts = 0
    const Original = window.AudioContext
    window.AudioContext = class extends Original {
      constructor() {
        super()
        w.__contexts++
      }
    }
  })
  // Without an engine both sides are moved by hand, which these tests need.
  await page.route('**/*stockfish*', (route) => route.abort())
  await page.goto('./')
  await expect(page.getByTestId('engine-status')).toHaveText(
    'Engine unavailable',
  )
})

const contexts = (page: Page) =>
  page.evaluate(() => (window as unknown as { __contexts: number }).__contexts)

test('nothing plays on load and no AudioContext exists', async ({ page }) => {
  await expect(root(page)).not.toHaveAttribute('data-last-sound', /.*/)
  expect(await contexts(page)).toBe(0)
})

test('a quiet move sets move; the context appears with the first move', async ({
  page,
}) => {
  await tapMove(page, 'e2', 'e4')
  await expect(root(page)).toHaveAttribute('data-last-sound', 'move')
  expect(await contexts(page)).toBe(1)
})

test('a capture sets capture', async ({ page }) => {
  await tapMove(page, 'e2', 'e4')
  await tapMove(page, 'd7', 'd5')
  await tapMove(page, 'e4', 'd5')
  await expect(root(page)).toHaveAttribute('data-last-sound', 'capture')
})

test('en passant sets capture', async ({ page }) => {
  await tapMove(page, 'e2', 'e4')
  await tapMove(page, 'a7', 'a6')
  await tapMove(page, 'e4', 'e5')
  await tapMove(page, 'd7', 'd5')
  await expect(root(page)).toHaveAttribute('data-last-sound', 'move')
  await tapMove(page, 'e5', 'd6')
  await expect(square(page, 'd6').locator('[data-piece]')).toHaveAttribute(
    'data-piece',
    'wP',
  )
  await expect(root(page)).toHaveAttribute('data-last-sound', 'capture')
})

test('selecting and illegal moves make no sound', async ({ page }) => {
  await square(page, 'e2').click()
  await tapMove(page, 'e2', 'e5', false)
  await expect(root(page)).not.toHaveAttribute('data-last-sound', /.*/)
  expect(await contexts(page)).toBe(0)
})

test('mute button silences moves and unmutes again', async ({ page }) => {
  await expect(mute(page)).toBeVisible()
  await expect(mute(page)).toHaveAccessibleName('Mute sounds')
  await mute(page).focus()
  await page.keyboard.press('Enter')
  await expect(mute(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(mute(page)).toHaveAccessibleName('Unmute sounds')
  await tapMove(page, 'e2', 'e4')
  await expect(square(page, 'e4').locator('[data-piece]')).toBeVisible()
  await expect(root(page)).not.toHaveAttribute('data-last-sound', /.*/)
  await mute(page).click()
  await expect(mute(page)).toHaveAttribute('aria-pressed', 'false')
  await tapMove(page, 'e7', 'e5')
  await expect(root(page)).toHaveAttribute('data-last-sound', 'move')
})

test('mute button does not overlap the theme toggle or the board', async ({
  page,
}) => {
  const m = (await mute(page).boundingBox())!
  const t = (await page.getByTestId('theme-toggle').boundingBox())!
  const b = (await page.getByTestId('board').boundingBox())!
  expect(m.x + m.width <= t.x || t.x + t.width <= m.x).toBe(true)
  expect(m.y + m.height).toBeLessThanOrEqual(b.y)
})

test('the mute choice survives a reload', async ({ page }) => {
  await mute(page).click()
  await page.reload()
  await expect(mute(page)).toHaveAttribute('aria-pressed', 'true')
})

test('works when localStorage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked')
      },
    })
  })
  await page.goto('./')
  await mute(page).click()
  await expect(mute(page)).toHaveAttribute('aria-pressed', 'true')
  await mute(page).click()
  await tapMove(page, 'e2', 'e4')
  await expect(root(page)).toHaveAttribute('data-last-sound', 'move')
})
