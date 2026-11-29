import { useLayoutEffect, useState } from 'react'
import { appendLog, loadLog, SESSION, testerName } from './eval/log'
import { loadSettings, saveSettings, type Settings } from './settings'
import { BlinkLab } from './screens/BlinkLab'
import { Loop } from './screens/Loop'
import { ModelProbe } from './screens/ModelProbe'
import { Results } from './screens/Results'
import { Setup, type Next } from './screens/Setup'
import { Backdrop } from './ui/Shaders'
import { Tour } from './ui/Tour'

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [screen, setScreen] = useState<Next | 'setup'>('setup')
  const update = (s: Settings) => {
    setSettings(s)
    saveSettings(s)
  }
  const back = () => setScreen('setup')
  // The look comes from the settings alone. Layout effect, so the first paint already has the theme.
  const { theme, textSize, highlight } = settings
  useLayoutEffect(() => {
    const d = document.documentElement.dataset
    d.theme = theme
    d.text = textSize
    d.highlightStyle = highlight
  }, [theme, textSize, highlight])

  const page = (() => {
    switch (screen) {
      case 'setup':
        return <Setup settings={settings} onChange={update} onNext={setScreen} />
      case 'calibrate':
        return (
          <BlinkLab
            initial={settings.blink}
            onGate={(falseSelects, ms) =>
              appendLog({
                session: SESSION,
                tester: testerName(settings.tester),
                mode: settings.mode,
                task: 'gate-a',
                signals: falseSelects,
                ms,
                errors: falseSelects,
                topHits: 0,
                top5Hits: 0,
                steps: 0,
                completed: falseSelects === 0,
                startedAt: new Date(Date.now() - ms).toISOString(),
                scenario: settings.scenario,
              })
            }
            onDone={(blink) => {
              update({ ...settings, blink })
              back()
            }}
          />
        )
      case 'use':
      case 'session':
        return <Loop settings={settings} session={screen === 'session'} onChange={update} onExit={back} />
      case 'results':
        return <Results records={loadLog()} onClose={back} />
      case 'probe':
        return (
          <>
            <ModelProbe />
            <div className="mx-auto max-w-3xl px-4 pb-10 sm:px-10">
              <button onClick={back} className="btn btn-ghost px-10">
                Back
              </button>
            </div>
          </>
        )
    }
  })()

  // The tour opens on the setup screen until the user finishes or skips it. It uses the camera when the camera is on.
  const touring = screen === 'setup' && !settings.tourSeen
  // The backdrop drifts only on screens without the camera, so blink detection keeps the full frame budget.
  const still = touring && settings.camera
  return (
    <>
      <Backdrop theme={theme} live={!still && (screen === 'setup' || screen === 'results' || screen === 'probe')} />
      <div key={screen} className="enter" inert={touring}>
        {page}
      </div>
      {touring && <Tour settings={settings} onClose={() => update({ ...settings, tourSeen: true })} />}
    </>
  )
}
