import { Board } from './components/Board'
import { useEffect, useRef, useState } from 'react'
import { playMove, sideToMove, tryUciMove } from './game/moves'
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
import { START_FEN } from './game/position'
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
  const [fen, setFen] = useState(START_FEN)
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null,
  )

  const [thinking, setThinking] = useState(false)
  const [engineSilent, setEngineSilent] = useState(false)
  const thinkingRef = useRef(false)

  // The player is White and the engine answers as Black. When the engine
  // cannot reply, the player moves Black's pieces too so the game is not stuck.
  const canMove = !thinking && (sideToMove(fen) === 'w' || engineSilent)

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
      const reply = tryUciMove(position, uci)
      if (reply === null) throw new Error('Engine sent an illegal move')
      setFen(reply)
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
