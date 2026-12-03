import { Chess } from 'chess.js'
import type { Square } from 'chess.js'

/**
 * Plays from -> to on the position and returns the new FEN, or null when the
 * move is illegal. Promotion moves are refused: use playMove with a piece.
 */
export function tryMove(fen: string, from: string, to: string): string | null {
  return playMove(fen, from, to)?.fen ?? null
}

export type PlayedMove = {
  from: string
  to: string
  /** Standard algebraic notation, with + for check and # for mate. */
  san: string
  /** The position after the move. */
  fen: string
  capture: boolean
}

/** Like tryMove, but also says what was played (notation, capture, en passant included). */
export function playMove(
  fen: string,
  from: string,
  to: string,
  promotion?: string,
): PlayedMove | null {
  const game = new Chess(fen)
  try {
    const move = game.move({ from, to, promotion })
    return {
      from,
      to,
      san: move.san,
      fen: game.fen(),
      capture: move.isCapture() || move.isEnPassant(),
    }
  } catch {
    return null
  }
}

/**
 * Plays a move in UCI notation (for example `e7e5` or `e7e8q`) and returns the
 * new FEN, or null when the move is illegal.
 */
export function tryUciMove(fen: string, uci: string): string | null {
  return playUciMove(fen, uci)?.fen ?? null
}

/** Like tryUciMove, but returns the full move played. */
export function playUciMove(fen: string, uci: string): PlayedMove | null {
  return playMove(
    fen,
    uci.slice(0, 2),
    uci.slice(2, 4),
    uci.slice(4) || undefined,
  )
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

/** True when from -> to is a pawn reaching the last rank, so a piece must be chosen. */
export function isPromotion(fen: string, from: string, to: string): boolean {
  const game = new Chess(fen)
  return game
    .moves({ square: from as Square, verbose: true })
    .some((move) => move.to === to && move.promotion !== undefined)
}
