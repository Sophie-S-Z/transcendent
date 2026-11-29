// The home loop: the one-signal interface (T7 to T13).
// A highlight moves through a list of items. One select runs the highlighted item.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { countKey, goalId, intentFor, rankHome, type Counts, type Intent } from '../core/predict'
import { loadEngine, rankWithModel, useModelRanking, type Engine } from '../core/tier1'
import { sendAlert } from '../core/alert'
import { applyAction, CAREGIVER, HELP_TEXT, helpAction, personalize, validActions, withCaregiver, type Action, type Workspace } from '../core/workspace'
import { appendLog, loadLog, median, MODE_LABEL, SESSION, testerName } from '../eval/log'
import { scenarioById, type Scenario } from '../eval/scenarios'
import { KEYBOARD_BEST, type Task } from '../eval/tasks'
import { useScan, useScanTimer } from '../input/useScan'
import { useSignal } from '../input/useSignal'
import { STEP_MAX_MS, STEP_MIN_MS, TEXT_SIZES, THEMES, type Settings } from '../settings'
import { acceptWord, draftsFor, keyItems, nextWords } from '../text/entry'
import { Card } from '../ui/Card'
import { DitherLoader } from '../ui/Shaders'
import { chime, click, speak } from '../ui/sound'
import { WorkspaceView } from './WorkspaceView'

type Layer =
  | { kind: 'home' }
  | { kind: 'categories' }
  | { kind: 'actions'; category: string }
  | { kind: 'drafts'; action: Action }
  | { kind: 'typing'; action?: Action; text: string; row: Row }
  | { kind: 'confirm'; action: Action; text?: string }
  | { kind: 'prefs' }
  | { kind: 'say' }

/** The open row of the keyboard: a key row, the row of word suggestions, or none. */
type Row = number | 'words' | null
type Item = { label: string; run: () => void; urgent?: boolean; speaks?: boolean }

type Trial = {
  task: Task
  t0: number
  startedAt: string
  signals: number
  errors: number
  steps: number
  topHits: number
  top5Hits: number
  end?: { ms: number; completed: boolean }
}

const UNDO_MS = 5000
// Predicted cards on the home screen. "Something else" is the fifth card. It shows the groups first, so a full miss stays short,
// and then the next 4 predictions, so a near miss costs one more select and no trip through a group.
const SHOWN = 4

// "Something else" groups every valid action. Help has its own item in every cycle.
const CATEGORIES: [string, (a: Action) => boolean][] = [
  ['Open an item', (a) => a.verb === 'open'],
  ['Write or reply', (a) => a.needsText],
  ['Change this item', (a) => !['open', 'go', 'delete', 'help'].includes(a.verb) && !a.needsText],
  ['Go to an app', (a) => a.verb === 'go'],
  ['Delete', (a) => a.verb === 'delete'],
]
/** The option after the current one, so one select steps through a short list. */
const nextOf = <T,>(list: [T, string][], now: T) => list[(list.findIndex(([v]) => v === now) + 1) % list.length]
const nameOf = <T,>(list: [T, string][], now: T) => list.find(([v]) => v === now)?.[1]
const onOff = (b: boolean) => (b ? 'on' : 'off')
const SELECTED_MS = 2000
const SAY = ['Yes', 'No', 'Thank you', 'Please wait', 'I am in pain', 'Please come here']

const inCategory = (ws: Workspace, name: string) => validActions(ws).filter(CATEGORIES.find(([n]) => n === name)![1])

/** Tier 1 order first, then the Tier 0 order for the rest. */
const merge = (ids: string[], tier0: Intent[]) => [
  ...ids.flatMap((id) => tier0.find((a) => a.id === id) ?? []),
  ...tier0.filter((a) => !ids.includes(a.id)),
]

export function Loop({
  settings,
  session,
  onChange,
  onExit,
}: {
  settings: Settings
  session: boolean
  onChange: (s: Settings) => void
  onExit: () => void
}) {
  const { mode, stepMs } = settings
  const baseline = mode === 'baseline'
  const scenario = scenarioById(settings.scenario)
  // Every mode uses the caregiver's name. The test session leaves out the user's phrases, so the measured reply lists stay the same.
  const personal = (w: Workspace) => personalize(w, settings.caregiverName, session ? [] : settings.phrases)
  const [ws, setWs] = useState(() => personal(scenario.workspace()))
  const scan = useScan<Layer>({ kind: 'home' })
  const { layer, index, setIndex, version, go, now } = scan
  const [history, setHistory] = useState<Workspace[]>([])
  const [undo, setUndo] = useState<string | null>(null)
  const [glow, setGlow] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [alertStatus, setAlertStatus] = useState('')
  const [trial, setTrial] = useState<Trial | null>(null)
  const [holdout, setHoldout] = useState('')
  const [counts, setCounts] = useState<Counts>({})

  // Tier 1 loads while the user works. Until it is ready, Tier 0 ranks (T16).
  const [engine, setEngine] = useState<Engine | null>(null)
  const [modelStatus, setModelStatus] = useState('')
  useEffect(() => {
    if (mode !== 'tier1') return
    let live = true
    const loading = loadEngine((text) => live && setModelStatus(text))
    loading.then((e) => live && setEngine(e)).catch((e: unknown) => live && setModelStatus(`Model error, Tier 0 ranks: ${String(e)}`))
    // Each visit loads a new engine, so the old one gives back its GPU memory.
    return () => {
      live = false
      loading.then((e) => e.unload()).catch(() => {})
    }
  }, [mode])

  // The caregiver has a fixed item on the home screen, so the ranked cards leave out the reply to the caregiver.
  const careGoal = `reply:${CAREGIVER}`
  const tier0 = useMemo(() => rankHome(ws, counts).filter((a) => goalId(a) !== careGoal), [ws, counts, careGoal])
  // After 1.5 s the model stops, and Tier 0 ranks. The scan starts again on the first card.
  const ids = useModelRanking(engine, tier0, (e) => rankWithModel(e, ws, tier0.filter((a) => !a.path)), () => {
    if (layer.kind === 'home') scan.restart()
  })
  const ranked = ids && merge(ids, tier0)
  const thinking = ranked === null

  const home = () => go({ kind: 'home' })
  type Counter = 'signals' | 'errors' | 'steps' | 'topHits' | 'top5Hits'
  const addToTrial = (change: Partial<Record<Counter, number>>) =>
    setTrial((t) => {
      if (!t || t.end) return t
      const next = { ...t }
      for (const [k, v] of Object.entries(change)) next[k as Counter] += v
      return next
    })

  const endTrial = (completed: boolean, when: (t: Trial) => boolean = () => true) =>
    setTrial((t) => (t && !t.end && when(t) ? { ...t, end: { ms: Math.round(performance.now() - t.t0), completed } } : t))

  // Each ended trial goes to the session log one time.
  const save = (t: Trial & { end: NonNullable<Trial['end']> }) => {
    const { task, end, t0: _, ...counters } = t
    appendLog({ session: SESSION, tester: testerName(settings.tester), mode, task: task.id, ...counters, ...end, scenario: scenario.id })
  }
  const saved = useRef<Trial | null>(null)
  useEffect(() => {
    if (!trial?.end || saved.current === trial) return
    saved.current = trial
    save({ ...trial, end: trial.end })
  })
  // A trial that is still open when the observer exits or closes the page goes to the log as not completed.
  const leave = useRef(() => {})
  useEffect(() => {
    leave.current = () => {
      if (!trial || trial.end) return
      save({ ...trial, end: { ms: Math.round(performance.now() - trial.t0), completed: false } })
      setTrial(null)
    }
  })
  useEffect(() => {
    const onHide = () => leave.current()
    addEventListener('pagehide', onHide)
    return () => {
      removeEventListener('pagehide', onHide)
      onHide()
    }
  }, [])

  /** Runs a on the state `from`. Undo goes back to the state before the select, so it also undoes the trip of an intent. */
  const run = (a: Action, text?: string, from = ws) => {
    const next = applyAction(from, { id: a.id, text })
    // "Call for help" also alerts the paired phone. Test sessions send no alert, so they stay offline.
    if (a.verb === 'help' && settings.alertTopic && !session) {
      setAlertStatus('Sending the alert to the phone…')
      sendAlert(settings.alertTopic, HELP_TEXT).then((ok) =>
        setAlertStatus(ok ? 'Alert sent to the phone' : 'Alert failed. The message is in the chat.'),
      )
    }
    setCounts((c) => ({ ...c, [countKey(a)]: (c[countKey(a)] ?? 0) + 1 }))
    if (a.reversible) {
      setHistory((h) => [...h, ws])
      setUndo(a.label)
    } else setUndo(null)
    setWs(next)
    home()
    endTrial(true, (t) => t.task.done(next))
  }

  const withText = (a: Action, text: string) => (a.reversible ? run(a, text) : go({ kind: 'confirm', action: a, text }))

  /** Selects an action or an intent. An intent first makes its trip, so the workspace shows the item of the goal. */
  const pick = (picked: Intent) => {
    if (picked !== helpAction && ranked && !baseline) {
      const rank = ranked.findIndex((r) => r.id === picked.id)
      addToTrial({ steps: 1, topHits: rank === 0 ? 1 : 0, top5Hits: rank >= 0 && rank < SHOWN ? 1 : 0 })
    }
    const from = picked.path?.reduce((w, id) => applyAction(w, { id }), ws) ?? ws
    const a = picked.path ? { ...picked, id: goalId(picked) } : picked
    if (a.reversible && !a.needsText) return run(a, undefined, from)
    setWs(from)
    if (a.needsText) {
      const drafts = baseline ? [] : draftsFor(from, a)
      go(drafts.length ? { kind: 'drafts', action: a } : { kind: 'typing', action: a, text: '', row: null })
    } else go({ kind: 'confirm', action: a })
  }

  const cancel = () => {
    addToTrial({ errors: 1 })
    home()
  }

  // The Undo bar stays for 5 seconds after each reversible action (T10).
  useEffect(() => {
    if (!undo) return
    // The Undo item is first on the home screen. When it goes, the highlight stays on the same item.
    const id = setTimeout(() => {
      setUndo(null)
      if (now.current.kind === 'home') setIndex((i) => Math.max(0, i - 1))
    }, UNDO_MS)
    return () => clearTimeout(id)
  }, [undo, history, now, setIndex])

  const doUndo = () => {
    setWs(history.at(-1)!)
    setHistory((h) => h.slice(0, -1))
    setUndo(null)
    addToTrial({ errors: 1 })
    home()
  }

  const categoryItems: Item[] = CATEGORIES.filter(([name]) => inCategory(ws, name).length).map(([name]) => ({
    label: name,
    run: () => go({ kind: 'actions', category: name }),
  }))
  const helpItem: Item = { label: 'Call for help', run: () => pick(helpAction), urgent: true }
  // The caregiver is always one select from home, with the trip to the chat in that select.
  const care = intentFor(ws, careGoal)
  const careName = ws.threads.find((t) => t.id === CAREGIVER)?.contact
  const careItem: Item[] = care && careName ? [{ label: `Message ${careName}`, run: () => pick(care) }] : []
  const cards = (from: number, to: number): Item[] => (ranked ?? []).slice(from, to).map((a) => ({ label: a.label, run: () => pick(a) }))
  // A phrase to the person in the room is not a workspace action, so it does not change counts, history, or Undo.
  const sayAloud = (text: string) => {
    speak(text)
    setSelected(text)
    home()
  }
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })
  const speed = (by: number) => set({ stepMs: Math.min(STEP_MAX_MS, Math.max(STEP_MIN_MS, stepMs + by)) })

  const items: Item[] = (() => {
    switch (layer.kind) {
      case 'home':
        return [
          ...(undo ? [{ label: `Undo: ${undo}`, run: doUndo }] : []),
          ...(baseline
            ? categoryItems
            : [
                ...cards(0, SHOWN),
                { label: 'Something else', run: () => go({ kind: 'categories' }) },
                ...(session ? [] : [{ label: 'Say aloud', run: () => go({ kind: 'say' }) }]),
                ...careItem,
              ]),
          helpItem,
        ]
      case 'categories':
        return [
          ...categoryItems,
          ...cards(SHOWN, 2 * SHOWN),
          { label: 'Preferences', run: () => go({ kind: 'prefs' }) },
          helpItem,
          { label: 'Back', run: home },
        ]
      case 'prefs':
        // Each select changes one preference, and the highlight stays, so the user can select it again.
        return [
          { label: `Slower highlight (${(stepMs / 1000).toFixed(1)} s)`, run: () => speed(300) },
          { label: 'Faster highlight', run: () => speed(-300) },
          { label: `Look: ${nameOf(THEMES, settings.theme)}`, run: () => set({ theme: nextOf(THEMES, settings.theme)[0] }) },
          { label: `Text: ${nameOf(TEXT_SIZES, settings.textSize)}`, run: () => set({ textSize: nextOf(TEXT_SIZES, settings.textSize)[0] }) },
          { label: `Speak what I pick: ${onOff(settings.voice)}`, run: () => set({ voice: !settings.voice }) },
          { label: `Read each item aloud: ${onOff(settings.readAloud)}`, run: () => set({ readAloud: !settings.readAloud }) },
          { label: 'Back', run: home },
        ]
      case 'say':
        return [
          ...[...new Set([...settings.phrases.map((p) => p.trim()).filter(Boolean), ...SAY])].map((p) => ({ label: p, run: () => sayAloud(p), speaks: true })),
          { label: 'Write my own', run: () => go({ kind: 'typing', text: '', row: null }) },
          { label: 'Back', run: home },
        ]
      case 'actions':
        return [
          ...inCategory(ws, layer.category).map((a) => ({ label: a.label, run: () => pick(a) })),
          { label: 'Back', run: baseline ? home : () => go({ kind: 'categories' }) },
        ]
      case 'drafts':
        return [
          ...draftsFor(ws, layer.action).map((d) => ({ label: d, run: () => withText(layer.action, d) })),
          { label: 'Write my own', run: () => go({ kind: 'typing', action: layer.action, text: '', row: null }) },
          { label: 'Cancel', run: cancel },
        ]
      case 'typing': {
        const set = (text: string, row: Row) => go({ ...layer, text, row })
        // The word suggestions are one row, so each letter row waits for one item and not for four.
        const words = baseline ? [] : nextWords(layer.text, ws)
        if (layer.row === 'words') return words.map((w) => ({ label: w, run: () => set(acceptWord(layer.text, w), null) }))
        const done = () => (layer.action ? withText(layer.action, layer.text) : sayAloud(layer.text.trim()))
        const keys = keyItems(layer.text, layer.row, set, done)
        if (layer.row !== null) return keys
        return [
          ...(words.length ? [{ label: words.join(' · '), run: () => set(layer.text, 'words') }] : []),
          ...keys,
          { label: 'Cancel', run: cancel },
        ]
      }
      case 'confirm':
        // Cancel is first, so a fast double signal cannot confirm (T9).
        return [
          { label: 'Cancel', run: cancel },
          { label: `Confirm: ${layer.action.label}`, run: () => run(layer.action, layer.text) },
        ]
    }
  })()

  // A blink select plays the chime and speaks the label while the eyes are still closed. A key press clicks.
  const onSelect = (blink: boolean) => {
    const item = items[index]
    if (!item) return
    if (settings.sound) (blink ? chime : click)()
    // A phrase item speaks in its own run, so the blink voice does not say it two times.
    if (blink && settings.voice && !item.speaks) speak(item.label)
    addToTrial({ signals: 1 })
    setGlow(true)
    setTimeout(() => setGlow(false), 250)
    setSelected(item.label)
    item.run()
  }

  useEffect(() => {
    if (!selected) return
    const id = setTimeout(() => setSelected(null), SELECTED_MS)
    return () => clearTimeout(id)
  }, [selected])

  const { videoRef, progress, paused, status, error, closedAt, selects } = useSignal(onSelect, settings.blink, settings.camera)

  // The highlight moves in rank order at the speed the user sets (T7). It locks while the eyes are closed.
  const { ms, spent } = useScanTimer(scan, items.length, { stepMs, paused, closedAt, selects, graceMs: settings.graceMs })
  const closed = closedAt !== null

  // Auditory scanning: the voice names each item when the highlight arrives and the eyes are open.
  const label = items[index]?.label
  useEffect(() => {
    if (settings.readAloud && !closed && !paused && label) speak(label)
  }, [settings.readAloud, closed, paused, label, index, version])

  const startTrial = (task: Task) => {
    setWs(personal(task.start()))
    setHistory([])
    setUndo(null)
    setCounts({})
    home()
    setTrial({ task, t0: performance.now(), startedAt: new Date().toISOString(), signals: 0, errors: 0, steps: 0, topHits: 0, top5Hits: 0 })
  }

  // Next to the live count, the baseline for the same task: the measured median when the log has one, else the simulated best case.
  const taskId = trial?.task.id
  const keyboard = useMemo(() => {
    if (baseline || scenario.id !== 'eval' || typeof taskId !== 'number') return null
    const measured = loadLog()
      .filter((r) => r.mode === 'baseline' && r.completed && r.task === taskId && (r.scenario ?? 'eval') === 'eval')
      .map((r) => r.signals)
    return measured.length
      ? { signals: median(measured), label: 'on the keyboard, measured' }
      : { signals: KEYBOARD_BEST[taskId], label: 'on the keyboard, best case' }
  }, [baseline, scenario.id, taskId])

  const title = {
    home: baseline ? 'Choose a group' : 'Next action',
    categories: 'Something else',
    actions: layer.kind === 'actions' ? layer.category : '',
    drafts: 'Choose a reply',
    typing: 'Write',
    confirm: 'Confirm',
    prefs: 'Preferences',
    say: 'Say aloud',
  }[layer.kind]

  return (
    <main className="flex min-h-dvh flex-col gap-8 px-8 py-6 xl:px-12">
      <header className="flex flex-wrap items-center gap-6 border-b border-line pb-5">
        <h1 className="display text-heading">Transcendent</h1>
        {settings.camera && status === 'ready' && (
          <span className="caption flex items-center gap-2">
            <span aria-hidden className="dot" />
            Camera on
          </span>
        )}
        {session && <span className="caption">{MODE_LABEL[mode]}</span>}
        {modelStatus && !engine && <span className="max-w-md truncate text-muted">{modelStatus}</span>}
        {status === 'error' && <span>Camera error: {error}. Use any key.</span>}
        <span role="status" className="empty:hidden">{alertStatus}</span>
        <div className="ml-auto flex items-center gap-6">
          {trial && (
            <p className="text-4xl" aria-live="polite">
              {trial.signals} <span className="font-sans text-base text-muted">signals</span>
            </p>
          )}
          {keyboard && (
            <p className="text-4xl text-muted" title="The signals for the same task on the scanning keyboard">
              {keyboard.signals} <span className="font-sans text-base">{keyboard.label}</span>
            </p>
          )}
          {settings.camera && <video ref={videoRef} muted playsInline className="glass h-16 w-21 -scale-x-100 rounded-inner object-cover" />}
          <button onClick={onExit} className="btn btn-ghost min-h-11">
            Exit
          </button>
        </div>
      </header>

      {session && (
        <Observer
          scenario={scenario}
          caregiver={settings.caregiverName}
          trial={trial}
          holdout={holdout}
          setHoldout={setHoldout}
          onStart={startTrial}
          onEnd={endTrial}
        />
      )}

      <div className="grid flex-1 gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section className="max-h-[75dvh] overflow-auto lg:border-r lg:border-line lg:pr-12">
          <WorkspaceView ws={ws} />
        </section>

        <section className="order-first flex flex-col gap-5 lg:order-none">
          <h2 className="caption flex min-h-10 items-center gap-3">
            {thinking && <DitherLoader size={32} />}
            {thinking ? 'Thinking' : title}
          </h2>
          {layer.kind === 'typing' && (
            <p className="min-h-20 glass rounded-inner border border-line px-5 py-4 text-2xl">{layer.text || ' '}▌</p>
          )}
          {layer.kind === 'confirm' && layer.text && <p className="text-2xl">“{layer.text}”</p>}
          {layer.kind === 'typing' && layer.row !== null ? (
            <div className="grid grid-cols-6 gap-4">
              {items.map((it, i) => (
                <div key={it.label} className="enter" style={stagger(i)}>
                  <Card label={it.label} highlight={i === index} progress={progress} ms={ms} spent={spent} closed={closed} />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((it, i) => (
                <div
                  key={`${version}-${i}`}
                  className={`enter ${i === 0 && layer.kind === 'home' && !baseline && !undo ? 'col-span-full' : ''}`}
                  style={stagger(i)}
                >
                  <Card
                    label={it.label}
                    large={i === 0 && layer.kind === 'home' && !baseline && !undo}
                    urgent={it.urgent}
                    highlight={i === index}
                    progress={progress}
                    ms={ms} spent={spent}
                    closed={closed}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {glow && <div aria-hidden className="pulse pointer-events-none fixed inset-0" />}

      <p role="status" className="pointer-events-none fixed inset-x-0 top-6 flex justify-center">
        {selected && <span className="enter glass rounded-full border border-accent px-6 py-3 text-2xl">Selected: {selected}</span>}
      </p>

      {paused && (
        <div className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-bg/95 p-8 text-center">
          <p className="text-5xl font-semibold tracking-tight">Paused</p>
          <p className="text-2xl">The camera does not see your face. Press any key, or return to the camera and hold a blink.</p>
        </div>
      )}
    </main>
  )
}

const stagger = (i: number) => ({ '--i': i }) as CSSProperties

/** The observer panel. The observer uses the mouse. These clicks are not signals. */
function Observer({
  scenario,
  caregiver,
  trial,
  holdout,
  setHoldout,
  onStart,
  onEnd,
}: {
  scenario: Scenario
  caregiver: string
  trial: Trial | null
  holdout: string
  setHoldout: (s: string) => void
  onStart: (t: Task) => void
  onEnd: (completed: boolean) => void
}) {
  const button = 'btn btn-ghost min-h-11 px-4'
  if (trial && !trial.end)
    return (
      <section className="flex flex-wrap items-center gap-4 border-b border-line pb-5">
        <p className="mr-auto text-xl">Task: {withCaregiver(trial.task.instruction, caregiver)}</p>
        <button className={button} onClick={() => onEnd(true)}>
          Mark done
        </button>
        <button className={button} onClick={() => onEnd(false)}>
          Stop, not done
        </button>
      </section>
    )
  return (
    <section className="flex flex-wrap items-center gap-2 border-b border-line pb-5">
      {trial?.end && (
        <p className="w-full pb-2 text-lg">
          {trial.task.title}: {trial.end.completed ? 'done' : 'not done'} in {trial.signals} signals and{' '}
          {(trial.end.ms / 1000).toFixed(1)} s
        </p>
      )}
      {scenario.tasks.map((t) => (
        <button key={t.id} className={button} onClick={() => onStart(t)} title={withCaregiver(t.instruction, caregiver)}>
          {typeof t.id === 'number' ? `Task ${t.id}` : t.title.replace('Call for help, state', 'Help')}
        </button>
      ))}
      <input
        value={holdout}
        onChange={(e) => setHoldout(e.target.value)}
        placeholder="Hold-out task"
        className="field min-w-48 flex-1"
      />
      <button
        className={button}
        disabled={!holdout.trim()}
        onClick={() =>
          onStart({ id: `holdout: ${holdout.trim()}`, title: holdout.trim(), instruction: holdout.trim(), start: scenario.workspace, done: () => false })
        }
      >
        Start hold-out
      </button>
    </section>
  )
}
