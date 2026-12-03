/** How hard one strength level makes the engine think. */
export type EngineLevel = {
  /** Stockfish's `Skill Level` option, 0 (weakest) to 20 (full strength). */
  skill: number
  /** The search limit: a fixed depth or a time budget in milliseconds. */
  limit: { depth: number } | { movetime: number }
}

export const MIN_LEVEL = 1
export const MAX_LEVEL = 8
export const DEFAULT_LEVEL = 3

/** Level 8 is the engine as it always played; the levels below it step up evenly. */
export const LEVELS: Record<number, EngineLevel> = {
  1: { skill: 0, limit: { movetime: 100 } },
  2: { skill: 3, limit: { movetime: 200 } },
  3: { skill: 6, limit: { movetime: 300 } },
  4: { skill: 9, limit: { movetime: 400 } },
  5: { skill: 11, limit: { movetime: 500 } },
  6: { skill: 14, limit: { movetime: 600 } },
  7: { skill: 17, limit: { movetime: 700 } },
  8: { skill: 20, limit: { depth: 12 } },
}

export const LEVEL_NAMES: Record<number, string> = {
  1: '1, beginner',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8, strongest',
}

/** What the fixed `?engine=test` search uses at every level. */
export const TEST_LEVEL: EngineLevel = { skill: 20, limit: { depth: 6 } }
