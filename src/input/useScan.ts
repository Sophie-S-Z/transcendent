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
  /** The count of selects from useSignal. A close that ends with no new select is a normal blink. */
  selects?: number
  graceMs?: number
}

/**
 * Moves the highlight one item at a time, in a loop, and gives the time of the current item and the part of it already used.
 * In an open keyboard row (a layer with a row that is not null), one full pass with no select returns to the row list.
 * When the eyes close, the highlight locks and its time stops.
 * A normal blink (the eyes open with no select) puts the highlight back where it was, and its time continues from where it stopped.
 */
export function useScanTimer<L extends { kind: string }>(
  scan: ReturnType<typeof useScan<L>>,
  count: number,
  { stepMs, paused, closedAt = null, selects = 0, graceMs = GRACE_MS }: Timing,
): { ms: number; spent: number } {
  const latest = useRef({ scan, count, selects })
  useEffect(() => {
    latest.current = { scan, count, selects }
  })
  const ms = stepTime(scan.index, stepMs, scan.missed)
  // Each arrival of the highlight is a new object, so it names one visit to one item.
  const arrival = scan.arrival.current
  /** The time already used on one visit, before the last stop. */
  const used = useRef({ arrival, ms: 0 })
  /** The visit before a close, to put back after a normal blink. */
  const before = useRef<{ index: number; arrival: Arrival; selects: number } | null>(null)

  useEffect(() => {
    const { scan: s, selects: n } = latest.current
    if (closedAt === null) {
      const b = before.current
      before.current = null
      if (b && b.selects === n && b.arrival !== s.arrival.current) {
        s.arrival.current = b.arrival
        s.setIndex(b.index)
      }
      return
    }
    before.current = { index: s.index, arrival: s.arrival.current, selects: n }
    const i = lockIndex(s.index, s.arrival.current, closedAt, graceMs)
    if (i !== s.index) s.moveTo(i, null)
  }, [closedAt, graceMs])

  const stopped = paused || closedAt !== null
  useEffect(() => {
    if (stopped) return
    if (used.current.arrival !== arrival) used.current = { arrival, ms: 0 }
    const visit = used.current
    const start = performance.now()
    const id = setTimeout(
      () => {
        const { scan: s, count: n } = latest.current
        const l = s.layer as L & { row?: unknown }
        if (s.index + 1 >= n && l.row != null) return s.go({ ...l, row: null })
        if (s.index + 1 >= n) s.setMissed(true)
        s.moveTo((s.index + 1) % n, s.index)
      },
      Math.max(0, ms - visit.ms),
    )
    return () => {
      clearTimeout(id)
      visit.ms += performance.now() - start
    }
  }, [arrival, stopped, ms])

  // The bar on the card shows the used time when the scan starts again after a stop.
  const [shown, setShown] = useState({ arrival, ms: 0 })
  useEffect(() => {
    if (stopped) setShown({ ...used.current })
  }, [stopped])

  return { ms, spent: shown.arrival === arrival ? Math.min(shown.ms, ms) : 0 }
}
