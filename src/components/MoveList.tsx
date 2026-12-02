import { useEffect, useRef } from 'react'
import { moveRows, stepTarget } from '../game/history'
import type { PlayedMove } from '../game/moves'

type MoveListProps = {
  moves: PlayedMove[]
  /** The position the game began from. */
  startFen?: string
  /** How many moves the position on the board has been played for. */
  shown: number
  onShow: (count: number) => void
}

const STEPS = [
  ['first', 'First move', '«'],
  ['previous', 'Previous move', '‹'],
  ['next', 'Next move', '›'],
  ['latest', 'Latest move', '»'],
] as const

export function MoveList({ moves, startFen, shown, onShow }: MoveListProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const total = moves.length

  // Scroll inside the list only; scrollIntoView could move the page too.
  useEffect(() => {
    const area = scroller.current
    if (!area) return
    const current = area.querySelector<HTMLElement>('[aria-current]')
    if (shown >= total || !current) {
      area.scrollTop = area.scrollHeight
    } else if (current.offsetTop < area.scrollTop) {
      area.scrollTop = current.offsetTop
    } else if (
      current.offsetTop + current.offsetHeight >
      area.scrollTop + area.clientHeight
    ) {
      area.scrollTop =
        current.offsetTop + current.offsetHeight - area.clientHeight
    }
  }, [total, shown])

  function move(entry: { san: string; ply: number }) {
    return (
      <button
        type="button"
        className="move"
        data-testid={`move-${entry.ply}`}
        aria-current={entry.ply === shown ? 'true' : undefined}
        onClick={() => onShow(entry.ply)}
      >
        {entry.san}
      </button>
    )
  }

  return (
    <section className="moves" aria-label="Moves">
      <div className="moves-scroll" ref={scroller}>
        <ol className="move-list" data-testid="move-list">
          {moveRows(moves, startFen).map((row) => (
            <li key={row.number} className="move-row">
              <span className="move-number">{row.number}.</span>{' '}
              {row.white ? move(row.white) : '…'} {row.black && move(row.black)}
            </li>
          ))}
        </ol>
      </div>
      <div className="move-steps">
        {STEPS.map(([step, label, icon]) => {
          const target = stepTarget(step, shown, total)
          return (
            <button
              key={step}
              type="button"
              className="header-button"
              aria-label={label}
              title={label}
              data-testid={`${step}-move`}
              disabled={target === shown}
              onClick={() => onShow(target)}
            >
              <span aria-hidden="true">{icon}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
