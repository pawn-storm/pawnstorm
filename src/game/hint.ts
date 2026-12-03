import { Chess } from 'chess.js'
import type { Square } from 'chess.js'

const PIECE_NAMES = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

/**
 * Words for a UCI move in the position, for example "Hint: knight from g1 to
 * f3". Null when the move is not legal there.
 */
export function hintText(fen: string, uci: string): string | null {
  const from = uci.slice(0, 2)
  const to = uci.slice(2, 4)
  const promotion = uci.slice(4)
  const game = new Chess(fen)
  const piece = game.get(from as Square)
  if (!piece) return null
  try {
    game.move({ from, to, promotion: promotion || undefined })
  } catch {
    return null
  }
  const name = PIECE_NAMES[piece.type]
  const promoted = promotion
    ? ` promoting to ${PIECE_NAMES[promotion as keyof typeof PIECE_NAMES]}`
    : ''
  return `Hint: ${name} from ${from} to ${to}${promoted}`
}
