import { expect, test } from '@playwright/test'

const sizes = [
  { name: 'desktop 1280×800', width: 1280, height: 800, boardWidth: 560 },
  { name: 'phone portrait', width: 390, height: 844 },
  { name: 'phone landscape', width: 844, height: 390 },
  { name: 'narrow desktop', width: 320, height: 800 },
]

for (const { name, width, height, boardWidth } of sizes) {
  test(`board fits the viewport: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')

    const board = page.getByRole('region', { name: 'Chess board' })
    await expect(board).toBeVisible()
    const box = await board.boundingBox()
    if (!box) throw new Error('board has no box')

    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y + box.height).toBeLessThanOrEqual(height)
    if (boardWidth) expect(Math.round(box.width)).toBe(boardWidth)

    const scrollsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(scrollsSideways).toBe(false)

    // Files a–h and ranks 1–8 are drawn on the board edges.
    await expect(board.getByText('a', { exact: true })).toBeVisible()
    await expect(board.getByText('8', { exact: true })).toBeVisible()
  })
}
