import { describe, expect, it } from 'vitest'
import { hintText } from './hint'
import { START_FEN } from './position'

describe('hintText', () => {
  it('names the piece and both squares', () => {
    expect(hintText(START_FEN, 'g1f3')).toBe('Hint: knight from g1 to f3')
    expect(hintText(START_FEN, 'e2e4')).toBe('Hint: pawn from e2 to e4')
  })

  it('names the piece for black too', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    expect(hintText(fen, 'b8c6')).toBe('Hint: knight from b8 to c6')
  })

  it('mentions the piece a pawn promotes to', () => {
    const fen = '8/P6k/8/8/8/8/8/K7 w - - 0 1'
    expect(hintText(fen, 'a7a8q')).toBe(
      'Hint: pawn from a7 to a8 promoting to queen',
    )
    expect(hintText(fen, 'a7a8n')).toBe(
      'Hint: pawn from a7 to a8 promoting to knight',
    )
  })

  it('returns null for a move that is not legal', () => {
    expect(hintText(START_FEN, 'e2e5')).toBeNull()
    expect(hintText(START_FEN, 'e4e5')).toBeNull()
    expect(hintText(START_FEN, '(none)')).toBeNull()
  })
})
