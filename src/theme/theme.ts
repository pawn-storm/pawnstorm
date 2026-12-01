export type Theme = 'light' | 'dark'

export const STORAGE_KEY = 'pawnstorm-theme'

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

export function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

export function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return isTheme(value) ? value : null
  } catch {
    return null
  }
}

export function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage may be blocked or full; the choice then lasts for this visit only.
  }
}

/** Board colours per theme. Notation colours are chosen for 4.5:1 on their square. */
export const BOARD_COLORS = {
  light: {
    lightSquare: '#f0d9b5',
    darkSquare: '#7a4f33',
    onLightSquare: '#6b4423',
    onDarkSquare: '#f5ead6',
  },
  dark: {
    lightSquare: '#c9b28d',
    darkSquare: '#5b4231',
    onLightSquare: '#2b1d10',
    onDarkSquare: '#f0e2cc',
  },
} as const

export const PAGE_COLORS = {
  light: { bg: '#f4f5ef', ink: '#1c2117', muted: '#5a6352' },
  dark: { bg: '#151912', ink: '#e8ece2', muted: '#a2ab99' },
} as const

function channel(value: number): number {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  )
}

/** WCAG contrast ratio between two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
