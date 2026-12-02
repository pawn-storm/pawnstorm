import { useEffect } from 'react'
import { Board } from './components/Board'
import { useState } from 'react'
import { playMove } from './game/moves'
import { ThemeToggle } from './components/ThemeToggle'
import { MuteToggle } from './components/MuteToggle'
import { playSound } from './sound/sound'
import { useMuted } from './sound/useMuted'
import { exposeEngineTestHook, getEngine, useEngineStatus } from './engine'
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

  function handleMove(from: string, to: string) {
    const result = playMove(fen, from, to)
    if (result === null) return false
    setFen(result.fen)
    playSound(result.capture ? 'capture' : 'move', muted)
    setLastMove({ from, to })
    return true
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
        />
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
