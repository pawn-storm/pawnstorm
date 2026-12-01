import { expect, test } from '@playwright/test'

test(
  'home page shows the board in the starting position',
  { tag: '@smoke' },
  async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))

    await page.goto('./')

    await expect(page.getByRole('heading', { name: 'Pawnstorm' })).toBeVisible()
    const board = page.getByTestId('board')
    await expect(board.locator('[data-square]')).toHaveCount(64)
    await expect(board.locator('[data-piece]')).toHaveCount(32)
    expect(errors).toEqual([])
  },
)
