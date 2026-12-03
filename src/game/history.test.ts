import { describe, expect, it } from 'vitest'
import {
  moveRows,
  movesAfterTakeBack,
  positionAfter,
  stepTarget,
} from './history'
import { playMove, playUciMove } from './moves'
import type { PlayedMove } from './moves'
import { START_FEN } from './position'

function game(...ucis: string[]): PlayedMove[] {
  const moves: PlayedMove[] = []
  for (const uci of ucis) {
    const move = playUciMove(moves.at(-1)?.fen ?? START_FEN, uci)
    if (!move) throw new Error(`illegal ${uci}`)
    moves.push(move)
  }
  return moves
}

const sans = (moves: PlayedMove[]) => moves.map((m) => m.san)

describe('notation', () => {
  it('uses standard algebraic notation', () => {
    expect(sans(game('e2e4', 'e7e5', 'g1f3', 'b8c6'))).toEqual([
      'e4',
      'e5',
      'Nf3',
      'Nc6',
    ])
  })

  it('marks captures, castling and en passant', () => {
    expect(
      sans(game('e2e4', 'd7d5', 'e4d5', 'g8f6', 'e1e2', 'f6d5')).slice(2),
    ).toEqual(['exd5', 'Nf6', 'Ke2', 'Nxd5'])
    expect(
      sans(
        game('e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1', 'g8f6'),
      ).at(-2),
    ).toBe('O-O')
    expect(sans(game('e2e4', 'g8f6', 'e4e5', 'd7d5', 'e5d6')).at(-1)).toBe(
      'exd6',
    )
  })

  it('marks check with + and mate with #', () => {
    expect(sans(game('e2e4', 'f7f5', 'd1h5')).at(-1)).toBe('Qh5+')
    expect(sans(game('f2f3', 'e7e5', 'g2g4', 'd8h4')).at(-1)).toBe('Qh4#')
  })

  it('refuses illegal moves', () => {
    expect(playMove(START_FEN, 'e2', 'e5')).toBeNull()
    expect(playUciMove(START_FEN, 'e2e5')).toBeNull()
  })
})

describe('moveRows', () => {
  it('is empty before the first move', () => {
    expect(moveRows([])).toEqual([])
  })

  it('numbers moves in pairs and leaves an unfinished row open', () => {
    const rows = moveRows(game('e2e4', 'e7e5', 'g1f3'))
    expect(rows).toEqual([
      {
        number: 1,
        white: { san: 'e4', ply: 1 },
        black: { san: 'e5', ply: 2 },
      },
      { number: 2, white: { san: 'Nf3', ply: 3 } },
    ])
  })
})

describe('a game that began with Black to move', () => {
  const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
  const first = playUciMove(AFTER_E4, 'e7e5')!
  const second = playUciMove(first.fen, 'g1f3')!

  it('starts the list with Black alone on the first row', () => {
    expect(moveRows([first, second], AFTER_E4)).toEqual([
      { number: 1, black: { san: 'e5', ply: 1 } },
      { number: 2, white: { san: 'Nf3', ply: 2 } },
    ])
  })

  it('continues the move numbers of the given position', () => {
    const fen = 'k7/4P3/8/8/8/8/8/4K3 b - - 0 7'
    expect(moveRows([playUciMove(fen, 'a8a7')!], fen)[0].number).toBe(7)
  })

  it('gives the given position for 0 moves', () => {
    expect(positionAfter([first], 0, AFTER_E4)).toBe(AFTER_E4)
  })
})

describe('positionAfter', () => {
  it('gives the start position for 0 and the position after each move', () => {
    const moves = game('e2e4', 'e7e5')
    expect(positionAfter(moves, 0)).toBe(START_FEN)
    expect(positionAfter(moves, 1)).toBe(moves[0].fen)
    expect(positionAfter(moves, 2)).toBe(moves[1].fen)
  })
})

describe('stepTarget', () => {
  it('steps between the first and the latest move', () => {
    expect(stepTarget('first', 5, 5)).toBe(1)
    expect(stepTarget('previous', 3, 5)).toBe(2)
    expect(stepTarget('previous', 1, 5)).toBe(1)
    expect(stepTarget('next', 3, 5)).toBe(4)
    expect(stepTarget('next', 5, 5)).toBe(5)
    expect(stepTarget('latest', 2, 5)).toBe(5)
  })

  it('stays on the start position when there are no moves', () => {
    expect(stepTarget('first', 0, 0)).toBe(0)
    expect(stepTarget('previous', 0, 0)).toBe(0)
    expect(stepTarget('next', 0, 0)).toBe(0)
    expect(stepTarget('latest', 0, 0)).toBe(0)
  })
})

describe('movesAfterTakeBack', () => {
  it('removes the player move and the engine reply', () => {
    const moves = game('e2e4', 'e7e5', 'g1f3', 'b8c6')
    expect(movesAfterTakeBack(moves)).toBe(2)
  })

  it('removes only the player move when the engine has not replied', () => {
    expect(movesAfterTakeBack(game('e2e4', 'e7e5', 'g1f3'))).toBe(2)
  })

  it('removes only the last move when the engine could not reply', () => {
    expect(movesAfterTakeBack(game('e2e4', 'e7e5'), START_FEN, true)).toBe(1)
  })

  it('leaves nothing to take back at the start', () => {
    expect(movesAfterTakeBack([])).toBe(0)
  })

  it('keeps an engine first move from a Black-to-move start', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1'
    const first = playUciMove(fen, 'e7e5')!
    const second = playUciMove(first.fen, 'g1f3')!
    expect(movesAfterTakeBack([first], fen)).toBe(1)
    expect(movesAfterTakeBack([first, second], fen)).toBe(1)
  })

  it('takes back a mating reply together with the move before it', () => {
    const moves = game('f2f3', 'e7e5', 'g2g4', 'd8h4')
    expect(movesAfterTakeBack(moves)).toBe(2)
  })
})
