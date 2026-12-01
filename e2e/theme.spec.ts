import { expect, test } from '@playwright/test'

const toggle = (page: import('@playwright/test').Page) =>
  page.getByTestId('theme-toggle')
const root = (page: import('@playwright/test').Page) => page.locator('html')

test.describe('system preference', () => {
  test.use({ colorScheme: 'dark' })
  test('dark system, no choice: dark theme', async ({ page }) => {
    await page.goto('./')
    await expect(root(page)).toHaveAttribute('data-theme', 'dark')
    await expect(toggle(page)).toHaveAccessibleName('Switch to light theme')
  })
})

test.describe('light system', () => {
  test.use({ colorScheme: 'light' })

  test('light system, no choice: light theme', async ({ page }) => {
    await page.goto('./')
    await expect(root(page)).toHaveAttribute('data-theme', 'light')
    await expect(toggle(page)).toHaveAccessibleName('Switch to dark theme')
  })

  test('button switches theme and the choice survives a reload', async ({
    page,
  }) => {
    await page.goto('./')
    await toggle(page).click()
    await expect(root(page)).toHaveAttribute('data-theme', 'dark')
    await expect(toggle(page)).toHaveAccessibleName('Switch to light theme')
    await page.reload()
    await expect(root(page)).toHaveAttribute('data-theme', 'dark')
    await toggle(page).click()
    await expect(root(page)).toHaveAttribute('data-theme', 'light')
  })

  test('works when localStorage throws', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('blocked')
        },
      })
    })
    await page.goto('./')
    await expect(root(page)).toHaveAttribute('data-theme', 'light')
    await toggle(page).click()
    await expect(root(page)).toHaveAttribute('data-theme', 'dark')
  })

  test('board labels are legible in both themes', async ({ page }) => {
    await page.goto('./')
    for (const theme of ['light', 'dark']) {
      await expect(root(page)).toHaveAttribute('data-theme', theme)
      const ratios = await page.evaluate(() => {
        const lum = (rgb: string) => {
          const [r, g, b] = (rgb.match(/[\d.]+/g) ?? [])
            .slice(0, 3)
            .map((v) => {
              const c = Number(v) / 255
              return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
            })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const ratio = (a: string, b: string) => {
          const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
          return (x + 0.05) / (y + 0.05)
        }
        const out: number[] = []
        for (const span of document.querySelectorAll('[data-square] span')) {
          const square = span.closest('[data-square]') as HTMLElement
          out.push(
            ratio(
              getComputedStyle(span).color,
              getComputedStyle(square).backgroundColor,
            ),
          )
        }
        const body = getComputedStyle(document.body)
        out.push(
          ratio(
            getComputedStyle(document.querySelector('h1')!).color,
            getComputedStyle(document.documentElement).backgroundColor,
          ),
        )
        void body
        return out
      })
      expect(ratios.length).toBeGreaterThanOrEqual(17)
      for (const r of ratios) expect(r).toBeGreaterThanOrEqual(4.5)
      if (theme === 'light') await toggle(page).click()
    }
  })
})
