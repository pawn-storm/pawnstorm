export type Sound = 'move' | 'capture'

// One oscillator envelope per sound: frequency (Hz), type and length (s).
const SOUNDS = {
  move: { frequency: 440, type: 'sine', duration: 0.09 },
  capture: { frequency: 180, type: 'square', duration: 0.18 },
} as const satisfies Record<
  Sound,
  { frequency: number; type: OscillatorType; duration: number }
>

let context: AudioContext | null = null

function getContext(): AudioContext | null {
  if (context) return context
  const Ctor: typeof AudioContext | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctor) return null
  try {
    context = new Ctor()
  } catch {
    return null
  }
  return context
}

/**
 * Plays the sound unless muted, and records it in `data-last-sound` on <html>
 * for tests. The AudioContext is created on the first call, never earlier.
 */
export function playSound(sound: Sound, muted: boolean): void {
  if (muted) return
  document.documentElement.dataset.lastSound = sound
  try {
    const ctx = getContext()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
    const { frequency, type, duration } = SOUNDS[sound]
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime
    osc.type = type
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration)
  } catch {
    // Audio is a nicety; never let it break a move.
  }
}
