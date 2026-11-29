/**
 * One scan item. The highlighted card lights up. A thin bar at its foot shows the time left on it.
 * While the eyes are closed the card locks, and an eye at its right edge closes as the hold runs.
 */
export function Card({
  label,
  highlight,
  progress,
  large = false,
  compact = false,
  urgent = false,
  ms,
  spent = 0,
  closed,
}: {
  label: string
  highlight: boolean
  progress: number
  large?: boolean
  /** True for a small window, such as the desktop app. */
  compact?: boolean
  /** True for "Call for help". A short ember mark sets it apart from the other items. */
  urgent?: boolean
  /** The time of the highlight on this item. With it, the card shows a bar that empties over this time. */
  ms?: number
  /** The part of ms already used, after a normal blink. The bar continues from there. */
  spent?: number
  /** True while the eyes are closed. Without it, a hold in progress counts as closed. */
  closed?: boolean
}) {
  const shut = highlight && (closed ?? progress > 0)
  return (
    <div
      data-item
      data-highlight={highlight || undefined}
      data-closed={shut || undefined}
      data-large={large || undefined}
      data-compact={compact || undefined}
      data-urgent={urgent || undefined}
      className="card"
    >
      {label}
      {highlight && !!ms && !shut && <span aria-hidden className="card-time" style={{ animationDuration: `${ms}ms`, animationDelay: `${-spent}ms` }} />}
      {shut && <Eye progress={progress} />}
    </div>
  )
}

/** Two lids that meet as `progress` goes from 0 to 1. At 1 they give way to a check. */
function Eye({ progress }: { progress: number }) {
  const p = Math.min(1, Math.max(0, progress))
  const open = 9 * (1 - p)
  return (
    <svg viewBox="0 0 44 28" className="card-eye" aria-hidden fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      {p < 1 ? (
        <g stroke="currentColor">
          <path d={`M4 14 Q22 ${14 - 2 * open} 40 14`} />
          <path d={`M4 14 Q22 ${14 + 2 * open} 40 14`} />
        </g>
      ) : (
        <path d="M12 14.5 L19 21 L32 7" stroke="var(--mark)" strokeWidth={4} />
      )}
    </svg>
  )
}
