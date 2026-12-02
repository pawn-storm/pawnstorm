import { afterEach, describe, expect, it, vi } from 'vitest'
import { MUTE_STORAGE_KEY, readStoredMuted, storeMuted } from './mute'
import { playSound } from './sound'

const created = vi.fn()

class FakeContext {
  state = 'running'
  currentTime = 0
  destination = {}
  constructor() {
    created()
  }
  createOscillator() {
    return {
      frequency: {},
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    }
  }
  createGain() {
    return {
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    }
  }
}

afterEach(() => {
  delete document.documentElement.dataset.lastSound
  vi.unstubAllGlobals()
  created.mockClear()
})

describe('playSound', () => {
  it('creates no AudioContext until a sound plays, then reuses it', () => {
    vi.stubGlobal('AudioContext', FakeContext)
    expect(created).not.toHaveBeenCalled()
    playSound('move', false)
    playSound('capture', false)
    expect(created).toHaveBeenCalledTimes(1)
  })

  it('sets data-last-sound', () => {
    vi.stubGlobal('AudioContext', FakeContext)
    playSound('move', false)
    expect(document.documentElement.dataset.lastSound).toBe('move')
    playSound('capture', false)
    expect(document.documentElement.dataset.lastSound).toBe('capture')
  })

  it('does nothing while muted', () => {
    vi.stubGlobal('AudioContext', FakeContext)
    playSound('move', false)
    playSound('capture', true)
    expect(document.documentElement.dataset.lastSound).toBe('move')
  })

  it('still records the sound when Web Audio is unavailable', () => {
    vi.stubGlobal('AudioContext', undefined)
    playSound('move', false)
    expect(document.documentElement.dataset.lastSound).toBe('move')
  })
})

describe('stored mute choice', () => {
  it('defaults to unmuted and round-trips', () => {
    expect(readStoredMuted()).toBe(false)
    storeMuted(true)
    expect(window.localStorage.getItem(MUTE_STORAGE_KEY)).toBe('true')
    expect(readStoredMuted()).toBe(true)
  })

  it('survives blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readStoredMuted()).toBe(false)
    expect(() => storeMuted(true)).not.toThrow()
    vi.restoreAllMocks()
  })
})
