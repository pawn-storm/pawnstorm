import type { PlayedMove } from './moves'
import { START_FEN } from './position'

/** The position after `count` moves of the game, which began at `startFen`. */
export function positionAfter(
  moves: PlayedMove[],
  count: number,
  startFen = START_FEN,
): string {
  return count <= 0 ? startFen : moves[count - 1].fen
}

/**
 * The move list in rows of one full move: `1. e4 e5`. Black is absent on an
 * unfinished row, and White is absent on the first row of a game that began
 * with Black to move.
 */
export type MoveRow = {
  number: number
  white?: { san: string; ply: number }
  black?: { san: string; ply: number }
}

export function moveRows(moves: PlayedMove[], startFen = START_FEN): MoveRow[] {
  const [, turn, , , , fullmove] = startFen.split(' ')
  const blackFirst = turn === 'b'
  const first = Number(fullmove) || 1
  const rows: MoveRow[] = []
  moves.forEach((move, i) => {
    const entry = { san: move.san, ply: i + 1 }
    const offset = i + (blackFirst ? 1 : 0)
    if (offset % 2 === 0) {
      rows.push({ number: first + offset / 2, white: entry })
    } else if (i === 0) {
      rows.push({ number: first, black: entry })
    } else {
      rows[rows.length - 1].black = entry
    }
  })
  return rows
}

/**
 * Which position the step buttons lead to. `shown` is the number of moves in
 * the position on the board. "First" is the position after move 1.
 */
export function stepTarget(
  step: 'first' | 'previous' | 'next' | 'latest',
  shown: number,
  total: number,
): number {
  switch (step) {
    case 'first':
      return Math.min(1, total)
    case 'previous':
      return Math.max(Math.min(1, total), shown - 1)
    case 'next':
      return Math.min(total, shown + 1)
    case 'latest':
      return total
  }
}

/**
 * How many moves remain after taking back the player's last move and the
 * engine's reply. The player is White. When the engine could not reply, only
 * the last move goes.
 */
export function movesAfterTakeBack(
  moves: PlayedMove[],
  startFen = START_FEN,
  engineSilent = false,
): number {
  if (engineSilent) return Math.max(0, moves.length - 1)
  for (let i = moves.length - 1; i >= 0; i--) {
    if (positionAfter(moves, i, startFen).split(' ')[1] === 'w') return i
  }
  return moves.length
}
