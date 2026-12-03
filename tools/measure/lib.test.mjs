import { describe, expect, it } from 'vitest'
import {
  frameStats,
  lighthouseSummary,
  median,
  medianOf,
  parseArgs,
  squareCenter,
  SITES,
  transitFrames,
} from './lib.mjs'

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

const lhr = (overrides = {}) => ({
  requestedUrl: 'https://x.test/',
  categories: { performance: { score: 0.86 } },
  audits: {
    'largest-contentful-paint': { numericValue: 752.4 },
    'total-blocking-time': { numericValue: 13 },
    'cumulative-layout-shift': { numericValue: 0.27321 },
    'network-requests': {
      details: {
        items: [
          { resourceType: 'Script', transferSize: 2048 },
          { resourceType: 'Image', transferSize: 9999 },
        ],
      },
    },
  },
  ...overrides,
})

describe('lighthouseSummary', () => {
  it('summarises a successful run', () => {
    expect(lighthouseSummary(lhr(), 'mobile')).toEqual({
      score: 86,
      lcpMs: 752,
      tbtMs: 13,
      cls: 0.273,
      jsKb: 2,
    })
  })

  it('fails instead of reporting zeros when Lighthouse could not measure', () => {
    expect(() =>
      lighthouseSummary(
        lhr({ runtimeError: { code: 'NO_FCP', message: 'no paint' } }),
        'mobile',
      ),
    ).toThrow(/mobile.*NO_FCP/)
    const noScore = lhr({ categories: { performance: { score: null } } })
    expect(() => lighthouseSummary(noScore, 'desktop')).toThrow(
      /desktop.*no performance score/,
    )
  })

  it('reports a missing audit as null, never 0', () => {
    const audits = { ...lhr().audits }
    delete audits['total-blocking-time']
    expect(lighthouseSummary(lhr({ audits }), 'mobile').tbtMs).toBeNull()
  })
})

describe('medianOf', () => {
  it('takes the median of each field over runs, ignoring nulls', () => {
    expect(
      medianOf([
        { score: 86, tbtMs: 13 },
        { score: 80, tbtMs: null },
        { score: 90, tbtMs: 61 },
      ]),
    ).toEqual({ score: 86, tbtMs: 37 })
    expect(medianOf([{ tbtMs: null }]).tbtMs).toBeNull()
  })
})

describe('transitFrames', () => {
  it('counts frames with a piece more than a quarter square from any square centre', () => {
    expect(transitFrames([0, 0.02, 0.4, 0.5, 0.3, 0.1, 0])).toBe(3)
    expect(transitFrames([0, 0, 0])).toBe(0)
  })
})
