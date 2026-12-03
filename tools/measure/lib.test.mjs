import { describe, expect, it } from 'vitest'
import { frameStats, median, parseArgs, squareCenter, SITES } from './lib.mjs'

const BOARD = { x: 0, y: 0, width: 800, height: 800 }

describe('squareCenter', () => {
  it('maps squares to the centre of their cell for either orientation', () => {
    expect(squareCenter(BOARD, 'a1', 'white')).toEqual({ x: 50, y: 750 })
    expect(squareCenter(BOARD, 'h8', 'white')).toEqual({ x: 750, y: 50 })
    expect(squareCenter(BOARD, 'a1', 'black')).toEqual({ x: 750, y: 50 })
    expect(
      squareCenter({ x: 100, y: 20, width: 400, height: 400 }, 'e4', 'white'),
    ).toEqual({
      x: 325,
      y: 245,
    })
  })
})

describe('median', () => {
  it('takes the middle value, or the mean of the middle two', () => {
    expect(median([30, 10, 20])).toBe(20)
    expect(median([10, 20, 30, 40])).toBe(25)
  })
})

describe('frameStats', () => {
  it('summarises frame intervals', () => {
    expect(frameStats([16, 17, 16, 40, 16])).toMatchObject({
      count: 5,
      maxMs: 40,
      over32: 1,
    })
    expect(frameStats([]).count).toBe(0)
  })
})

describe('parseArgs', () => {
  it('reads the url and flags in any order, with defaults', () => {
    expect(parseArgs(['https://x.test/'])).toMatchObject({
      url: 'https://x.test/',
      site: 'pawnstorm',
      cpu: 4,
      runs: 3,
      out: null,
    })
    expect(parseArgs(['--site', 'chessground', '--cpu', '1'])).toMatchObject({
      url: null,
      site: 'chessground',
      cpu: 1,
    })
    expect(parseArgs(['https://x.test/', '--out', 'shots']).out).toBe('shots')
  })

  it('rejects a missing url for a live site, or an unknown site', () => {
    expect(() => parseArgs([])).toThrow(/url/)
    expect(() => parseArgs(['--site', 'pawnstorm'])).toThrow(/url/)
    expect(() => parseArgs(['--site', 'chesscom', 'https://x.test/'])).toThrow(
      /site/,
    )
  })
})

describe('SITES', () => {
  it('names the board and piece selectors for every site', () => {
    expect(SITES.pawnstorm).toMatchObject({
      board: '[data-testid="board"]',
      query: 'engine=test',
    })
    expect(SITES.chessground).toMatchObject({
      board: 'cg-board',
      piece: 'piece',
      local: true,
    })
  })
})
