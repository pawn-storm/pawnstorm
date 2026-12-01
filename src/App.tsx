import { Board } from './components/Board'
import { useState } from 'react'
import { tryMove } from './game/moves'
import { START_FEN } from './game/position'

export default function App() {
  const [fen, setFen] = useState(START_FEN)

  function handleMove(from: string, to: string) {
    const next = tryMove(fen, from, to)
    if (next === null) return false
    setFen(next)
    return true
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Pawnstorm</h1>
        <p className="tagline">
          Play chess against an engine, right in your browser.
        </p>
      </header>
      <main className="app-main">
        <Board fen={fen} onMove={handleMove} />
      </main>
      <footer className="app-footer">
        <a href="https://github.com/pawn-storm/pawnstorm">Source on GitHub</a> ·
        GPL-3.0 · <span data-testid="app-version">v{__APP_VERSION__}</span>
      </footer>
    </div>
  )
}
