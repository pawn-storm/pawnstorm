import { useEffect, useRef } from 'react'

type ResultDialogProps = {
  text: string
  onClose: () => void
  onNewGame: () => void
  onTakeBack: () => void
  canTakeBack: boolean
}

/** A modal that says how the game ended. Focus moves in; Escape closes it. */
export function ResultDialog({
  text,
  onClose,
  onNewGame,
  onTakeBack,
  canTakeBack,
}: ResultDialogProps) {
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeButton.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="dialog-backdrop">
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
        data-testid="result-dialog"
        // Tab cycles through the dialog's buttons and never leaves the modal.
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return
          event.preventDefault()
          const buttons = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              'button:not(:disabled)',
            ),
          )
          const step = event.shiftKey ? -1 : 1
          const at = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
          )
          buttons[(at + step + buttons.length) % buttons.length].focus()
        }}
      >
        <h2 id="result-title" data-testid="result-dialog-text">
          {text}
        </h2>
        <div className="dialog-actions">
          <button
            type="button"
            className="header-button"
            data-testid="result-new-game-button"
            onClick={onNewGame}
          >
            New game
          </button>
          <button
            type="button"
            className="header-button"
            data-testid="result-take-back-button"
            disabled={!canTakeBack}
            onClick={onTakeBack}
          >
            Take back
          </button>
          <button
            type="button"
            className="header-button"
            ref={closeButton}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
