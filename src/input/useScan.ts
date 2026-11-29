// The scan: the highlight moves through a list of items, and one select runs the highlighted item.
// The web app, the extension and the desktop app use these two hooks.
import { useEffect, useRef, useState } from 'react'

/** The first item gets this many step times, because the ranker puts the most likely item first. */
export const TOP_STEP = 1.5
/** After one full round with no select, each step is this much longer until the next select. */
export const MISSED_STEP = 1.2
/** The default reaction grace: switch-scanning tools give a late close about this allowance. */
export const GRACE_MS = 300

/** Where the highlight is: the time it arrived, and the item before it (null on a new screen). */
export type Arrival = { at: number; prev: number | null }

/** The time of the highlight on item i. */
export function stepTime(i: number, stepMs: number, missed: boolean): number {
  return Math.round(stepMs * (i === 0 ? TOP_STEP : 1) * (missed ? MISSED_STEP : 1))
}

/**
 * The item to lock when the eyes close at closedAt.
 * A close in the first graceMs of an item takes the item before it, because people react late to a moving highlight.
 */
export function lockIndex(index: number, arrival: Arrival, closedAt: number, graceMs: number): number {
  return arrival.prev !== null && closedAt - arrival.at < graceMs ? arrival.prev : index
}

/** The current screen ("layer") and the highlighted item. go shows a new layer from its first item. */
export function useScan<L extends { kind: string }>(initial: L) {
  const [layer, setLayer] = useState(initial)
  const [index, setIndex] = useState(0)
  const [version, setVersion] = useState(0)
  const [missed, setMissed] = useState(false)
  const arrival = useRef<Arrival>({ at: 0, prev: null })
  // Timers and async callbacks read the current layer from this ref.
  const now = useRef(layer)
  useEffect(() => {
    now.current = layer
  })
  /** Moves the highlight to item i. prev is the item it leaves, or null when the step is not a scan step. */
  const moveTo = (i: number, prev: number | null) => {
    arrival.current = { at: performance.now(), prev }
    setIndex(i)
  }
  /** Starts the scan again on the first item, at the normal speed. A new version also restarts the step timer. */
  const restart = () => {
    moveTo(0, null)
    setMissed(false)
    setVersion((v) => v + 1)
  }
  const go = (next: L) => {
    setLayer(next)
    restart()
  }
  return { layer, index, setIndex, version, go, restart, now, missed, setMissed, arrival, moveTo }
}

type Timing = {
  stepMs: number
  /** True while the scan must wait, for example while the camera sees no face. */
  paused: boolean
  /** The time the eyes closed, or null while they are open. The scan stops on the locked item while they are closed. */
  closedAt?: number | null
  graceMs?: number
}

/**
 * Moves the highlight one item at a time, in a loop, and returns the time of the current item.
 * In a keyboard row (a layer with a row number), one full pass with no select returns to the row list.
 * When the eyes close, the highlight locks; when they open with no select, the same item gets its full time again.
 */
export function useScanTimer<L extends { kind: string }>(
  scan: ReturnType<typeof useScan<L>>,
  count: number,
  { stepMs, paused, closedAt = null, graceMs = GRACE_MS }: Timing,
): number {
  const latest = useRef({ scan, count })
  useEffect(() => {
    latest.current = { scan, count }
  })
  const ms = stepTime(scan.index, stepMs, scan.missed)

  useEffect(() => {
    if (closedAt === null) return
    const { scan: s } = latest.current
    const i = lockIndex(s.index, s.arrival.current, closedAt, graceMs)
    if (i !== s.index) s.moveTo(i, null)
  }, [closedAt, graceMs])

  const stopped = paused || closedAt !== null
  useEffect(() => {
    if (stopped) return
    const id = setTimeout(() => {
      const { scan: s, count: n } = latest.current
      const l = s.layer as L & { row?: number | null }
      if (s.index + 1 >= n && l.row != null) return s.go({ ...l, row: null })
      if (s.index + 1 >= n) s.setMissed(true)
      s.moveTo((s.index + 1) % n, s.index)
    }, ms)
    return () => clearTimeout(id)
  }, [scan.version, scan.index, stopped, ms])

  return ms
}
