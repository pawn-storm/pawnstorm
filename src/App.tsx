import { Board } from './components/Board'
import { ThemeToggle } from './components/ThemeToggle'
import { START_FEN } from './game/position'
import { useTheme } from './theme/useTheme'

export default function App() {
  const [theme, toggleTheme] = useTheme()
  return (
    <div className="app">
      <header className="app-header">
        <h1>Pawnstorm</h1>
        <p className="tagline">
          Play chess against an engine, right in your browser.
        </p>
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </header>
      <main className="app-main">
        <Board fen={START_FEN} theme={theme} />
      </main>
      <footer className="app-footer">
        <a href="https://github.com/pawn-storm/pawnstorm">Source on GitHub</a> ·
        GPL-3.0 · <span data-testid="app-version">v{__APP_VERSION__}</span>
      </footer>
    </div>
  )
}
