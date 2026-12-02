import { Chess } from 'chess.js'
import type { Square } from 'chess.js'

/**
 * Plays from -> to on the position and returns the new FEN, or null when the
 * move is illegal. Promotion moves are refused until the promotion story.
 */
export function tryMove(fen: string, from: string, to: string): string | null {
  return playMove(fen, from, to)?.fen ?? null
}

/** Like tryMove, but also says whether the move captured (en passant included). */
export function playMove(
  fen: string,
  from: string,
  to: string,
): { fen: string; capture: boolean } | null {
  const game = new Chess(fen)
  try {
    const move = game.move({ from, to })
    return { fen: game.fen(), capture: move.isCapture() || move.isEnPassant() }
  } catch {
    return null
  }
}

/**
 * Plays a move in UCI notation (for example `e7e5` or `e7e8q`) and returns the
 * new FEN, or null when the move is illegal.
 */
export function tryUciMove(fen: string, uci: string): string | null {
  const game = new Chess(fen)
  try {
    game.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.slice(4) || undefined,
    })
  } catch {
    return null
  }
  return game.fen()
}

/** The side to move in the position: 'w' or 'b'. */
export function sideToMove(fen: string): 'w' | 'b' {
  return new Chess(fen).turn()
}

/** True when the square holds a piece of the side to move. */
export function canSelect(fen: string, square: string): boolean {
  const game = new Chess(fen)
  return game.get(square as Square)?.color === game.turn()
}
