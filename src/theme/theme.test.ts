import { describe, expect, it } from 'vitest'
import {
  BOARD_COLORS,
  PAGE_COLORS,
  contrastRatio,
  readStoredTheme,
  STORAGE_KEY,
  storeTheme,
} from './theme'

describe('theme colours', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: board notation has 4.5:1 contrast on its square`, () => {
      const c = BOARD_COLORS[theme]
      expect(
        contrastRatio(c.onLightSquare, c.lightSquare),
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastRatio(c.onDarkSquare, c.darkSquare),
      ).toBeGreaterThanOrEqual(4.5)
    })

    it(`${theme}: text has 4.5:1 contrast on the page`, () => {
      const c = PAGE_COLORS[theme]
      expect(contrastRatio(c.ink, c.bg)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(c.muted, c.bg)).toBeGreaterThanOrEqual(4.5)
    })
  }
})

describe('theme storage', () => {
  it('round-trips a stored theme and ignores junk', () => {
    storeTheme('dark')
    expect(readStoredTheme()).toBe('dark')
    window.localStorage.setItem(STORAGE_KEY, 'purple')
    expect(readStoredTheme()).toBeNull()
  })

  it('survives a throwing localStorage', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage')!
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked')
      },
    })
    try {
      expect(readStoredTheme()).toBeNull()
      expect(() => storeTheme('light')).not.toThrow()
    } finally {
      Object.defineProperty(window, 'localStorage', original)
    }
  })
})
