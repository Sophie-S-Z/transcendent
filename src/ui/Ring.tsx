/** The ring that closes while the user holds a blink. `progress` is 0 to 1. `glow` marks a select: the track turns ember. */
export function Ring({ progress, size = 160, glow = false }: { progress: number; size?: number; glow?: boolean }) {
  const w = Math.max(4, Math.round(size / 16))
  const r = size / 2 - w
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={glow ? 'var(--color-accent)' : 'var(--color-edge)'}
        strokeWidth={w}
        style={{ transition: 'stroke var(--dur-micro) linear' }}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={w}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - progress)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  )
}
