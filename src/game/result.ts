import { Chess } from 'chess.js'
import type { PlayedMove } from './moves'

export type DrawReason =
  | 'stalemate'
  | 'threefold repetition'
  | 'fifty-move rule'
  | 'insufficient material'

export type GameResult =
  | { kind: 'checkmate'; winner: 'w' | 'b' }
  | { kind: 'draw'; reason: DrawReason }
  | { kind: 'resignation' }

/**
 * The result of the game that began at `startFen` and went through `moves`,
 * or null while it is still being played. Repetition needs the moves, so the
 * game is replayed rather than judged from the last position alone.
 */
export function gameResult(
  startFen: string,
  moves: PlayedMove[],
): GameResult | null {
  const game = new Chess(startFen)
  for (const move of moves) game.move(move.san)
  if (game.isCheckmate()) {
    return { kind: 'checkmate', winner: game.turn() === 'w' ? 'b' : 'w' }
  }
  if (game.isStalemate()) return { kind: 'draw', reason: 'stalemate' }
  if (game.isInsufficientMaterial()) {
    return { kind: 'draw', reason: 'insufficient material' }
  }
  if (game.isThreefoldRepetition()) {
    return { kind: 'draw', reason: 'threefold repetition' }
  }
  if (game.isDrawByFiftyMoves()) {
    return { kind: 'draw', reason: 'fifty-move rule' }
  }
  return null
}

/** One line for the player, who is White. */
export function resultText(result: GameResult): string {
  if (result.kind === 'resignation') return 'You resigned. The engine wins.'
  if (result.kind === 'checkmate') {
    return result.winner === 'w'
      ? 'Checkmate. You win.'
      : 'Checkmate. The engine wins.'
  }
  return `Draw by ${result.reason}.`
}
