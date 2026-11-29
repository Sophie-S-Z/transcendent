import { useEffect, useRef, useState } from 'react'
import { initialBlink, stepBlink, type BlinkConfig } from './blink'
import { stepHold } from './hold'
import { useFaceBlink } from './useFaceBlink'

const NO_FACE_PAUSE_MS = 2000

/**
 * One "select" signal from a held blink or from any key (T3). onSelect gets true for a blink and false for a key.
 * closedAt is the time the eyes closed, or null while they are open, so the scan can lock the item.
 * selects counts the selects, so the scan can tell a normal blink (no select) from a select.
 * The app pauses when the camera sees no face for 2 seconds (T4).
 * During the pause, the next select only ends the pause.
 * With onLong, a held blink selects when the eyes open, and a hold of 3 seconds calls onLong and selects nothing.
 * With facePause false, the app does not pause when the camera sees no face.
 */
export function useSignal(onSelect: (blink: boolean) => void, blink: BlinkConfig, camera: boolean, onLong?: () => void, facePause = true) {
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [closedAt, setClosedAt] = useState<number | null>(null)
  const [selects, setSelects] = useState(0)
  const machine = useRef(initialBlink)
  const hold = useRef({ start: 0, toggled: false })
  const lastFace = useRef<number | null>(null)
  const pausedRef = useRef(false)
  const onSelectRef = useRef(onSelect)
  const onLongRef = useRef(onLong)
  useEffect(() => {
    onSelectRef.current = onSelect
    onLongRef.current = onLong
  })

  const signal = (blink: boolean) => {
    if (pausedRef.current) {
      pausedRef.current = false
      lastFace.current = null
      setPaused(false)
    } else {
      setSelects((n) => n + 1)
      onSelectRef.current(blink)
    }
  }
  const signalRef = useRef(signal)
  useEffect(() => {
    signalRef.current = signal
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return
      e.preventDefault()
      signalRef.current(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const { videoRef, status, error } = useFaceBlink(({ t, score }) => {
    if (score === null) {
      setProgress(0)
      setClosedAt(null)
      machine.current = initialBlink
      lastFace.current ??= t
      if (facePause && !pausedRef.current && t - lastFace.current >= NO_FACE_PAUSE_MS) {
        pausedRef.current = true
        setPaused(true)
      }
      return
    }
    lastFace.current = t
    const r = stepBlink(machine.current, score, t, blink)
    setProgress(r.progress)
    if ((machine.current.phase === 'open') !== (r.state.phase === 'open')) setClosedAt(r.state.phase === 'open' ? null : t)
    if (onLongRef.current) {
      const h = stepHold(hold.current, machine.current.phase, r.state.phase, t)
      hold.current = h.hold
      if (h.action === 'press') signal(true)
      if (h.action === 'toggle') onLongRef.current()
    } else if (r.select) signal(true)
    machine.current = r.state
  }, camera)

  return { videoRef, status, error, progress, paused, closedAt, selects }
}
