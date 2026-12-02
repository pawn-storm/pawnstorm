import type { Theme } from '../theme/theme'

type ThemeToggleProps = {
  theme: Theme
  onToggle: () => void
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const target = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="header-button"
      data-testid="theme-toggle"
      onClick={onToggle}
    >
      Switch to {target} theme
    </button>
  )
}
