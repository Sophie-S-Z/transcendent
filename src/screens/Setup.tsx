// The setup screen for the caregiver. It uses the mouse.
import { useMemo, useState, type ReactNode } from 'react'
import qrcode from 'qrcode-generator'
import { newTopic, sendAlert, topicUrl } from '../core/alert'
import { GRACE_MAX_MS, PHRASES_MAX, STEP_MAX_MS, STEP_MIN_MS, TEXT_SIZES, THEMES, type Settings } from '../settings'
import { loadLog, MODE_HINT, MODE_LABEL, type Mode } from '../eval/log'
import { scenarioById, SCENARIOS } from '../eval/scenarios'
import { ChromeMark } from '../ui/Shaders'

export type Next = 'calibrate' | 'use' | 'session' | 'results' | 'probe'

const MODES: Mode[] = ['tier0', 'tier1', 'baseline']
const PLACEHOLDERS = ['Please open the window', 'Could I have some water?', 'Please turn me onto my side']

const row = 'flex min-h-16 items-center justify-between gap-6 py-3'

function greeting(name: string) {
  const h = new Date().getHours()
  const part = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}

export function Setup({ settings, onChange, onNext }: { settings: Settings; onChange: (s: Settings) => void; onNext: (n: Next) => void }) {
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })
  const scenario = scenarioById(settings.scenario)
  // The setup scenario has no workspace tasks. Its 2 steps tick here when they are done.
  const checklist: [string, boolean][] = [
    ['Calibrate and pass the 1-minute reading test', loadLog().some((r) => r.task === 'gate-a' && r.completed)],
    ['Set the highlight speed to 1.5 s', settings.stepMs === 1500],
  ]
  // One empty field after the last phrase, up to 3. Empty phrases are not kept.
  const phrases = settings.phrases.length < PHRASES_MAX ? [...settings.phrases, ''] : settings.phrases
  const setPhrase = (i: number, text: string) => {
    const next = [...settings.phrases]
    next[i] = text
    set({ phrases: next.filter((p) => p.trim()) })
  }
  const name = settings.userName.trim()

  return (
    <main className="mx-auto grid min-h-dvh max-w-6xl grid-cols-[minmax(0,1fr)] gap-10 px-4 py-10 sm:px-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-16">
      <section className="flex flex-col items-start gap-10 lg:sticky lg:top-16 lg:self-start">
        {/* The mark is still while the tour uses the camera. */}
        <ChromeMark size={168} live={settings.tourSeen || !settings.camera} />
        <div data-tour="welcome" className="flex flex-col gap-5">
          <p className="caption flex items-center gap-3">
            <span aria-hidden className="dot" />
            {greeting(name)}
          </p>
          <h1 className="display text-hero">
            Say it with one blink.
          </h1>
          <p className="max-w-[34ch] text-xl text-muted">
            Hold a blink to choose the lit card. Any key or switch works too. Nothing you see or say leaves this device.
          </p>
        </div>
        <div data-tour="start" className="flex w-full flex-col gap-3 sm:w-auto">
          <button className="btn lit min-h-18 px-16 text-body" onClick={() => onNext('use')}>
            Start
          </button>
          <p className="text-base text-muted">For everyday use. Nothing is timed or recorded.</p>
        </div>
      </section>

      <div className="flex flex-col gap-6 text-lg">
        <Group title="Your blink" tour="blink">
          <label className={row}>
            <span>The camera only sees when your eyes close, and no video leaves this device.</span>
            <input type="checkbox" className="switch" checked={settings.camera} onChange={(e) => set({ camera: e.target.checked })} />
          </label>
          {settings.camera && (
            <div className={`${row} flex-wrap`}>
              <span className="flex flex-col gap-1">
                <span>
                  Hold time <span className="text-muted">{(settings.blink.holdMs / 1000).toFixed(2)} s</span>
                </span>
                <span className="text-base text-muted">Close your eyes this long to choose. Normal blinks are shorter, so they do nothing.</span>
              </span>
              <button className="btn btn-ghost" onClick={() => onNext('calibrate')}>
                Calibrate my blink
              </button>
            </div>
          )}
        </Group>

        <Group title="Custom" tour="custom">
          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <Field label="Your first name" value={settings.userName} onChange={(userName) => set({ userName })} />
            <Field label="Caregiver’s first name" value={settings.caregiverName} onChange={(caregiverName) => set({ caregiverName })} />
          </div>
          <div role="group" aria-labelledby="phrases-label" className="flex flex-col gap-3 py-4">
            <span id="phrases-label">My phrases</span>
            <p id="phrases-note" className="-mt-1 text-base text-muted">
              Write up to {PHRASES_MAX} things you say often. When you answer your caregiver’s message, these replies come first,
              so one blink sends them.
            </p>
            {phrases.map((p, i) => (
              <input
                key={i}
                value={p}
                onChange={(e) => setPhrase(i, e.target.value)}
                placeholder={PLACEHOLDERS[i]}
                aria-label={`Phrase ${i + 1}`}
                aria-describedby="phrases-note"
                className="field"
              />
            ))}
          </div>
        </Group>

        <Group title="Help on a phone" tour="phone">
          <Phone topic={settings.alertTopic} onChange={(alertTopic) => set({ alertTopic })} />
        </Group>

        <Group title="Comfort" tour="comfort">
          <div className="flex flex-col gap-3 py-4">
            <span id="theme-label">Theme</span>
            <div role="radiogroup" aria-labelledby="theme-label" className="grid gap-2 sm:grid-cols-3">
              {THEMES.map(([id, label]) => (
                <Option key={id} name="theme" checked={settings.theme === id} onSelect={() => set({ theme: id })}>
                  <span
                    aria-hidden
                    className="size-6 shrink-0 rounded-full border border-edge"
                    style={{ background: `var(--swatch-${id})` }}
                  />
                  {label}
                </Option>
              ))}
            </div>
          </div>
          <Choice
            label="Text size"
            name="text"
            value={settings.textSize}
            options={TEXT_SIZES}
            onChange={(textSize) => set({ textSize })}
          />
          <Choice
            label="Highlight"
            name="highlight"
            value={settings.highlight}
            options={[
              ['fill', 'Fill'],
              ['outline', 'Thick outline'],
            ]}
            onChange={(highlight) => set({ highlight })}
          />
          <Slider
            label="Highlight speed"
            value={`${(settings.stepMs / 1000).toFixed(1)} s on each card`}
            min={STEP_MIN_MS}
            max={STEP_MAX_MS}
            step={100}
            current={settings.stepMs}
            onChange={(stepMs) => set({ stepMs })}
          />
          <Slider
            label="Reaction grace"
            value={`${settings.graceMs} ms`}
            min={0}
            max={GRACE_MAX_MS}
            step={50}
            current={settings.graceMs}
            onChange={(graceMs) => set({ graceMs })}
            note="A blink just after the highlight moves on still picks the card before it."
          />
          <Toggle
            label="Speak what I pick"
            note="The device says each card you choose out loud."
            checked={settings.voice}
            onChange={(voice) => set({ voice })}
          />
          <Toggle
            label="Read each item aloud"
            note="The device says each card as the highlight reaches it, for users who cannot see the screen well."
            checked={settings.readAloud}
            onChange={(readAloud) => set({ readAloud })}
          />
          <Toggle label="Sounds" note="A chime when a blink selects, so you know you can open your eyes." checked={settings.sound} onChange={(sound) => set({ sound })} />
        </Group>

        <Group>
          <div className={`${row} flex-wrap`}>
            <span className="flex flex-col gap-1">
              Getting started tour
              <span className="text-base text-muted">A short guide to the main parts of the app.</span>
            </span>
            <button className="btn btn-ghost" onClick={() => set({ tourSeen: false })}>
              Show the tour
            </button>
          </div>
          <div className={`${row} flex-wrap`}>
            <span className="flex flex-col gap-1">
              Other apps and web pages
              <span className="text-base text-muted">Free apps for Windows, macOS, and Chrome.</span>
            </span>
            <a className="btn btn-ghost" href="https://github.com/Sophie-S-Z/transcendent#install" target="_blank" rel="noreferrer">
              Get the apps
            </a>
          </div>
          <Toggle
            label="Test mode"
            note="For research sessions. It shows timed tasks, results, and the model speed test."
            checked={settings.testMode}
            onChange={(testMode) => set({ testMode })}
          />
          {settings.testMode && (
            <div className="flex flex-col gap-6 py-4">
              <p className="text-base text-muted">
                “Start” at the top is for everyday use, and it records nothing. A test session adds an observer bar: you pick a task, the
                user does it, and Results keeps the signals and the time, done or not.
              </p>
              <label className="flex flex-col gap-2">
                1. Scenario
                <select value={scenario.id} onChange={(e) => set({ scenario: e.target.value })} className="field">
                  {SCENARIOS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <span className="text-base text-muted">
                  {scenario.profile} Signal: {scenario.signal.toLowerCase()}.
                </span>
              </label>
              {scenario.id === 'setup' && (
                <ul className="flex flex-col gap-1 text-base">
                  {checklist.map(([label, done]) => (
                    <li key={label}>
                      <span aria-hidden className={`inline-block w-6 ${done ? 'text-accent' : 'text-muted'}`}>
                        {done ? '✓' : '○'}
                      </span>
                      {label}
                      <span className="sr-only">{done ? ', done' : ', not done'}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-col gap-2">
                <span id="mode-label">2. How the app picks the cards</span>
                <div role="radiogroup" aria-labelledby="mode-label" aria-describedby="mode-hint" className="grid gap-2 sm:grid-cols-3">
                  {MODES.map((mode) => (
                    <Option key={mode} name="mode" checked={settings.mode === mode} onSelect={() => set({ mode })} hint={MODE_HINT[mode]}>
                      {MODE_LABEL[mode]}
                    </Option>
                  ))}
                </div>
                <span id="mode-hint" className="text-base text-muted">
                  {MODE_HINT[settings.mode]}
                </span>
              </div>
              <label className="flex flex-col gap-2">
                3. Tester
                <input
                  value={settings.tester}
                  onChange={(e) => set({ tester: e.target.value })}
                  placeholder="Name or code (optional)"
                  className="field"
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button className="btn lit" onClick={() => onNext('session')}>
                  Start test session
                </button>
                <button className="btn btn-ghost" onClick={() => onNext('results')}>
                  Results
                </button>
                <button className="btn btn-ghost" onClick={() => onNext('probe')} title="Measures how fast the Tier 1 model ranks on this device.">
                  Model speed test
                </button>
              </div>
            </div>
          )}
        </Group>
      </div>
    </main>
  )
}

/** A section of settings. tour is the name the getting started tour uses to light it. */
function Group({ title, tour, children }: { title?: string; tour?: string; children: ReactNode }) {
  return (
    <section data-tour={tour} className="glass rounded-outer border border-line px-6 py-4 sm:px-10 sm:py-6">
      {title && <h2 className="display pt-2 pb-2 text-heading">{title}</h2>}
      <div className="flex flex-col divide-y divide-line">{children}</div>
    </section>
  )
}

/** Pairs a phone through ntfy. The QR code opens the topic in the ntfy app. */
function Phone({ topic, onChange }: { topic: string; onChange: (topic: string) => void }) {
  const [test, setTest] = useState('')
  const url = topicUrl(topic)
  const qr = useMemo(() => {
    if (!topic) return ''
    const code = qrcode(0, 'M')
    code.addData(url)
    code.make()
    return `data:image/svg+xml,${encodeURIComponent(code.createSvgTag({ scalable: true }))}`
  }, [topic, url])
  const pair = (next: string) => {
    setTest('')
    onChange(next)
  }

  if (!topic)
    return (
      <div className={`${row} flex-wrap`}>
        <span className="text-base text-muted">“Call for help” can also send an alert to a phone. Only the help text leaves this device.</span>
        <button className="btn btn-ghost" onClick={() => pair(newTopic())}>
          Pair a phone
        </button>
      </div>
    )
  return (
    <div className="flex flex-col gap-4 py-4">
      <p className="text-base text-muted">Install the free ntfy app on the phone, scan the code, and allow alerts.</p>
      <img src={qr} alt={`QR code for ${url}`} className="size-56 max-w-full rounded-inner" />
      <a href={url} target="_blank" rel="noreferrer" className="text-base break-all underline">
        {url}
      </a>
      <div className="flex flex-wrap gap-3">
        <button
          className="btn lit"
          onClick={async () => {
            setTest('Sending…')
            setTest((await sendAlert(topic, 'This is a test alert from Transcendent.')) ? 'The test alert is sent.' : 'The test alert failed. Check the network.')
          }}
        >
          Send a test alert
        </button>
        <button className="btn btn-ghost" onClick={() => pair('')}>
          Unpair
        </button>
      </div>
      <p role="status" className="text-base text-muted">
        {test}
      </p>
    </div>
  )
}

function Toggle({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`${row} cursor-pointer`}>
      <span className="flex flex-col gap-1">
        {label}
        {note && <span className="text-base text-muted">{note}</span>}
      </span>
      <input type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-2">
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" className="field" />
    </label>
  )
}

/** One radio as a tile. The checked tile takes an ink edge. A hint shows when the pointer rests on it. */
function Option({
  name,
  checked,
  onSelect,
  hint,
  children,
}: {
  name: string
  checked: boolean
  onSelect: () => void
  hint?: string
  children: ReactNode
}) {
  return (
    <label title={hint} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-inner border border-edge bg-surface px-4 text-base font-medium transition-[border-color,box-shadow] duration-(--dur-micro) has-checked:border-ink has-checked:shadow-[inset_0_0_0_1px_var(--color-ink)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onSelect} />
      {children}
    </label>
  )
}

function Choice<T extends string>({
  label,
  name,
  value,
  options,
  onChange,
}: {
  label: string
  name: string
  value: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <span id={`${name}-label`}>{label}</span>
      <div role="radiogroup" aria-labelledby={`${name}-label`} className="grid grid-cols-2 gap-2 sm:w-80">
        {options.map(([id, text]) => (
          <Option key={id} name={name} checked={value === id} onSelect={() => onChange(id)}>
            {text}
          </Option>
        ))}
      </div>
    </div>
  )
}

function Slider({
  label,
  value,
  note,
  current,
  onChange,
  ...range
}: {
  label: string
  value: string
  note?: string
  min: number
  max: number
  step: number
  current: number
  onChange: (v: number) => void
}) {
  return (
    <label className="flex flex-col gap-3 py-4">
      <span className="flex flex-wrap justify-between gap-x-4">
        {label}
        <span className="text-muted">{value}</span>
      </span>
      <input type="range" {...range} value={current} onChange={(e) => onChange(Number(e.target.value))} className="h-8" />
      {note && <span className="text-base text-muted">{note}</span>}
    </label>
  )
}
