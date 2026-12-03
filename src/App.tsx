import { Board } from './components/Board'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isPromotion, playMove, playUciMove, sideToMove } from './game/moves'
import type { PlayedMove } from './game/moves'
import { hintText } from './game/hint'
import { movesAfterTakeBack, positionAfter } from './game/history'
import { PromotionPicker } from './components/PromotionPicker'
import type { PromotionPiece } from './components/PromotionPicker'
import { MoveList } from './components/MoveList'
import { ResultDialog } from './components/ResultDialog'
import { ConfirmDialog } from './components/ConfirmDialog'
import { gameResult, resultText, type GameResult } from './game/result'
import { ThemeToggle } from './components/ThemeToggle'
import { MuteToggle } from './components/MuteToggle'
import { playSound } from './sound/sound'
import { useMuted } from './sound/useMuted'
import {
  exposeEngineTestHook,
  getBestMove,
  getHintMove,
  getEngine,
  stopSearch,
  useEngineStatus,
  DEFAULT_LEVEL,
  LEVELS,
  LEVEL_NAMES,
} from './engine'
import {
  START_FEN,
  startPositionFromSearch,
  type StartPosition,
} from './game/position'
import { useTheme } from './theme/useTheme'

const STATUS_TEXT = {
  loading: 'Engine loading…',
  ready: 'Engine ready',
  unavailable: 'Engine unavailable',
}

// The link is read once, when the page loads.
const linkedStart = startPositionFromSearch(window.location.search)

export default function App({
  start: linkedPosition = linkedStart,
}: {
  start?: StartPosition
}) {
  // New game leaves the linked position for the normal start.
  const [start, setStart] = useState(linkedPosition)
  const engineStatus = useEngineStatus()

  // Effects run after the board has rendered, so the engine never delays it.
  useEffect(() => {
    exposeEngineTestHook()
    getEngine()
      .start()
      .catch(() => undefined)
  }, [])

  const [level, setLevel] = useState(DEFAULT_LEVEL)
  function chooseLevel(next: number) {
    setLevel(next)
    getEngine().setLevel(next)
  }

  const [theme, toggleTheme] = useTheme()
  const [muted, toggleMuted] = useMuted()
  // The game is its move history; the live position is that of the last move.
  const [moves, setMoves] = useState<PlayedMove[]>([])
  // The number of moves in the position on show; null follows the live game.
  const [viewing, setViewing] = useState<number | null>(null)
  const fen = positionAfter(moves, moves.length, start.fen)
  const shown = viewing ?? moves.length
  const shownMove = shown > 0 ? moves[shown - 1] : null

  // Repetition counts the whole game, so the result comes from the moves.
  const [resigned, setResigned] = useState(false)
  const result: GameResult | null = resigned
    ? { kind: 'resignation' }
    : gameResult(start.fen, moves)
  const [confirmingResign, setConfirmingResign] = useState(false)
  const [resultClosed, setResultClosed] = useState(false)
  const closeResult = useCallback(() => setResultClosed(true), [])

  const [thinking, setThinking] = useState(false)
  const [engineSilent, setEngineSilent] = useState(false)
  const thinkingRef = useRef(false)
  // Counts the games and take-backs; an engine reply asked for an earlier
  // count is stale and dropped.
  const epochRef = useRef(0)
  const mutedRef = useRef(muted)
  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  // The player is White and the engine answers as Black. When the engine
  // cannot reply, the player moves Black's pieces too so the game is not stuck.
  const canMove =
    result === null &&
    viewing === null &&
    !thinking &&
    (sideToMove(fen) === 'w' || engineSilent)

  // A link may start with Black to move; the engine then plays first.
  useEffect(() => {
    if (
      sideToMove(start.fen) === 'b' &&
      !thinkingRef.current &&
      gameResult(start.fen, []) === null
    ) {
      void replyWithEngine(start.fen)
    }
    // Only on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A hint belongs to the position it was asked for; it shows only while that
  // position is on the board. `uci` is null when the engine had no move.
  const [hint, setHint] = useState<{ fen: string; uci: string | null } | null>(
    null,
  )
  const [hintPending, setHintPending] = useState<string | null>(null)
  const fenRef = useRef(fen)
  useEffect(() => {
    fenRef.current = fen
  }, [fen])
  const hintHere =
    hint?.fen === fen && viewing === null && result === null ? hint : null
  const hintMessage = hintHere
    ? ((hintHere.uci && hintText(fen, hintHere.uci)) ?? 'No hint available')
    : ''
  const hintArrow =
    hintHere?.uci && hintText(fen, hintHere.uci)
      ? { from: hintHere.uci.slice(0, 2), to: hintHere.uci.slice(2, 4) }
      : null
  const hintBusy = hintPending === fen

  async function askForHint() {
    if (!canMove || hintBusy) return
    const asked = fen
    setHint(null)
    setHintPending(asked)
    let uci: string | null = null
    try {
      uci = await getHintMove(asked)
    } catch {
      // No hint available.
    }
    setHintPending((pending) => (pending === asked ? null : pending))
    // The player may have moved meanwhile: the answer is then dropped.
    if (fenRef.current === asked) setHint({ fen: asked, uci })
  }

  // A pawn move to the last rank waits here until a piece is chosen.
  const [pending, setPending] = useState<{ from: string; to: string } | null>(
    null,
  )

  function handleMove(from: string, to: string) {
    if (thinkingRef.current || !canMove) return false
    if (isPromotion(fen, from, to)) {
      setPending({ from, to })
      return false
    }
    return play(from, to)
  }

  function choosePiece(piece: PromotionPiece) {
    if (pending && canMove) play(pending.from, pending.to, piece)
    setPending(null)
  }

  function play(from: string, to: string, promotion?: string) {
    const move = playMove(fen, from, to, promotion)
    if (move === null) return false
    setMoves((played) => [...played, move])
    playSound(move.capture ? 'capture' : 'move', muted)
    if (
      sideToMove(move.fen) === 'b' &&
      gameResult(start.fen, [...moves, move]) === null
    ) {
      void replyWithEngine(move.fen)
    }
    return true
  }

  function resign() {
    epochRef.current += 1
    setConfirmingResign(false)
    setPending(null)
    setResigned(true)
    thinkingRef.current = false
    setThinking(false)
  }

  async function replyWithEngine(position: string) {
    const epoch = epochRef.current
    const stale = () => epoch !== epochRef.current
    thinkingRef.current = true
    setThinking(true)
    setEngineSilent(false)
    try {
      const uci = await getBestMove(position)
      if (stale()) return
      const reply = playUciMove(position, uci)
      if (reply === null) throw new Error('Engine sent an illegal move')
      setMoves((played) => [...played, reply])
      playSound(reply.capture ? 'capture' : 'move', mutedRef.current)
    } catch {
      if (!stale()) setEngineSilent(true)
    } finally {
      if (!stale()) {
        thinkingRef.current = false
        setThinking(false)
      }
    }
  }

  // Both buttons end whatever the engine is working on and leave the review.
  function discardEngineReply() {
    epochRef.current += 1
    thinkingRef.current = false
    setThinking(false)
    setViewing(null)
    setPending(null)
    setHint(null)
    setHintPending(null)
    setResigned(false)
    setResultClosed(false)
    stopSearch()
  }

  function newGame() {
    discardEngineReply()
    setStart({ fen: START_FEN, rejected: false })
    setMoves([])
    setEngineSilent(false)
  }

  const canTakeBack =
    moves.length > movesAfterTakeBack(moves, start.fen, engineSilent)

  function takeBack() {
    if (!canTakeBack) return
    discardEngineReply()
    const keep = movesAfterTakeBack(moves, start.fen, engineSilent)
    setMoves(moves.slice(0, keep))
    if (sideToMove(positionAfter(moves, keep, start.fen)) === 'w') {
      setEngineSilent(false)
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
          <button
            type="button"
            className="header-button"
            data-testid="new-game-button"
            onClick={newGame}
          >
            New game
          </button>
          <button
            type="button"
            className="header-button"
            data-testid="take-back-button"
            disabled={!canTakeBack}
            onClick={takeBack}
          >
            Take back
          </button>
          <button
            type="button"
            className="header-button"
            data-testid="resign-button"
            disabled={result !== null}
            onClick={() => setConfirmingResign(true)}
          >
            Resign
          </button>
          <button
            type="button"
            className="header-button hint-button"
            data-testid="hint-button"
            disabled={!canMove}
            aria-disabled={!canMove || hintBusy}
            aria-busy={hintBusy}
            onClick={() => void askForHint()}
          >
            {hintBusy ? 'Thinking…' : 'Hint'}
          </button>
          <label className="level-control">
            Engine level{' '}
            <select
              data-testid="engine-level"
              value={level}
              onChange={(event) => chooseLevel(Number(event.target.value))}
            >
              {Object.keys(LEVELS).map((n) => (
                <option key={n} value={n}>
                  {LEVEL_NAMES[Number(n)]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>
      {start.rejected && (
        <p role="status" className="fen-message" data-testid="fen-message">
          The position in the link could not be used, so this is a new game.
        </p>
      )}
      <main className="app-main">
        <div className="play-area">
          <div className="board-column">
            <Board
              fen={positionAfter(moves, shown, start.fen)}
              theme={theme}
              lastMove={shownMove}
              arrow={hintArrow}
              onMove={handleMove}
              interactive={canMove}
            >
              {pending && canMove && (
                <PromotionPicker
                  square={pending.to}
                  onChoose={choosePiece}
                  onCancel={() => setPending(null)}
                />
              )}
            </Board>
            {/* The status region stays mounted and keeps its height, so only
                its content changes: no layout shift, one announcement. */}
            <div
              className="engine-thinking-slot"
              role="status"
              data-testid="engine-thinking-status"
            >
              {thinking && (
                <>
                  <span className="visually-hidden">Engine is thinking</span>
                  <span
                    className="engine-thinking"
                    data-testid="engine-thinking"
                    aria-hidden="true"
                  >
                    Thinking…
                  </span>
                </>
              )}
            </div>
            <div className="hint-slot" role="status" data-testid="hint-text">
              {hintMessage}
            </div>
          </div>
          <MoveList
            moves={moves}
            startFen={start.fen}
            shown={shown}
            onShow={(count) => setViewing(count >= moves.length ? null : count)}
          />
        </div>
        {engineSilent && result === null && (
          <p role="alert" data-testid="engine-message">
            The engine cannot reply.
          </p>
        )}
      </main>
      {confirmingResign && result === null && (
        <ConfirmDialog
          title="Resign this game?"
          confirmLabel="Resign"
          onConfirm={resign}
          onCancel={() => setConfirmingResign(false)}
        />
      )}
      {result && !resultClosed && (
        <ResultDialog
          text={resultText(result)}
          onClose={closeResult}
          onNewGame={newGame}
          onTakeBack={takeBack}
          canTakeBack={canTakeBack}
        />
      )}
      {result && resultClosed && (
        <p className="game-result" data-testid="game-result">
          {resultText(result)}
        </p>
      )}
      <footer className="app-footer">
        <a href="https://github.com/pawn-storm/pawnstorm">Source on GitHub</a> ·
        GPL-3.0 ·{' '}
        <span data-testid="engine-status">{STATUS_TEXT[engineStatus]}</span> ·{' '}
        <span data-testid="engine-level-label">level {level}</span> ·{' '}
        <span data-testid="app-version">v{__APP_VERSION__}</span>
      </footer>
    </div>
  )
}
