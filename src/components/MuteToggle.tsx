type MuteToggleProps = {
  muted: boolean
  onToggle: () => void
}

export function MuteToggle({ muted, onToggle }: MuteToggleProps) {
  return (
    <button
      type="button"
      className="header-button"
      data-testid="mute-toggle"
      aria-pressed={muted}
      onClick={onToggle}
    >
      {muted ? 'Unmute sounds' : 'Mute sounds'}
    </button>
  )
}
