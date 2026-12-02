import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { START_FEN, startPositionFromSearch } from './position'

describe('START_FEN', () => {
  it('is the standard starting position with white to move', () => {
    const game = new Chess(START_FEN)
    expect(game.turn()).toBe('w')
    expect(game.moves()).toHaveLength(20)
  })
})

describe('startPositionFromSearch', () => {
  const ENDING = 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1'
  const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'

  it('uses the normal start without a fen parameter', () => {
    expect(startPositionFromSearch('')).toEqual({
      fen: START_FEN,
      rejected: false,
    })
    expect(startPositionFromSearch('?engine=test')).toEqual({
      fen: START_FEN,
      rejected: false,
    })
  })

  it('uses a URL-encoded fen, next to other parameters', () => {
    const search = `?engine=test&fen=${encodeURIComponent(ENDING)}`
    expect(startPositionFromSearch(search)).toEqual({
      fen: ENDING,
      rejected: false,
    })
    expect(
      startPositionFromSearch(`?fen=${encodeURIComponent(AFTER_E4)}`).fen,
    ).toBe(AFTER_E4)
  })

  it('accepts %20 for spaces', () => {
    const search = '?fen=k7/4P3/8/8/8/8/8/4K3%20w%20-%20-%200%201'
    expect(startPositionFromSearch(search).fen).toBe(ENDING)
  })

  it.each([
    ['nonsense', 'nonsense'],
    ['an empty value', ''],
    ['no kings', '8/8/8/8/8/8/8/8 w - - 0 1'],
    ['one king', '8/8/8/8/8/8/8/4K3 w - - 0 1'],
    ['side not to move in check', '4k3/4R3/8/8/8/8/8/4K3 w - - 0 1'],
  ])('ignores %s and reports it', (_name, fen) => {
    expect(startPositionFromSearch(`?fen=${encodeURIComponent(fen)}`)).toEqual({
      fen: START_FEN,
      rejected: true,
    })
  })
})
