import { Board } from './components/Board'
import { useEffect, useRef, useState } from 'react'
import { playMove, playUciMove, sideToMove } from './game/moves'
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
import { startPositionFromSearch, type StartPosition } from './game/position'
import { useTheme } from './theme/useTheme'

const STATUS_TEXT = {
  loading: 'Engine loading…',
  ready: 'Engine ready',
  unavailable: 'Engine unavailable',
}

// The link is read once, when the page loads.
const linkedStart = startPositionFromSearch(window.location.search)

export default function App({
  start = linkedStart,
}: {
  start?: StartPosition
}) {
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
  const [fen, setFen] = useState(start.fen)
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null,
  )

  const [thinking, setThinking] = useState(false)
  const [engineSilent, setEngineSilent] = useState(false)
  const thinkingRef = useRef(false)
  const mutedRef = useRef(muted)
  mutedRef.current = muted

  // The player is White and the engine answers as Black. When the engine
  // cannot reply, the player moves Black's pieces too so the game is not stuck.
  const canMove = !thinking && (sideToMove(fen) === 'w' || engineSilent)

  // A link may start with Black to move; the engine then plays first.
  useEffect(() => {
    if (sideToMove(start.fen) === 'b' && !thinkingRef.current) {
      void replyWithEngine(start.fen)
    }
    // Only on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleMove(from: string, to: string) {
    if (thinkingRef.current || !canMove) return false
    const result = playMove(fen, from, to)
    if (result === null) return false
    setFen(result.fen)
    playSound(result.capture ? 'capture' : 'move', muted)
    setLastMove({ from, to })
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
      setFen(reply.fen)
      playSound(reply.capture ? 'capture' : 'move', mutedRef.current)
      setLastMove({ from: uci.slice(0, 2), to: uci.slice(2, 4) })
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
      {start.rejected && (
        <p role="status" className="fen-message" data-testid="fen-message">
          The position in the link could not be used, so this is a new game.
        </p>
      )}
      <main className="app-main">
        <Board
          fen={fen}
          theme={theme}
          lastMove={lastMove}
          onMove={handleMove}
          interactive={canMove}
        />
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
