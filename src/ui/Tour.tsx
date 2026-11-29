// The getting started tour. It shows on the first visit, and the setup screen can show it again.
// It works like the app: the highlight moves between its cards, and a held blink, any key, or a click selects.
import { useEffect, useRef, useState } from 'react'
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

type Box = { top: number; left: number; width: number; height: number }
/** The space between the light ring and its target. */
const PAD = 8
/** The space above a target after the tour scrolls to it. */
const MARGIN = 24

function boxOf(el: Element | null): Box | null {
  if (!el) return null
  const { top, left, width, height } = el.getBoundingClientRect()
  return { top: top - PAD, left: left - PAD, width: width + 2 * PAD, height: height + 2 * PAD }
}
const same = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height)

/** Scrolls the target near the top of the screen and follows its place on each frame, also during the scroll. */
function useSpot(target: string | undefined) {
  const [box, setBox] = useState<Box | null>(null)
  useEffect(() => {
    const el = target ? document.querySelector(`[data-tour="${target}"]`) : null
    const top = el?.getBoundingClientRect().top
    if (top !== undefined && (top < MARGIN || top > innerHeight * 0.25)) {
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
      scrollBy({ top: top - MARGIN, behavior: smooth ? 'smooth' : 'instant' })
    }
    let raf = 0
    const follow = () => {
      const next = boxOf(el)
      setBox((b) => (same(b, next) ? b : next))
      raf = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(raf)
  }, [target])
  return box
}

export function Tour({ settings, onClose }: { settings: Settings; onClose: () => void }) {
  const [step, setStep] = useState(0)
  const { title, body, target } = STEPS[step]
  const last = step === STEPS.length - 1
  const box = useSpot(target)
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

  // On a narrow screen, the card goes to the top when its target is in the lower half.
  // On a wide screen, the card goes to the column that does not hold the target.
  const atTop = !!box && box.top > innerHeight * 0.45
  const side = !box ? '' : box.left + box.width / 2 < innerWidth / 2 ? 'lg:left-auto lg:right-10 lg:w-lg' : 'lg:right-auto lg:left-10 lg:w-lg'
  const place = atTop ? 'top-4 lg:top-auto lg:bottom-4' : 'bottom-4'

  return (
    <>
      <div
        aria-hidden
        data-on={box ? '' : undefined}
        className="tour-spot"
        style={box ?? { top: '50%', left: '50%', width: 0, height: 0 }}
      />
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className={`glass fixed inset-x-4 z-50 mx-auto flex max-w-lg flex-col gap-4 rounded-outer border border-edge p-5 outline-none sm:p-8 ${place} ${side}`}
      >
        <div className="flex min-h-8 items-center gap-4">
          <p className="caption mr-auto">
            Step {step + 1} of {STEPS.length}
          </p>
          {settings.camera && status === 'ready' && (
            <span className="caption flex items-center gap-2">
              <span aria-hidden className="dot" />
              Camera on
            </span>
          )}
          {settings.camera && <video ref={videoRef} muted playsInline className="h-10 -scale-x-100 rounded-lg" />}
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
