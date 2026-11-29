// Tier 0 predictor (T6): rules on the workspace state plus counts of past selections. No model, no network.

import { clip } from './actions'
import { applyAction, validActions, type Action, type Verb, type Workspace } from './workspace'

export type Counts = Record<string, number>

/** The key ignores the target, so a habit applies to all targets of the same app and verb. */
export function countKey(a: Action): string {
  return `${a.app}:${a.verb}`
}

const COUNT_WEIGHT = 5

/** The rule score of one action. A high score ranks first. */
function score(ws: Workspace, a: Action, goUseful: boolean): number {
  const mail = ws.mails.find((m) => m.id === a.target)
  switch (a.verb) {
    case 'go':
      return goUseful ? 20 : 0
    case 'next-page':
      return 50
    case 'accept':
      return 45
    case 'add-event':
      return 44
    case 'decline':
      return 43
    case 'archive':
      return mail?.readToEnd ? 40 : 20
    case 'reply':
      if (a.app === 'mail') return mail?.readToEnd ? 39 : 20
      // A message that waits for an answer ranks above a chat where the user wrote last.
      return ws.threads.find((t) => t.id === a.target)?.messages.at(-1)?.from === 'them' ? 40 : 35
    case 'back':
      return 30
    case 'open':
      if (a.app === 'mail') return mail?.unread ? 30 : 20
      if (a.app === 'messages') return ws.threads.find((t) => t.id === a.target)?.messages.at(-1)?.from === 'them' ? 30 : 20
      // After a search, the matching notes are the most probable next step.
      return ws.view.query ? 45 : 20
    case 'toggle-todo':
      return ws.todos.find((t) => t.id === a.target)?.done ? 5 : 30
    case 'search':
    case 'new-note':
      return 30
    default:
      return 10
  }
}

/** All valid actions except "Call for help", each with its score. */
function scored(ws: Workspace, counts: Counts) {
  const list = validActions(ws).filter((a) => a.verb !== 'help')
  // The go actions rank high only when the current app has no useful action, for example in the calendar.
  const goUseful = !list.some((a) => a.app === ws.view.app && a.verb !== 'go' && a.verb !== 'delete')
  return list.map((a) => ({ a, s: total(ws, a, counts, goUseful) }))
}

const total = (ws: Workspace, a: Action, counts: Counts, goUseful = false) =>
  score(ws, a, goUseful) + COUNT_WEIGHT * Math.log1p(counts[countKey(a)] ?? 0)

/** Delete actions are always last. Array sort is stable, so ties keep the validActions order. */
const best = <T extends { a: Action; s: number }>(xs: T[]) =>
  xs.sort((x, y) => Number(x.a.verb === 'delete') - Number(y.a.verb === 'delete') || y.s - x.s).map((x) => x.a)

/** Returns all valid actions except "Call for help", best first. Delete actions are always last. */
export function rankActions(ws: Workspace, counts: Counts): Action[] {
  return best(scored(ws, counts))
}

/**
 * An intent is one goal that needs a trip: `path` holds the go and open actions before the goal action.
 * Its id joins the trip and the goal, and its other fields are those of the goal action.
 */
export type Intent = Action & { path?: string[] }

const TRIP: Verb[] = ['go', 'open']
// A trip only ends on an action that changes something. Reading, moving, and delete stay where the user is.
const NO_GOAL: Verb[] = ['go', 'open', 'back', 'next-page', 'help', 'delete', 'clear-search']
/** Each trip step lowers the score, so an action on this screen wins a tie. */
const STEP_COST = 8
const MAX_TRIP = 2

/** The goal action ID of an action or an intent. */
export const goalId = (a: Action) => `${a.verb}:${a.target}`

/** A label that names the item, because the goal is not on the screen. */
function goalLabel(ws: Workspace, a: Action): string {
  const m = a.app === 'mail' ? ws.mails.find((x) => x.id === a.target) : undefined
  if (m?.invite && a.verb === 'accept') return clip(`Accept: ${m.invite.title}`)
  if (m?.invite && a.verb === 'decline') return clip(`Decline: ${m.invite.title}`)
  if (m && a.verb === 'archive') return clip(`Archive: ${m.subject}`)
  return a.label
}

/** True when the item waits for the user: an unread mail, an invitation with no answer, a message to answer, an open to-do. */
function waits(ws: Workspace, a: Action): boolean {
  const m = ws.mails.find((x) => x.id === a.target)
  if (a.app === 'mail') return !!m && (m.unread || (!!m.invite && !m.response))
  if (a.app === 'messages') return ws.threads.find((t) => t.id === a.target)?.messages.at(-1)?.from === 'them'
  if (a.verb === 'toggle-todo') return ws.todos.some((t) => t.id === a.target && !t.done)
  return a.app === 'notes'
}

/** Calls found for each trip of at most 2 go or open steps from ws: the state at the end and the trip. */
function trips(ws: Workspace, found: (state: Workspace, path: string[]) => void, path: string[] = []) {
  if (path.length) found(ws, path)
  if (path.length < MAX_TRIP)
    for (const a of validActions(ws)) if (TRIP.includes(a.verb)) trips(applyAction(ws, { id: a.id }), found, [...path, a.id])
}

const asIntent = (state: Workspace, a: Action, path: string[]): Intent => ({
  ...a,
  id: [...path, a.id].join(' > '),
  label: goalLabel(state, a),
  path,
})

/**
 * Goals in another app, at most 2 go or open steps away, the best one for each item. Every step is valid in its state.
 * Items in this app are one open away, so they need no intent. A trip only aims at an item that waits.
 */
export function intents(ws: Workspace, counts: Counts): { a: Intent; s: number }[] {
  const found = new Map<string, { a: Intent; s: number }>()
  trips(ws, (state, path) => {
    if (state.view.app === ws.view.app) return
    for (const a of validActions(state)) {
      if (NO_GOAL.includes(a.verb) || !waits(ws, a)) continue
      const s = total(state, a, counts) - STEP_COST * path.length
      // An action on the app itself, such as a new note or a search, has no item, so its goal is its key.
      const key = a.target === a.app ? goalId(a) : `${a.app}:${a.target}`
      if (s > (found.get(key)?.s ?? -Infinity)) found.set(key, { a: asIntent(state, a, path), s })
    }
  })
  return [...found.values()]
}

/** The goal action with the shortest trip to it, or the action itself when it is valid here. Null when no trip reaches it. */
export function intentFor(ws: Workspace, goal: string): Intent | null {
  const now = validActions(ws).find((a) => a.id === goal)
  if (now) return now
  let shortest = null as Intent | null
  trips(ws, (state, path) => {
    const a = validActions(state).find((x) => x.id === goal)
    if (a && (!shortest?.path || path.length < shortest.path.length)) shortest = asIntent(state, a, path)
  })
  return shortest
}

/** The home ranking: the actions on this screen and the intents, best first. Delete actions are always last. */
export function rankHome(ws: Workspace, counts: Counts): Intent[] {
  return best([...scored(ws, counts), ...intents(ws, counts)])
}
