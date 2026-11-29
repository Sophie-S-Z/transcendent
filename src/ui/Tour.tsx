// The getting started tour. It shows on the first visit, and the setup screen can show it again.
// It works like the app: the highlight moves between its cards, and a held blink, any key, or a click selects.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useScan, useScanTimer } from '../input/useScan'
import { useSignal } from '../input/useSignal'
import type { Settings } from '../settings'
import { Card } from './Card'
import { chime, click, speak } from './sound'

/** One step. target is the data-tour value of the part of the setup screen that the step lights. */
type Step = { title: string; body: string; target?: string }

const STEPS: Step[] = [
  {
    title: 'Welcome to Transcendent',
    body: 'You can write, reply, and call for help with one signal. This tour shows the main parts in about one minute.',
    target: 'welcome',
  },
  {
    title: 'Choose with one blink',
    body: 'A light moves from card to card. When the card you want is lit, close your eyes and hold until you hear the chime. Normal blinks do nothing. A key, a switch, or a click also works. Try it on Next below.',
  },
  {
    title: 'Teach the app your blink',
    body: 'Calibrate my blink sets how long you hold your eyes closed to choose. Do it one time before you start. Turn the camera off to use only a key or a switch.',
    target: 'blink',
  },
  {
    title: 'Make it yours',
    body: 'Add your name and the name of your caregiver. Write the phrases you say most. They come first in your replies, so one blink sends them.',
    target: 'custom',
  },
  {
    title: 'Get help fast',
    body: 'Call for help is in the app at all times. Pair a phone here, and the alert also goes to that phone.',
    target: 'phone',
  },
  {
    title: 'Set the speed',
    body: 'If the light moves too fast, make the highlight speed slower. You can also change the theme, the text size, and the sounds here, or in Preferences in the app.',
    target: 'comfort',
  },
  {
    title: 'You are ready',
    body: 'Select Start to open the app. The large top card is the action the app thinks you want next. Select Exit to come back here. The tour button at the bottom of this page shows this tour again.',
    target: 'start',
  },
]

type Shape = { top: number; left: number; width: number; height: number; radius: number }
/** The time for the ring and the card to move to the next step. */
const MOVE_MS = 450
const ease = (t: number) => 1 - (1 - t) ** 4
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** The space between the light ring and its target. It is smaller on a narrow screen, so the ring stays on the screen. */
const pad = () => (innerWidth < 640 ? 12 : 16)

/** The ring around el. Its radius is the radius of el plus the space, so the two corners have one center. No el gives a point at the center. */
function shapeOf(el: Element | null): Shape {
  if (!el) return { top: innerHeight / 2, left: innerWidth / 2, width: 0, height: 0, radius: 0 }
  const p = pad()
  const { top, left, width, height } = el.getBoundingClientRect()
  // A target with square corners takes the corner of the cards.
  const radius = (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20) + p
  return { top: top - p, left: left - p, width: width + 2 * p, height: height + 2 * p, radius }
}

/** How far the page scrolls to put a target near the top of the screen. It is 0 when the target is already there. */
function scrollFor(r: DOMRect) {
  const margin = pad() + 24
  if (r.top >= margin && r.top <= innerHeight * 0.25) return 0
  const room = document.documentElement.scrollHeight - innerHeight - scrollY
  return Math.min(Math.max(r.top - margin, -scrollY), room)
}

/**
 * Scrolls the target near the top of the screen, and moves the ring from the last target to this one.
 * Each frame reads both places again, so the ring stays on its target during the scroll.
 */
function useSpot(target: string | undefined, spot: RefObject<HTMLDivElement | null>) {
  const last = useRef<Element | null>(null)
  useEffect(() => {
    const el = target ? document.querySelector(`[data-tour="${target}"]`) : null
    const from = last.current
    last.current = el
    const by = el ? scrollFor(el.getBoundingClientRect()) : 0
    if (by) scrollBy({ top: by, behavior: reduced() ? 'instant' : 'smooth' })
    const start = performance.now()
    const still = reduced()
    let raf = 0
    const frame = (now: number) => {
      const t = still ? 1 : ease(Math.min(1, (now - start) / MOVE_MS))
      const a = shapeOf(from)
      const b = shapeOf(el)
      const style = spot.current?.style
      if (style) {
        for (const k of ['top', 'left', 'width', 'height'] as const) style[k] = `${a[k] + (b[k] - a[k]) * t}px`
        style.borderRadius = `${a.radius + (b.radius - a.radius) * t}px`
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [target, spot])
}

export function Tour({ settings, onClose }: { settings: Settings; onClose: () => void }) {
  const [step, setStep] = useState(0)
  const { title, body, target } = STEPS[step]
  const last = step === STEPS.length - 1
  const spot = useRef<HTMLDivElement>(null)
  useSpot(target, spot)
  const scan = useScan({ kind: 'tour' })
  const next = () => {
    if (last) return onClose()
    setStep(step + 1)
    scan.restart()
  }
  const items = last
    ? [{ label: 'Done', run: onClose }]
    : [
        { label: 'Next', run: next },
        { label: 'Skip tour', run: onClose },
      ]

  const onSelect = (blink: boolean) => {
    if (settings.sound) (blink ? chime : click)()
    items[scan.index]?.run()
  }
  // The tour does not pause without a face: the caregiver often reads it away from the camera.
  const { videoRef, progress, status, closedAt, selects } = useSignal(onSelect, settings.blink, settings.camera, undefined, false)
  const { ms, spent } = useScanTimer(scan, items.length, { stepMs: settings.stepMs, paused: false, closedAt, selects, graceMs: settings.graceMs })

  // Escape closes the tour. This listener runs before the one of useSignal, so Escape is not a select.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopImmediatePropagation()
      close.current()
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [])

  const { readAloud } = settings
  useEffect(() => {
    if (readAloud) speak(`${title}. ${body}`)
  }, [readAloud, title, body])

  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => dialog.current?.focus(), [])

  // On a narrow screen, the card goes to the top when its target ends in the lower half after the scroll.
  // On a wide screen, the card goes to the column that does not hold the target.
  // It reads the page one time for each step, before the scroll starts, so the card does not jump during the scroll.
  const place = useMemo(() => {
    const r = target ? document.querySelector(`[data-tour="${target}"]`)?.getBoundingClientRect() : undefined
    if (!r) return 'bottom-4'
    const top = r.top - scrollFor(r)
    const side = r.left + r.width / 2 < innerWidth / 2 ? 'lg:left-auto lg:right-10 lg:w-lg' : 'lg:right-auto lg:left-10 lg:w-lg'
    return `${top > innerHeight * 0.45 ? 'top-4 lg:top-auto lg:bottom-4' : 'bottom-4'} ${side}`
  }, [target])

  // When the card changes its place, it glides from the old place to the new one.
  const was = useRef({ place, rect: null as DOMRect | null })
  useLayoutEffect(() => {
    const d = dialog.current
    if (!d) return
    const now = d.getBoundingClientRect()
    const old = was.current
    was.current = { place, rect: now }
    if (old.place === place || !old.rect || reduced()) return
    d.animate([{ translate: `${old.rect.left - now.left}px ${old.rect.top - now.top}px` }, { translate: '0 0' }], {
      duration: MOVE_MS,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
  })

  return (
    <>
      <div ref={spot} aria-hidden data-on={target ? '' : undefined} className="tour-spot" />
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className={`glass fixed inset-x-4 z-50 mx-auto flex max-w-lg flex-col gap-4 rounded-outer border border-edge p-5 outline-none sm:p-8 ${place}`}
      >
        <div className="flex min-h-8 items-center gap-4">
          <p className="caption mr-auto">
            Step {step + 1} of {STEPS.length}
          </p>
          {settings.camera && status === 'ready' && (
            <span className="caption flex items-center gap-2">
              <span aria-hidden className="dot" style={{ background: 'var(--color-tour)' }} />
              Camera on
            </span>
          )}
          {settings.camera && <video ref={videoRef} muted playsInline className="h-10 w-14 -scale-x-100 rounded-lg object-cover" />}
        </div>
        <div key={step} aria-live="polite" className="enter flex flex-col gap-2">
          <h2 id="tour-title" className="display text-body sm:text-heading">
            {title}
          </h2>
          <p id="tour-body" className="text-base text-muted sm:text-lg">
            {body}
          </p>
        </div>
        <div className={`grid gap-3 ${items.length > 1 ? 'grid-cols-2' : ''}`}>
          {items.map((it, i) => (
            <button key={it.label} onClick={it.run} className="tour-card rounded-inner text-left">
              <Card compact label={it.label} highlight={i === scan.index} progress={progress} ms={ms} spent={spent} closed={closedAt !== null} />
            </button>
          ))}
        </div>
        <div aria-hidden className="flex justify-center gap-2">
          {STEPS.map((s, i) => (
            <span key={s.title} className={`h-2 rounded-full transition-[width,background-color] duration-(--dur-medium) ${i === step ? 'w-6 bg-ink' : 'w-2 bg-edge'}`} />
          ))}
        </div>
      </div>
    </>
  )
}
