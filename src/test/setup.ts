import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

// jsdom has no matchMedia; tests set `matchMedia.dark` to emulate the system theme.
beforeEach(() => {
  const matchMedia = Object.assign(
    vi.fn((query: string) => ({
      matches: query.includes('dark') && matchMedia.dark,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
    { dark: false },
  )
  window.matchMedia = matchMedia as unknown as typeof window.matchMedia
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.lastSound
})
