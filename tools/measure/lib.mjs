// Shared by the measure:* scripts: the boards they can drive, board geometry, statistics and
// command-line parsing. Pure functions only; browser work lives in browser.mjs.

/**
 * Boards the scripts can drive. `board` finds the board element, `piece` matches a piece element
 * inside it, `query` is appended to the URL, and `replies` says whether the site answers White's
 * moves itself (Pawnstorm's engine) or Black must be moved by the script. A `local` site is the
 * reference page in reference/, served by the script itself: chessground, lichess's board library.
 */
export const SITES = {
  pawnstorm: {
    board: '[data-testid="board"]',
    piece: '[data-piece]',
    query: 'engine=test',
    replies: true,
  },
  chessground: {
    board: 'cg-board',
    piece: 'piece',
    query: '',
    replies: false,
    local: true,
  },
}

/** Centre of `square` (e.g. "e4") in page coordinates, for a board drawn in `rect`. */
export function squareCenter(rect, square, orientation) {
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0)
  const rank = Number(square[1]) - 1
  const cell = rect.width / 8
  const column = orientation === 'white' ? file : 7 - file
  const row = orientation === 'white' ? 7 - rank : rank
  return { x: rect.x + (column + 0.5) * cell, y: rect.y + (row + 0.5) * cell }
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

/** Summary of frame intervals in milliseconds; a frame over 32 ms misses at least one vsync at 60 Hz. */
export function frameStats(intervalsMs) {
  if (intervalsMs.length === 0)
    return { count: 0, p95Ms: 0, maxMs: 0, over32: 0 }
  const sorted = [...intervalsMs].sort((a, b) => a - b)
  return {
    count: sorted.length,
    p95Ms:
      sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)],
    maxMs: sorted[sorted.length - 1],
    over32: sorted.filter((ms) => ms > 32).length,
  }
}

/** `[url] [--site pawnstorm|chessground] [--cpu N] [--runs N] [--out DIR]`, flags in any order; a local site needs no url. */
export function parseArgs(argv) {
  const options = { url: null, site: 'pawnstorm', cpu: 4, runs: 3, out: null }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--site') options.site = argv[++i]
    else if (arg === '--cpu') options.cpu = Number(argv[++i])
    else if (arg === '--runs') options.runs = Number(argv[++i])
    else if (arg === '--out') options.out = argv[++i]
    else options.url = arg
  }
  if (!SITES[options.site])
    throw new Error(
      `unknown site ${options.site}; expected one of: ${Object.keys(SITES).join(', ')}`,
    )
  if (!options.url && !SITES[options.site].local)
    throw new Error(
      'usage: <url> [--site pawnstorm|chessground] [--cpu N] [--runs N] [--out DIR]',
    )
  return options
}
