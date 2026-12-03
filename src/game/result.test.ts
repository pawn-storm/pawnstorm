import { describe, expect, it } from 'vitest'
import { playUciMove } from './moves'
import type { PlayedMove } from './moves'
import { START_FEN } from './position'
import { gameResult, resultText } from './result'

function game(start: string, ...ucis: string[]): PlayedMove[] {
  const moves: PlayedMove[] = []
  for (const uci of ucis) {
    const move = playUciMove(moves.at(-1)?.fen ?? start, uci)
    if (!move) throw new Error(`illegal ${uci}`)
    moves.push(move)
  }
  return moves
}

describe('gameResult', () => {
  it('is null while the game goes on', () => {
    expect(gameResult(START_FEN, [])).toBeNull()
    expect(gameResult(START_FEN, game(START_FEN, 'e2e4', 'e7e5'))).toBeNull()
  })

  it('finds checkmate of Black', () => {
    const start = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
    const result = gameResult(start, game(start, 'a1a8'))
    expect(result).toEqual({ kind: 'checkmate', winner: 'w' })
    expect(resultText(result!)).toBe('Checkmate. You win.')
  })

  it('finds checkmate of White', () => {
    const start = 'r5k1/8/8/8/8/8/5PPP/6K1 b - - 0 1'
    const result = gameResult(start, game(start, 'a8a1'))
    expect(result).toEqual({ kind: 'checkmate', winner: 'b' })
    expect(resultText(result!)).toBe('Checkmate. The engine wins.')
  })

  it('finds checkmate already on the board at the start', () => {
    expect(gameResult('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1', [])).toEqual({
      kind: 'checkmate',
      winner: 'w',
    })
  })

  it('finds stalemate, also at the start', () => {
    const result = gameResult('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', [])
    expect(result).toEqual({ kind: 'draw', reason: 'stalemate' })
    expect(resultText(result!)).toBe('Draw by stalemate.')
  })

  it('finds insufficient material, also at the start', () => {
    const result = gameResult('8/8/8/4k3/8/8/8/4K3 w - - 0 1', [])
    expect(result).toEqual({ kind: 'draw', reason: 'insufficient material' })
    expect(resultText(result!)).toBe('Draw by insufficient material.')
  })

  it('finds threefold repetition from the moves played', () => {
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    const twice = game(START_FEN, ...shuffle, ...shuffle)
    const result = gameResult(START_FEN, twice)
    expect(result).toEqual({ kind: 'draw', reason: 'threefold repetition' })
    expect(resultText(result!)).toBe('Draw by threefold repetition.')
    // One cycle short: the start position has occurred only twice.
    expect(
      gameResult(START_FEN, game(START_FEN, ...shuffle, 'g1f3', 'g8f6')),
    ).toBeNull()
  })

  it('finds the fifty-move rule', () => {
    const start = '4k3/8/8/8/8/8/4P3/4K2R w K - 99 80'
    expect(gameResult(start, [])).toBeNull()
    const result = gameResult(start, game(start, 'h1h2'))
    expect(result).toEqual({ kind: 'draw', reason: 'fifty-move rule' })
    expect(resultText(result!)).toBe('Draw by fifty-move rule.')
  })

  it('prefers checkmate on the fiftieth move', () => {
    const start = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 99 80'
    expect(gameResult(start, game(start, 'a1a8'))).toEqual({
      kind: 'checkmate',
      winner: 'w',
    })
  })
})

describe('resignation', () => {
  it('tells the player they resigned and the engine wins', () => {
    expect(resultText({ kind: 'resignation' })).toBe(
      'You resigned. The engine wins.',
    )
  })
})
