import { useEffect, useRef } from 'react'

type ResultDialogProps = {
  text: string
  onClose: () => void
}

/** A modal that says how the game ended. Focus moves in; Escape closes it. */
export function ResultDialog({ text, onClose }: ResultDialogProps) {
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
        // Close is the only control, so Tab keeps focus inside the modal.
        onKeyDown={(event) => {
          if (event.key === 'Tab') event.preventDefault()
        }}
      >
        <h2 id="result-title" data-testid="result-dialog-text">
          {text}
        </h2>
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
  )
}
