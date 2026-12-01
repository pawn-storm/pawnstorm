import { useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { canSelect } from '../game/moves'
import { BOARD_COLORS, type Theme } from '../theme/theme'

type BoardProps = {
  fen: string
  orientation?: 'white' | 'black'
  theme: Theme
  /** Returns true when the move was legal and has been applied. */
  onMove?: (from: string, to: string) => boolean
}

export function Board({
  fen,
  orientation = 'white',
  theme,
  onMove,
}: BoardProps) {
  const colors = BOARD_COLORS[theme]
  const [selected, setSelected] = useState<string | null>(null)

  function handleSquareClick(square: string) {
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
          allowDragging: true,
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            setSelected(null)
            return (
              targetSquare !== null && !!onMove?.(sourceSquare, targetSquare)
            )
          },
          onSquareClick: ({ square }) => handleSquareClick(square),
          lightSquareStyle: { backgroundColor: colors.lightSquare },
          darkSquareStyle: { backgroundColor: colors.darkSquare },
          lightSquareNotationStyle: { color: colors.onLightSquare },
          darkSquareNotationStyle: { color: colors.onDarkSquare },
        }}
      />
    </div>
  )
}
