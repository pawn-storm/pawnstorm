import { useEffect, useRef } from 'react'

type ConfirmDialogProps = {
  title: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * A modal that asks a yes/no question. Focus moves to Cancel, Tab stays inside,
 * Escape cancels, and focus returns to whatever opened it when it closes.
 */
export function ConfirmDialog({
  title,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialog = useRef<HTMLDivElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  // Kept in a ref so a new callback from a re-render does not rerun the focus
  // effect below and pull focus back to Cancel.
  const onCancelRef = useRef(onCancel)
  useEffect(() => {
    onCancelRef.current = onCancel
  }, [onCancel])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    cancelButton.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancelRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      // A button that is disabled by now (the game ended) cannot take focus.
      opener?.focus()
    }
  }, [])

  function keepFocusInside(event: React.KeyboardEvent) {
    if (event.key !== 'Tab') return
    const buttons = dialog.current?.querySelectorAll('button')
    if (!buttons?.length) return
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="dialog-backdrop">
      <div
        ref={dialog}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        data-testid="resign-dialog"
        onKeyDown={keepFocusInside}
      >
        <h2 id="confirm-title">{title}</h2>
        <div className="dialog-actions">
          <button type="button" className="header-button" onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button
            type="button"
            className="header-button"
            ref={cancelButton}
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
