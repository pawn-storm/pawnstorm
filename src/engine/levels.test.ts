import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LEVEL,
  LEVELS,
  LEVEL_NAMES,
  MAX_LEVEL,
  MIN_LEVEL,
} from './levels'

describe('engine levels', () => {
  it('has all 8 levels, named, with level 3 as the default', () => {
    expect(Object.keys(LEVELS)).toHaveLength(8)
    for (let n = MIN_LEVEL; n <= MAX_LEVEL; n++) {
      expect(LEVELS[n]).toBeDefined()
      expect(LEVEL_NAMES[n]).toBeDefined()
    }
    expect(LEVEL_NAMES[1]).toBe('1, beginner')
    expect(LEVEL_NAMES[8]).toBe('8, strongest')
    expect(DEFAULT_LEVEL).toBe(3)
  })

  it('plays level 8 as the engine always has', () => {
    expect(LEVELS[8]).toEqual({ skill: 20, limit: { depth: 12 } })
  })

  it('gives level 1 the lowest skill and a limit under a second', () => {
    expect(LEVELS[1].skill).toBe(0)
    expect(LEVELS[1].limit).toHaveProperty('movetime')
    expect((LEVELS[1].limit as { movetime: number }).movetime).toBeLessThan(
      1000,
    )
  })

  it('steps skill up with every level', () => {
    for (let n = 2; n <= 8; n++) {
      expect(LEVELS[n].skill).toBeGreaterThan(LEVELS[n - 1].skill)
    }
  })
})
