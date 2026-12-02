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

/** True when the square holds a piece of the side to move. */
export function canSelect(fen: string, square: string): boolean {
  const game = new Chess(fen)
  return game.get(square as Square)?.color === game.turn()
}

export type Destination = { square: string; capture: boolean }

/** Squares the piece on `square` can legally move to, for the side to move. */
export function legalDestinations(fen: string, square: string): Destination[] {
  const game = new Chess(fen)
  return game
    .moves({ square: square as Square, verbose: true })
    .map((move) => ({ square: move.to, capture: move.captured !== undefined }))
}

/** The square of the king of the side to move when it is in check, else null. */
export function checkedKingSquare(fen: string): string | null {
  const game = new Chess(fen)
  if (!game.inCheck()) return null
  const king = game
    .board()
    .flat()
    .find((p) => p?.type === 'k' && p.color === game.turn())
  return king?.square ?? null
}
