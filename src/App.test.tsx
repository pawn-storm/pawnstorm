import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import packageJson from '../package.json'
import App from './App'
import { getBestMove } from './engine'
import { START_FEN } from './game/position'

vi.mock('./engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./engine')>()),
  getBestMove: vi.fn(() => new Promise<string>(() => undefined)),
}))

beforeEach(() => {
  vi.mocked(getBestMove).mockClear()
})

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

describe('App start position from the link', () => {
  const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'

  it('shows the given position and no message', () => {
    const { container } = render(
      <App
        start={{ fen: 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1', rejected: false }}
      />,
    )
    expect(container.querySelectorAll('[data-piece]')).toHaveLength(3)
    expect(screen.queryByTestId('fen-message')).not.toBeInTheDocument()
  })

  it('says so when the link position could not be used', () => {
    const { container } = render(
      <App start={{ fen: START_FEN, rejected: true }} />,
    )
    expect(screen.getByTestId('fen-message')).toBeVisible()
    expect(container.querySelectorAll('[data-piece]')).toHaveLength(32)
  })

  it('shows no message by default', () => {
    render(<App />)
    expect(screen.queryByTestId('fen-message')).not.toBeInTheDocument()
  })

  it('asks the engine for the first move when Black is to move', () => {
    render(<App start={{ fen: AFTER_E4, rejected: false }} />)
    expect(getBestMove).toHaveBeenCalledWith(AFTER_E4)
  })

  it('plays the move sound for the engine first move unless muted', async () => {
    vi.mocked(getBestMove).mockResolvedValueOnce('e7e5')
    render(<App start={{ fen: AFTER_E4, rejected: false }} />)
    await vi.waitFor(() =>
      expect(document.documentElement.dataset.lastSound).toBe('move'),
    )
  })

  it('stays silent for the engine first move when muted', async () => {
    localStorage.setItem('pawnstorm-muted', 'true')
    vi.mocked(getBestMove).mockResolvedValueOnce('e7e5')
    render(<App start={{ fen: AFTER_E4, rejected: false }} />)
    await vi.waitFor(() =>
      expect(screen.getByTestId('square-e5')).toBeInTheDocument(),
    )
    await new Promise((r) => setTimeout(r, 20))
    expect(document.documentElement.dataset.lastSound).toBeUndefined()
  })

  it('does not ask the engine when White is to move', () => {
    render(<App />)
    expect(getBestMove).not.toHaveBeenCalled()
  })
})

describe('App game result', () => {
  const STALEMATE = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'
  const MATE_IN_ONE = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'

  it('shows the result at once for a finished position and never asks the engine', () => {
    render(<App start={{ fen: STALEMATE, rejected: false }} />)
    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Draw by stalemate.',
    )
    expect(getBestMove).not.toHaveBeenCalled()
    expect(screen.queryByTestId('engine-message')).not.toBeInTheDocument()
  })

  it('closes the dialog with Close or Escape and keeps a result line', async () => {
    const user = userEvent.setup()
    render(<App start={{ fen: STALEMATE, rejected: false }} />)
    expect(screen.queryByTestId('game-result')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('game-result')).toHaveTextContent(
      'Draw by stalemate.',
    )
    cleanup()
    render(<App start={{ fen: STALEMATE, rejected: false }} />)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('ends the game on mate without asking the engine', async () => {
    const user = userEvent.setup()
    render(<App start={{ fen: MATE_IN_ONE, rejected: false }} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('square-a1'))
    await user.click(screen.getByTestId('square-a8'))
    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Checkmate. You win.',
    )
    expect(getBestMove).not.toHaveBeenCalled()
  })
})

describe('engine thinking indicator', () => {
  it('keeps an empty polite status region mounted before any move', () => {
    render(<App />)
    const status = screen.getByTestId('engine-thinking-status')
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toBeEmptyDOMElement()
    expect(screen.queryByTestId('engine-thinking')).not.toBeInTheDocument()
  })
})
