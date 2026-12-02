export const MUTE_STORAGE_KEY = 'pawnstorm-muted'

export function readStoredMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function storeMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, String(muted))
  } catch {
    // Storage may be blocked or full; the choice then lasts for this visit only.
  }
}
