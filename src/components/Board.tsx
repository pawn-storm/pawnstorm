import { Chessboard } from 'react-chessboard'
import { BOARD_COLORS, type Theme } from '../theme/theme'

type BoardProps = {
  fen: string
  orientation?: 'white' | 'black'
  theme: Theme
}

export function Board({ fen, orientation = 'white', theme }: BoardProps) {
  const colors = BOARD_COLORS[theme]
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
          allowDragging: false,
          lightSquareStyle: { backgroundColor: colors.lightSquare },
          darkSquareStyle: { backgroundColor: colors.darkSquare },
          lightSquareNotationStyle: { color: colors.onLightSquare },
          darkSquareNotationStyle: { color: colors.onDarkSquare },
        }}
      />
    </div>
  )
}
