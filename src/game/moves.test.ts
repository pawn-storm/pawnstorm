import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { START_FEN } from './position'
import {
  canSelect,
  checkedKingSquare,
  isPromotion,
  legalDestinations,
  playMove,
  playUciMove,
  sideToMove,
  tryMove,
  tryUciMove,
} from './moves'

function play(...sans: string[]): string {
  const game = new Chess()
  sans.forEach((san) => game.move(san))
  return game.fen()
}

function pieceAt(fen: string, square: string) {
  const piece = new Chess(fen).get(square as never)
  return piece ? `${piece.color}${piece.type}` : null
}

describe('tryMove', () => {
  it('plays a legal pawn move', () => {
    const fen = tryMove(START_FEN, 'e2', 'e4')!
    expect(pieceAt(fen, 'e4')).toBe('wp')
    expect(pieceAt(fen, 'e2')).toBeNull()
  })

  it('plays a knight move', () => {
    expect(pieceAt(tryMove(START_FEN, 'g1', 'f3')!, 'f3')).toBe('wn')
  })

  it('refuses an illegal move', () => {
    expect(tryMove(START_FEN, 'e2', 'e5')).toBeNull()
  })

  it('refuses to move the side not on turn, then allows it after White moves', () => {
    expect(tryMove(START_FEN, 'e7', 'e5')).toBeNull()
    const afterE4 = tryMove(START_FEN, 'e2', 'e4')!
    expect(tryMove(afterE4, 'e7', 'e5')).not.toBeNull()
  })

  it('castles kingside', () => {
    const fen = tryMove(
      play('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'),
      'e1',
      'g1',
    )!
    expect(pieceAt(fen, 'g1')).toBe('wk')
    expect(pieceAt(fen, 'f1')).toBe('wr')
    expect(pieceAt(fen, 'h1')).toBeNull()
  })

  it('captures en passant', () => {
    const fen = tryMove(play('e4', 'Nf6', 'e5', 'd5'), 'e5', 'd6')!
    expect(pieceAt(fen, 'd6')).toBe('wp')
    expect(pieceAt(fen, 'd5')).toBeNull()
  })

  it('refuses a promotion move for now', () => {
    const fen = '8/4P2k/8/8/8/8/8/K7 w - - 0 1'
    expect(tryMove(fen, 'e7', 'e8')).toBeNull()
  })
})

describe('canSelect', () => {
  it('only selects pieces of the side to move', () => {
    expect(canSelect(START_FEN, 'e2')).toBe(true)
    expect(canSelect(START_FEN, 'e7')).toBe(false)
    expect(canSelect(START_FEN, 'e4')).toBe(false)
  })
})

describe('tryUciMove', () => {
  it('plays a move given in UCI notation', () => {
    const fen = tryUciMove(play('e4'), 'e7e5')!
    expect(pieceAt(fen, 'e5')).toBe('bp')
    expect(pieceAt(fen, 'e7')).toBeNull()
  })

  it('plays a promotion', () => {
    const fen = tryUciMove('7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7a8q')!
    expect(pieceAt(fen, 'a8')).toBe('wq')
  })

  it('refuses an illegal move', () => {
    expect(tryUciMove(START_FEN, 'e7e5')).toBeNull()
  })
})

describe('playUciMove', () => {
  it('says whether the move captured', () => {
    expect(playUciMove(play('e4'), 'e7e5')?.capture).toBe(false)
    expect(playUciMove(play('e4', 'd5'), 'e4d5')?.capture).toBe(true)
  })

  it('refuses an illegal move', () => {
    expect(playUciMove(START_FEN, 'e7e5')).toBeNull()
  })
})

describe('sideToMove', () => {
  it('reports whose turn it is', () => {
    expect(sideToMove(START_FEN)).toBe('w')
    expect(sideToMove(play('e4'))).toBe('b')
  })
})

describe('legalDestinations', () => {
  const squares = (fen: string, sq: string) =>
    legalDestinations(fen, sq)
      .map((d) => d.square)
      .sort()

  it('lists the knight moves from g1', () => {
    expect(squares(START_FEN, 'g1')).toEqual(['f3', 'h3'])
  })

  it('lists the pawn moves from e2', () => {
    expect(squares(START_FEN, 'e2')).toEqual(['e3', 'e4'])
  })

  it('flags captures', () => {
    const dests = legalDestinations(play('e4', 'd5'), 'e4')
    expect(dests.find((d) => d.square === 'd5')?.capture).toBe(true)
    expect(dests.find((d) => d.square === 'e5')?.capture).toBe(false)
  })

  it('lists nothing for an empty square or the side not on move', () => {
    expect(legalDestinations(START_FEN, 'e4')).toEqual([])
    expect(legalDestinations(START_FEN, 'e7')).toEqual([])
  })
})

describe('checkedKingSquare', () => {
  it('is null when not in check', () => {
    expect(checkedKingSquare(START_FEN)).toBeNull()
  })

  it('finds the king in check, and clears when out of check', () => {
    const inCheck = play('e4', 'f5', 'Qh5+')
    expect(checkedKingSquare(inCheck)).toBe('e8')
    expect(checkedKingSquare(tryMove(inCheck, 'g7', 'g6')!)).toBeNull()
  })
})

describe('playMove', () => {
  it('reports a quiet move as no capture', () => {
    expect(playMove(START_FEN, 'e2', 'e4')?.capture).toBe(false)
  })

  it('reports a capture', () => {
    expect(playMove(play('e4', 'd5'), 'e4', 'd5')?.capture).toBe(true)
  })

  it('reports en passant as a capture', () => {
    expect(playMove(play('e4', 'a6', 'e5', 'd5'), 'e5', 'd6')?.capture).toBe(
      true,
    )
  })

  it('returns null for an illegal move', () => {
    expect(playMove(START_FEN, 'e2', 'e5')).toBeNull()
  })
})

describe('promotion', () => {
  const E7 = 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1'
  const CAPTURE = 'k2r4/4P3/8/8/8/8/8/4K3 w - - 0 1'

  it('refuses a promotion without a piece and plays it with one', () => {
    expect(playMove(E7, 'e7', 'e8')).toBeNull()
    const move = playMove(E7, 'e7', 'e8', 'n')
    expect(move?.san).toBe('e8=N')
    expect(move?.fen.startsWith('k3N3/')).toBe(true)
  })

  it('knows which moves need a piece', () => {
    expect(isPromotion(E7, 'e7', 'e8')).toBe(true)
    expect(isPromotion(E7, 'e1', 'e2')).toBe(false)
    expect(isPromotion(START_FEN, 'e2', 'e4')).toBe(false)
    expect(isPromotion(CAPTURE, 'e7', 'd8')).toBe(true)
  })

  it('plays a promotion that captures', () => {
    const move = playMove(CAPTURE, 'e7', 'd8', 'r')
    expect(move?.capture).toBe(true)
    expect(move?.san).toBe('exd8=R+')
  })

  it('plays the engine promotion it is given', () => {
    expect(playUciMove(E7, 'e7e8b')?.fen.startsWith('k3B3/')).toBe(true)
  })
})
