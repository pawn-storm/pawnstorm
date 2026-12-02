import type { PlayedMove } from './moves'
import { START_FEN } from './position'

/** The position after `count` moves of the game. */
export function positionAfter(moves: PlayedMove[], count: number): string {
  return count <= 0 ? START_FEN : moves[count - 1].fen
}

/** The move list in rows of one full move: `1. e4 e5`. Black is absent on an unfinished row. */
export type MoveRow = {
  number: number
  white: { san: string; ply: number }
  black?: { san: string; ply: number }
}

export function moveRows(moves: PlayedMove[]): MoveRow[] {
  const rows: MoveRow[] = []
  moves.forEach((move, i) => {
    const entry = { san: move.san, ply: i + 1 }
    if (i % 2 === 0) rows.push({ number: i / 2 + 1, white: entry })
    else rows[rows.length - 1].black = entry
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
