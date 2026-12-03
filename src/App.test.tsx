import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import packageJson from '../package.json'
import App from './App'
import { getBestMove, getHintMove } from './engine'
import { START_FEN } from './game/position'

vi.mock('./engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./engine')>()),
  getBestMove: vi.fn(() => new Promise<string>(() => undefined)),
  getHintMove: vi.fn(() => new Promise<string>(() => undefined)),
}))

beforeEach(() => {
  vi.mocked(getBestMove).mockClear()
  vi.mocked(getHintMove).mockReset()
  vi.mocked(getHintMove).mockImplementation(
    () => new Promise<string>(() => undefined),
  )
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

describe('promotion', () => {
  const start = { fen: 'k7/4P3/8/8/8/8/7P/4K3 w - - 0 1', rejected: false }
  const square = (container: HTMLElement, name: string) =>
    container.querySelector(`[data-square="${name}"]`)!

  beforeEach(() => {
    vi.mocked(getBestMove).mockResolvedValue('a8b8')
  })

  it('asks for a piece and plays nothing until one is chosen', async () => {
    const user = userEvent.setup()
    const { container } = render(<App start={start} />)
    await user.click(square(container, 'e7'))
    await user.click(square(container, 'e8'))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAccessibleName()
    expect(screen.getByTestId('promotion-picker')).toBe(dialog)
    for (const name of ['queen', 'rook', 'bishop', 'knight']) {
      expect(
        screen.getByRole('button', { name: `Promote to ${name}` }),
      ).toBeInTheDocument()
    }
    expect(square(container, 'e7').querySelector('[data-piece="wP"]')).not.toBe(
      null,
    )
    expect(screen.queryByTestId('move-list')?.textContent ?? '').not.toMatch(
      /e8/,
    )
    expect(getBestMove).not.toHaveBeenCalled()
  })

  it('plays the chosen piece and the engine replies', async () => {
    vi.mocked(getBestMove).mockImplementation(
      () => new Promise(() => undefined),
    )
    const user = userEvent.setup()
    const { container } = render(<App start={start} />)
    await user.click(square(container, 'e7'))
    await user.click(square(container, 'e8'))
    await user.click(screen.getByRole('button', { name: 'Promote to knight' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() =>
      expect(
        square(container, 'e8').querySelector('[data-piece="wN"]'),
      ).not.toBeNull(),
    )
    expect(screen.getByText('e8=N')).toBeInTheDocument()
    expect(
      container
        .querySelector('[data-testid="square-e8"]')
        ?.getAttribute('data-last-move'),
    ).toBe('true')
    expect(
      container
        .querySelector('[data-testid="square-e7"]')
        ?.getAttribute('data-last-move'),
    ).toBe('true')
    expect(getBestMove).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.lastSound).toBe('move')
  })

  it('cancels with Escape or a click outside', async () => {
    const user = userEvent.setup()
    const { container } = render(<App start={start} />)
    for (const cancel of [
      () => user.keyboard('{Escape}'),
      () => user.click(document.body),
    ]) {
      await user.click(square(container, 'e7'))
      await user.click(square(container, 'e8'))
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      await cancel()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(
        square(container, 'e7').querySelector('[data-piece="wP"]'),
      ).not.toBe(null)
    }
    expect(getBestMove).not.toHaveBeenCalled()
  })

  it('promotes with a capture', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <App
        start={{ fen: 'k2r4/4P3/8/8/8/8/8/4K3 w - - 0 1', rejected: false }}
      />,
    )
    await user.click(square(container, 'e7'))
    await user.click(square(container, 'd8'))
    await user.click(screen.getByRole('button', { name: 'Promote to rook' }))
    await waitFor(() =>
      expect(
        square(container, 'd8').querySelector('[data-piece="wR"]'),
      ).not.toBeNull(),
    )
    expect(container.querySelector('[data-piece="bR"]')).toBeNull()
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

describe('New game and Take back', () => {
  const MATE_IN_ONE = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
  const moveItems = () => document.querySelectorAll('.move')
  const take = () => screen.getByTestId('take-back-button')

  beforeEach(() => {
    vi.mocked(getBestMove).mockReset()
    vi.mocked(getBestMove).mockImplementation(
      () => new Promise(() => undefined),
    )
  })

  async function playE4(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByTestId('square-e2'))
    await user.click(screen.getByTestId('square-e4'))
  }

  it('starts with Take back disabled', () => {
    render(<App />)
    expect(take()).toBeDisabled()
    expect(screen.getByTestId('new-game-button')).toBeEnabled()
  })

  it('takes back the player move and the engine reply, then disables itself', async () => {
    const user = userEvent.setup()
    vi.mocked(getBestMove).mockResolvedValueOnce('e7e5')
    render(<App />)
    await playE4(user)
    await waitFor(() => expect(moveItems()).toHaveLength(2))
    expect(take()).toBeEnabled()
    await user.click(take())
    expect(moveItems()).toHaveLength(0)
    await waitFor(() =>
      expect(
        document.querySelector('[data-square="e2"] [data-piece]'),
      ).toHaveAttribute('data-piece', 'wP'),
    )
    expect(take()).toBeDisabled()
    await playE4(user)
    expect(take()).toBeEnabled()
  })

  it('takes back twice to the position two moves earlier', async () => {
    const user = userEvent.setup()
    vi.mocked(getBestMove)
      .mockResolvedValueOnce('e7e5')
      .mockResolvedValueOnce('b8c6')
      .mockResolvedValueOnce('g8f6')
    render(<App />)
    await playE4(user)
    await waitFor(() => expect(moveItems()).toHaveLength(2))
    await user.click(screen.getByTestId('square-g1'))
    await user.click(screen.getByTestId('square-f3'))
    await waitFor(() => expect(moveItems()).toHaveLength(4))
    await user.click(take())
    expect(moveItems()).toHaveLength(2)
    await user.click(take())
    expect(moveItems()).toHaveLength(0)
    expect(take()).toBeDisabled()
  })

  it('removes only the player move while the engine is thinking and drops its late reply', async () => {
    const user = userEvent.setup()
    let answer = (_uci: string) => {}
    vi.mocked(getBestMove).mockImplementationOnce(
      () => new Promise<string>((resolve) => (answer = resolve)),
    )
    render(<App />)
    await playE4(user)
    expect(screen.getByTestId('engine-thinking')).toBeInTheDocument()
    await user.click(take())
    expect(screen.queryByTestId('engine-thinking')).not.toBeInTheDocument()
    answer('e7e5')
    await new Promise((r) => setTimeout(r, 20))
    expect(moveItems()).toHaveLength(0)
    expect(document.documentElement.dataset.lastSound).toBe('move')
    await playE4(user)
    expect(moveItems()).toHaveLength(1)
  })

  it('New game while thinking leaves the start position and drops the late reply', async () => {
    const user = userEvent.setup()
    let answer = (_uci: string) => {}
    vi.mocked(getBestMove).mockImplementationOnce(
      () => new Promise<string>((resolve) => (answer = resolve)),
    )
    const { container } = render(<App />)
    await playE4(user)
    await user.click(screen.getByTestId('new-game-button'))
    answer('e7e5')
    await new Promise((r) => setTimeout(r, 20))
    expect(moveItems()).toHaveLength(0)
    expect(container.querySelectorAll('[data-piece]')).toHaveLength(32)
    await waitFor(() =>
      expect(
        document.querySelector('[data-square="e2"] [data-piece]'),
      ).toHaveAttribute('data-piece', 'wP'),
    )
    await playE4(user)
    expect(moveItems()).toHaveLength(1)
  })

  it('New game leaves a linked position and a move-list review', async () => {
    const user = userEvent.setup()
    vi.mocked(getBestMove).mockResolvedValueOnce('e7e5')
    render(
      <App
        start={{ fen: '4k3/4p3/8/8/8/8/4P3/4K3 w - - 0 1', rejected: true }}
      />,
    )
    expect(screen.getByTestId('fen-message')).toBeVisible()
    await user.click(screen.getByTestId('square-e2'))
    await user.click(screen.getByTestId('square-e4'))
    await waitFor(() => expect(moveItems()).toHaveLength(2))
    await user.click(screen.getByTestId('first-move'))
    await user.click(screen.getByTestId('new-game-button'))
    expect(screen.queryByTestId('fen-message')).not.toBeInTheDocument()
    expect(moveItems()).toHaveLength(0)
    await waitFor(() =>
      expect(
        document.querySelector('[data-square="b1"] [data-piece]'),
      ).toHaveAttribute('data-piece', 'wN'),
    )
  })

  it('Take back from a move-list review acts on the live game', async () => {
    const user = userEvent.setup()
    vi.mocked(getBestMove).mockResolvedValueOnce('e7e5')
    render(<App />)
    await playE4(user)
    await waitFor(() => expect(moveItems()).toHaveLength(2))
    await user.click(screen.getByTestId('first-move'))
    await user.click(take())
    expect(moveItems()).toHaveLength(0)
    await waitFor(() =>
      expect(
        document.querySelector('[data-square="e2"] [data-piece]'),
      ).toHaveAttribute('data-piece', 'wP'),
    )
  })

  it('the dialog offers New game, which clears the result', async () => {
    const user = userEvent.setup()
    render(<App start={{ fen: MATE_IN_ONE, rejected: false }} />)
    await user.click(screen.getByTestId('square-a1'))
    await user.click(screen.getByTestId('square-a8'))
    await user.click(screen.getByTestId('result-new-game-button'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByTestId('game-result')).not.toBeInTheDocument()
    expect(moveItems()).toHaveLength(0)
  })

  it('takes back after the game has ended, from the dialog or after closing it', async () => {
    const user = userEvent.setup()
    render(<App start={{ fen: MATE_IN_ONE, rejected: false }} />)
    await user.click(screen.getByTestId('square-a1'))
    await user.click(screen.getByTestId('square-a8'))
    await user.click(screen.getByTestId('result-take-back-button'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(moveItems()).toHaveLength(0)
    await user.click(screen.getByTestId('square-a1'))
    await user.click(screen.getByTestId('square-a8'))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(take()).toBeEnabled()
    await user.click(take())
    expect(screen.queryByTestId('game-result')).not.toBeInTheDocument()
    expect(moveItems()).toHaveLength(0)
    await user.click(screen.getByTestId('square-a1'))
    expect(screen.getByTestId('square-a1')).toBeInTheDocument()
  })

  it('New game clears a hint that is on show', async () => {
    const user = userEvent.setup()
    vi.mocked(getHintMove).mockResolvedValue('g1f3')
    render(<App />)
    await user.click(screen.getByTestId('hint-button'))
    await waitFor(() =>
      expect(screen.getByTestId('hint-text')).toHaveTextContent('Hint:'),
    )
    await user.click(screen.getByTestId('new-game-button'))
    expect(screen.getByTestId('hint-text')).toBeEmptyDOMElement()
  })

  it('takes back after resigning and play continues', async () => {
    const user = userEvent.setup()
    vi.mocked(getBestMove).mockResolvedValueOnce('e7e5')
    render(<App />)
    await playE4(user)
    await waitFor(() => expect(moveItems()).toHaveLength(2))
    await user.click(screen.getByTestId('resign-button'))
    await user.click(
      within(screen.getByTestId('resign-dialog')).getByRole('button', {
        name: 'Resign',
      }),
    )
    await user.click(screen.getByTestId('result-take-back-button'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(moveItems()).toHaveLength(0)
    expect(screen.getByTestId('resign-button')).toBeEnabled()
  })

  it('removes the last move when the engine could not reply', async () => {
    const user = userEvent.setup()
    vi.mocked(getBestMove).mockRejectedValueOnce(new Error('down'))
    render(<App />)
    await playE4(user)
    await screen.findByTestId('engine-message')
    await user.click(take())
    expect(moveItems()).toHaveLength(0)
    expect(screen.queryByTestId('engine-message')).not.toBeInTheDocument()
  })
})

describe('App resign', () => {
  const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'

  it('has an enabled Resign button while the game is on', () => {
    render(<App />)
    const button = screen.getByTestId('resign-button')
    expect(button.tagName).toBe('BUTTON')
    expect(button).toBeEnabled()
    expect(screen.queryByTestId('resign-dialog')).not.toBeInTheDocument()
  })

  it('asks first, and Cancel or Escape change nothing', async () => {
    const user = userEvent.setup()
    render(<App />)
    const button = screen.getByTestId('resign-button')
    await user.click(button)
    expect(
      screen.getByRole('dialog', { name: 'Resign this game?' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
    await user.click(button)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
    expect(screen.queryByTestId('result-dialog')).not.toBeInTheDocument()
    expect(button).toBeEnabled()
  })

  it('keeps Tab inside the dialog', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByTestId('resign-button'))
    const resign = within(screen.getByTestId('resign-dialog')).getByRole(
      'button',
      {
        name: 'Resign',
      },
    )
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    expect(cancel).toHaveFocus()
    await user.tab()
    expect(resign).toHaveFocus()
    await user.tab({ shift: true })
    expect(cancel).toHaveFocus()
    await user.tab({ shift: true })
    expect(resign).toHaveFocus()
  })

  it('keeps focus on the button the player tabbed to when the app re-renders', async () => {
    const user = userEvent.setup()
    let reply: (uci: string) => void = () => undefined
    vi.mocked(getBestMove).mockReturnValueOnce(
      new Promise<string>((resolve) => (reply = resolve)),
    )
    render(<App start={{ fen: AFTER_E4, rejected: false }} />)
    await user.click(screen.getByTestId('resign-button'))
    await user.tab()
    const resign = within(screen.getByTestId('resign-dialog')).getByRole(
      'button',
      { name: 'Resign' },
    )
    expect(resign).toHaveFocus()
    reply('e7e5')
    await waitFor(() =>
      expect(
        screen.getByTestId('square-e5').querySelector('[data-piece="bP"]'),
      ).not.toBeNull(),
    )
    expect(resign).toHaveFocus()
  })

  it('ends the game on confirmation and disables the button', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    await user.click(screen.getByTestId('resign-button'))
    await user.click(
      within(screen.getByTestId('resign-dialog')).getByRole('button', {
        name: 'Resign',
      }),
    )
    expect(screen.getByTestId('result-dialog-text')).toHaveTextContent(
      'You resigned. The engine wins.',
    )
    expect(screen.queryByTestId('resign-dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('resign-button')).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByTestId('game-result')).toHaveTextContent(
      'You resigned. The engine wins.',
    )
    await user.click(screen.getByTestId('square-e2'))
    expect(container.querySelectorAll('[data-legal-move]')).toHaveLength(0)
  })

  it('shows no hint that arrives after resigning', async () => {
    const user = userEvent.setup()
    let answer: (uci: string) => void = () => undefined
    vi.mocked(getHintMove).mockImplementation(
      () => new Promise<string>((resolve) => (answer = resolve)),
    )
    render(<App />)
    await user.click(screen.getByTestId('hint-button'))
    await user.click(screen.getByTestId('resign-button'))
    await user.click(
      within(screen.getByTestId('resign-dialog')).getByRole('button', {
        name: 'Resign',
      }),
    )
    answer('g1f3')
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.getByTestId('hint-text')).toBeEmptyDOMElement()
  })

  it('discards a reply the engine was still thinking about', async () => {
    const user = userEvent.setup()
    let reply: (uci: string) => void = () => undefined
    vi.mocked(getBestMove).mockReturnValueOnce(
      new Promise<string>((resolve) => (reply = resolve)),
    )
    render(<App start={{ fen: AFTER_E4, rejected: false }} />)
    await user.click(screen.getByTestId('resign-button'))
    await user.click(
      within(screen.getByTestId('resign-dialog')).getByRole('button', {
        name: 'Resign',
      }),
    )
    expect(screen.getByTestId('result-dialog')).toBeInTheDocument()
    reply('e7e5')
    await new Promise((r) => setTimeout(r, 20))
    expect(
      screen.getByTestId('square-e7').querySelector('[data-piece="bP"]'),
    ).not.toBeNull()
    expect(
      screen.getByTestId('square-e5').querySelector('[data-piece]'),
    ).toBeNull()
    expect(document.documentElement.dataset.lastSound).toBeUndefined()
  })
})

describe('App hint', () => {
  const user = () => userEvent.setup()
  const square = (container: HTMLElement, name: string) =>
    container.querySelector(`[data-square="${name}"]`)!
  const arrows = (container: HTMLElement) =>
    container.querySelectorAll('svg path[marker-end]')

  it('shows the hint as text and an arrow, at full strength', async () => {
    vi.mocked(getHintMove).mockResolvedValue('g1f3')
    const { container } = render(<App />)
    expect(screen.getByTestId('hint-button').tagName).toBe('BUTTON')
    expect(screen.getByTestId('hint-text')).toHaveAttribute('role', 'status')
    expect(screen.getByTestId('hint-text')).toBeEmptyDOMElement()
    await user().click(screen.getByTestId('hint-button'))
    await waitFor(() =>
      expect(screen.getByTestId('hint-text')).toHaveTextContent(
        'Hint: knight from g1 to f3',
      ),
    )
    expect(getHintMove).toHaveBeenCalledWith(START_FEN)
    expect(getBestMove).not.toHaveBeenCalled()
    expect(arrows(container).length).toBeGreaterThan(0)
  })

  it('is busy and cannot be pressed again while the hint is worked out', async () => {
    const u = user()
    render(<App />)
    const button = screen.getByTestId('hint-button')
    await u.click(button)
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toHaveTextContent('Thinking…')
    await u.click(button)
    expect(getHintMove).toHaveBeenCalledTimes(1)
  })

  it('clears on any move and drops a hint that arrives after the move', async () => {
    const u = user()
    let answer: (uci: string) => void = () => undefined
    vi.mocked(getHintMove).mockImplementation(
      () => new Promise<string>((resolve) => (answer = resolve)),
    )
    const { container } = render(<App />)
    await u.click(screen.getByTestId('hint-button'))
    await u.click(square(container, 'd2'))
    await u.click(square(container, 'd4'))
    answer('g1f3')
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.getByTestId('hint-text')).toBeEmptyDOMElement()
    expect(arrows(container)).toHaveLength(0)
    expect(screen.getByTestId('hint-button')).toHaveAttribute(
      'aria-busy',
      'false',
    )
  })

  it('clears when the player moves after a hint is shown', async () => {
    const u = user()
    vi.mocked(getHintMove).mockResolvedValue('g1f3')
    const { container } = render(<App />)
    await u.click(screen.getByTestId('hint-button'))
    await waitFor(() =>
      expect(screen.getByTestId('hint-text')).toHaveTextContent('Hint:'),
    )
    await u.click(square(container, 'g1'))
    await u.click(square(container, 'f3'))
    expect(screen.getByTestId('hint-text')).toBeEmptyDOMElement()
    expect(arrows(container)).toHaveLength(0)
  })

  it('is disabled while the engine is replying', async () => {
    vi.mocked(getBestMove).mockImplementation(
      () => new Promise(() => undefined),
    )
    const u = user()
    const { container } = render(<App />)
    await u.click(square(container, 'e2'))
    await u.click(square(container, 'e4'))
    await waitFor(() =>
      expect(screen.getByTestId('hint-button')).toBeDisabled(),
    )
  })

  it('says no hint is available when the engine cannot answer', async () => {
    vi.mocked(getHintMove).mockRejectedValue(new Error('No legal move'))
    const { container } = render(<App />)
    await user().click(screen.getByTestId('hint-button'))
    await waitFor(() =>
      expect(screen.getByTestId('hint-text')).toHaveTextContent(
        'No hint available',
      ),
    )
    expect(arrows(container)).toHaveLength(0)
    expect(screen.getByTestId('hint-button')).toBeEnabled()
    expect(screen.getByTestId('hint-button')).toHaveAttribute(
      'aria-busy',
      'false',
    )
  })
})
