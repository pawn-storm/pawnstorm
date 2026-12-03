import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Chessboard } from 'react-chessboard'
import { canSelect, checkedKingSquare, legalDestinations } from '../game/moves'
import { BOARD_COLORS, type Theme } from '../theme/theme'

/** Opaque enough to show on both light and dark squares in either theme. */
const ARROW_COLOR = 'rgba(0, 100, 210, 0.85)'

type BoardProps = {
  fen: string
  orientation?: 'white' | 'black'
  theme: Theme
  /** The squares of the move just played, kept highlighted. */
  lastMove?: { from: string; to: string } | null
  /** Returns true when the move was legal and has been applied. */
  onMove?: (from: string, to: string) => boolean
  /** An arrow drawn from one square to another, for example a hint. */
  arrow?: { from: string; to: string } | null
  /** When false nothing can be selected or dragged. */
  interactive?: boolean
  /** Laid over the board, for example the promotion picker. */
  children?: ReactNode
}

export function Board({
  fen,
  orientation = 'white',
  theme,
  lastMove = null,
  arrow = null,
  onMove,
  interactive = true,
  children,
}: BoardProps) {
  const colors = BOARD_COLORS[theme]
  const [selected, setSelected] = useState<string | null>(null)

  const destinations = useMemo(
    () =>
      new Map(
        selected
          ? legalDestinations(fen, selected).map((d) => [d.square, d])
          : [],
      ),
    [fen, selected],
  )
  const checkSquare = useMemo(() => checkedKingSquare(fen), [fen])

  function handleSquareClick(square: string) {
    if (!interactive) return
    if (selected === null) {
      if (canSelect(fen, square)) setSelected(square)
      return
    }
    if (square !== selected) onMove?.(selected, square)
    setSelected(null)
  }

  return (
    <div
      className="board"
      data-testid="board"
      role="region"
      aria-label="Chess board"
    >
      <Chessboard
        options={{
          id: 'main-board',
          position: fen,
          boardOrientation: orientation,
          allowDragging: interactive,
          arrows: arrow
            ? [
                {
                  startSquare: arrow.from,
                  endSquare: arrow.to,
                  color: ARROW_COLOR,
                },
              ]
            : [],
          allowDrawingArrows: false,
          clearArrowsOnPositionChange: false,
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            setSelected(null)
            return (
              targetSquare !== null && !!onMove?.(sourceSquare, targetSquare)
            )
          },
          onPieceDrag: ({ square }) => {
            if (square !== null && canSelect(fen, square)) setSelected(square)
          },
          onPieceDragCancel: () => setSelected(null),
          squareRenderer: ({ square, children }) => {
            const destination = destinations.get(square)
            return (
              <div
                className="square"
                data-testid={`square-${square}`}
                data-selected={square === selected || undefined}
                data-legal-move={destination ? 'true' : undefined}
                data-capture={destination?.capture || undefined}
                data-last-move={
                  square === lastMove?.from || square === lastMove?.to
                    ? 'true'
                    : undefined
                }
                data-check={square === checkSquare || undefined}
              >
                {children}
              </div>
            )
          },
          onSquareClick: ({ square }) => handleSquareClick(square),
          lightSquareStyle: { backgroundColor: colors.lightSquare },
          darkSquareStyle: { backgroundColor: colors.darkSquare },
          lightSquareNotationStyle: { color: colors.onLightSquare },
          darkSquareNotationStyle: { color: colors.onDarkSquare },
        }}
      />
      {children}
    </div>
  )
}
