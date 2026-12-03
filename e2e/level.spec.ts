import { expect, test } from '@playwright/test'

test('the level control defaults to 3 and the footer follows it', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  const select = page.getByTestId('engine-level')
  await expect(select).toHaveValue('3')
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 10_000,
  })
  await expect(page.getByTestId('engine-level-label')).toHaveText('level 3')
  await expect(select.locator('option')).toHaveCount(8)
  await expect(select.locator('option').first()).toHaveText('1, beginner')
  await expect(select.locator('option').last()).toHaveText('8, strongest')

  await page.getByLabel('Engine level').selectOption('8')
  await expect(page.getByTestId('engine-level-label')).toHaveText('level 8')
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready')
})

test('the control fits the screen and the engine still replies at level 1', async ({
  page,
}) => {
  await page.goto('./?engine=test')
  await page.getByTestId('engine-level').selectOption('1')
  const box = await page.getByTestId('engine-level').boundingBox()
  const size = page.viewportSize()!
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(size.width)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await expect(page.getByTestId('engine-status')).toHaveText('Engine ready', {
    timeout: 10_000,
  })
})
