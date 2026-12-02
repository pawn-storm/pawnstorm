import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import packageJson from '../package.json'
import App from './App'

describe('App', () => {
  it('shows the title and a board in the starting position', () => {
    const { container } = render(<App />)
    expect(
      screen.getByRole('heading', { name: 'Pawnstorm' }),
    ).toBeInTheDocument()
    expect(container.querySelectorAll('[data-square]')).toHaveLength(64)
    expect(container.querySelectorAll('[data-piece]')).toHaveLength(32)
  })

  it('exposes the board as a region named Chess board', () => {
    render(<App />)
    expect(
      screen.getByRole('region', { name: 'Chess board' }),
    ).toBeInTheDocument()
  })

  it('shows the app version in the footer', () => {
    render(<App />)
    expect(screen.getByTestId('app-version')).toHaveTextContent(
      `v${packageJson.version}`,
    )
  })

  it('starts in the dark theme when the system is dark', () => {
    ;(window.matchMedia as unknown as { dark: boolean }).dark = true
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByTestId('theme-toggle')).toHaveAccessibleName(
      'Switch to light theme',
    )
  })

  it('toggles the theme and remembers the choice over the system setting', async () => {
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('light')
    await userEvent.click(screen.getByRole('button', { name: /dark theme/ }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    cleanup()
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('has a mute button that toggles, names its action and is remembered', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    const button = screen.getByTestId('mute-toggle')
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAccessibleName('Mute sounds')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    await user.click(button)
    expect(button).toHaveAccessibleName('Unmute sounds')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    unmount()
    render(<App />)
    expect(screen.getByTestId('mute-toggle')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('sets no sound on load', () => {
    render(<App />)
    expect(document.documentElement.dataset.lastSound).toBeUndefined()
  })
})
