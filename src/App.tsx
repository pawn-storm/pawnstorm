import { Board } from './components/Board'
import { useEffect, useRef, useState } from 'react'
import { playMove, playUciMove, sideToMove } from './game/moves'
import type { PlayedMove } from './game/moves'
import { positionAfter } from './game/history'
import { MoveList } from './components/MoveList'
import { ThemeToggle } from './components/ThemeToggle'
import { MuteToggle } from './components/MuteToggle'
import { playSound } from './sound/sound'
import { useMuted } from './sound/useMuted'
import {
  exposeEngineTestHook,
  getBestMove,
  getEngine,
  useEngineStatus,
} from './engine'
import { useTheme } from './theme/useTheme'

const STATUS_TEXT = {
  loading: 'Engine loading…',
  ready: 'Engine ready',
  unavailable: 'Engine unavailable',
}

export default function App() {
  const engineStatus = useEngineStatus()

  // Effects run after the board has rendered, so the engine never delays it.
  useEffect(() => {
    exposeEngineTestHook()
    getEngine()
      .start()
      .catch(() => undefined)
  }, [])

  const [theme, toggleTheme] = useTheme()
  const [muted, toggleMuted] = useMuted()
  // The game is its move history; the live position is that of the last move.
  const [moves, setMoves] = useState<PlayedMove[]>([])
  // The number of moves in the position on show; null follows the live game.
  const [viewing, setViewing] = useState<number | null>(null)
  const fen = positionAfter(moves, moves.length)
  const shown = viewing ?? moves.length
  const shownMove = shown > 0 ? moves[shown - 1] : null

  const [thinking, setThinking] = useState(false)
  const [engineSilent, setEngineSilent] = useState(false)
  const thinkingRef = useRef(false)

  // The player is White and the engine answers as Black. When the engine
  // cannot reply, the player moves Black's pieces too so the game is not stuck.
  const canMove =
    viewing === null && !thinking && (sideToMove(fen) === 'w' || engineSilent)

  function handleMove(from: string, to: string) {
    if (thinkingRef.current || !canMove) return false
    const result = playMove(fen, from, to)
    if (result === null) return false
    setMoves((played) => [...played, result])
    playSound(result.capture ? 'capture' : 'move', muted)
    if (sideToMove(result.fen) === 'b') void replyWithEngine(result.fen)
    return true
  }

  async function replyWithEngine(position: string) {
    thinkingRef.current = true
    setThinking(true)
    setEngineSilent(false)
    try {
      const uci = await getBestMove(position)
      const reply = playUciMove(position, uci)
      if (reply === null) throw new Error('Engine sent an illegal move')
      setMoves((played) => [...played, reply])
    } catch {
      setEngineSilent(true)
    } finally {
      thinkingRef.current = false
      setThinking(false)
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Pawnstorm</h1>
        <p className="tagline">
          Play chess against an engine, right in your browser.
        </p>
        <div className="header-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <MuteToggle muted={muted} onToggle={toggleMuted} />
        </div>
      </header>
      <main className="app-main">
        <div className="play-area">
          <Board
            fen={positionAfter(moves, shown)}
            theme={theme}
            lastMove={shownMove}
            onMove={handleMove}
            interactive={canMove}
          />
          <MoveList
            moves={moves}
            shown={shown}
            onShow={(count) => setViewing(count >= moves.length ? null : count)}
          />
        </div>
        {engineSilent && (
          <p role="alert" data-testid="engine-message">
            The engine cannot reply.
          </p>
        )}
      </main>
      <footer className="app-footer">
        <a href="https://github.com/pawn-storm/pawnstorm">Source on GitHub</a> ·
        GPL-3.0 ·{' '}
        <span data-testid="engine-status">{STATUS_TEXT[engineStatus]}</span> ·{' '}
        <span data-testid="app-version">v{__APP_VERSION__}</span>
      </footer>
    </div>
  )
}
