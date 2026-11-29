import { DEFAULT_CONFIG, type BlinkConfig } from './input/blink'
import type { Mode } from './eval/log'
import { GRACE_MS } from './input/useScan'

export type Theme = 'pine' | 'contrast' | 'daylight'
/** The theme names. The IDs stay the same, so saved settings keep working. */
export const THEMES: [Theme, string][] = [
  ['pine', 'Chrome night'],
  ['daylight', 'Monet day'],
  ['contrast', 'High contrast'],
]
export type TextSize = 'large' | 'xl'
export const TEXT_SIZES: [TextSize, string][] = [
  ['large', 'Large'],
  ['xl', 'Extra large'],
]
export type HighlightStyle = 'fill' | 'outline'

export type Settings = {
  blink: BlinkConfig
  /** True to use held blinks. Any key press always works. */
  camera: boolean
  /** Time of the highlight on each item, 600 to 3000 ms (T7). */
  stepMs: number
  /** A close in the first graceMs of an item selects the item before it, 0 to 500 ms. */
  graceMs: number
  sound: boolean
  /** Speak the label of each select. */
  voice: boolean
  /** Speak each item when the highlight arrives (auditory scanning). */
  readAloud: boolean
  theme: Theme
  textSize: TextSize
  highlight: HighlightStyle
  userName: string
  caregiverName: string
  /** Up to 3 phrases of the user. They come first in the replies to the caregiver. */
  phrases: string[]
  /** The ntfy topic of the paired phone. "Call for help" also alerts this phone. Empty means no phone. */
  alertTopic: string
  /** True after the user finishes or skips the getting started tour. Until then, the tour opens on the setup screen. */
  tourSeen: boolean
  /** Shows the test session, the results, the model test, the scenario, the mode, and the tester fields. */
  testMode: boolean
  mode: Mode
  tester: string
  /** The scenario pack for demo mode. 'eval' is the measured set. */
  scenario: string
}

export const STEP_MIN_MS = 600
export const STEP_MAX_MS = 3000
export const GRACE_MAX_MS = 500
export const PHRASES_MAX = 3

export const DEFAULTS: Settings = {
  blink: DEFAULT_CONFIG,
  camera: true,
  stepMs: 1200,
  graceMs: GRACE_MS,
  sound: true,
  voice: true,
  readAloud: false,
  theme: 'pine',
  textSize: 'large',
  highlight: 'fill',
  userName: '',
  caregiverName: '',
  phrases: [],
  alertTopic: '',
  tourSeen: false,
  testMode: false,
  mode: 'tier0',
  tester: '',
  scenario: 'eval',
}
const KEY = 'transcendent.settings'

export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}
