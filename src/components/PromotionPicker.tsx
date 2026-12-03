import { useEffect, useRef } from 'react'

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

const PIECES: { piece: PromotionPiece; name: string; glyph: string }[] = [
  { piece: 'q', name: 'queen', glyph: '♕' },
  { piece: 'r', name: 'rook', glyph: '♖' },
  { piece: 'b', name: 'bishop', glyph: '♗' },
  { piece: 'n', name: 'knight', glyph: '♘' },
]

type PromotionPickerProps = {
  /** The promotion square, such as e8. */
  square: string
  onChoose: (piece: PromotionPiece) => void
  onCancel: () => void
}

/** Asks which piece a pawn becomes. Sits over the promotion square, White's view. */
export function PromotionPicker({
  square,
  onChoose,
  onCancel,
}: PromotionPickerProps) {
  const picker = useRef<HTMLDivElement>(null)
  const cancel = useRef(onCancel)
  useEffect(() => {
    cancel.current = onCancel
  }, [onCancel])

  useEffect(() => {
    picker.current?.querySelector('button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancel.current()
    }
    const onPointer = (event: PointerEvent) => {
      if (!picker.current?.contains(event.target as Node)) cancel.current()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer, true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  const file = square.charCodeAt(0) - 'a'.charCodeAt(0)
  return (
    <div
      ref={picker}
      className="promotion-picker"
      role="dialog"
      aria-label="Choose a promotion piece"
      data-testid="promotion-picker"
      style={{ left: `${file * 12.5}%` }}
    >
      {PIECES.map(({ piece, name, glyph }) => (
        <button
          key={piece}
          type="button"
          data-testid={`promote-${name}`}
          aria-label={`Promote to ${name}`}
          onClick={() => onChoose(piece)}
        >
          <span aria-hidden="true">{glyph}</span>
        </button>
      ))}
    </div>
  )
}
