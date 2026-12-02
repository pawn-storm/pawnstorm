import { Chess, DEFAULT_POSITION, validateFen } from 'chess.js'

export const START_FEN = DEFAULT_POSITION

export type StartPosition = {
  fen: string
  /** True when the link had a `fen` parameter that could not be used. */
  rejected: boolean
}

function isUsable(fen: string): boolean {
  if (!validateFen(fen).ok) return false
  try {
    const game = new Chess(fen)
    // validateFen lets through a position where the side not to move is
    // already in check, which no legal game can reach.
    const waiting = game.turn() === 'w' ? 'b' : 'w'
    const [king] = game.findPiece({ type: 'k', color: waiting })
    return !game.isAttacked(king, game.turn())
  } catch {
    return false
  }
}

/** The position a link asks for: `?fen=<FEN>`, or the normal start. */
export function startPositionFromSearch(search: string): StartPosition {
  const fen = new URLSearchParams(search).get('fen')
  if (fen === null) return { fen: START_FEN, rejected: false }
  if (isUsable(fen)) return { fen, rejected: false }
  return { fen: START_FEN, rejected: true }
}
