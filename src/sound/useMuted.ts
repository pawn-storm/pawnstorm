import { useCallback, useState } from 'react'
import { readStoredMuted, storeMuted } from './mute'

export function useMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState(readStoredMuted)

  const toggle = useCallback(() => {
    storeMuted(!muted)
    setMuted(!muted)
  }, [muted])

  return [muted, toggle]
}
