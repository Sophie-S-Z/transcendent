// The results screen for the observer and the judges (T15). It shows signals and time next to the baseline.
import { Fragment } from 'react'
import { downloadCsv } from '../core/csv'
import { median, MODE_HINT, MODE_LABEL, savingPct, summarize, toCsv, type Mode, type TaskRecord } from '../eval/log'
import { SCENARIOS } from '../eval/scenarios'
import { TASKS } from '../eval/tasks'

const ORDER: Mode[] = ['baseline', 'tier0', 'tier1']

const pct = (x: number) => `${Math.round(x * 100)}%`
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function Results({ records, onClose }: { records: TaskRecord[]; onClose: () => void }) {
  const summaries = summarize(records).sort((a, b) => ORDER.indexOf(a.mode) - ORDER.indexOf(b.mode))
  const baseline = summaries.find((s) => s.mode === 'baseline')
  const done = records.filter((r) => r.completed)
  // One row for each scenario and task, grouped in scenario order. Records without a scenario belong to 'eval'.
  const scenarioOf = (r: TaskRecord) => r.scenario ?? 'eval'
  const rows: { scenario: string; id: number | string }[] = TASKS.map((t) => ({ scenario: 'eval', id: t.id }))
  for (const r of done)
    if (!rows.some((x) => x.scenario === scenarioOf(r) && x.id === r.task)) rows.push({ scenario: scenarioOf(r), id: r.task })
  // An unknown scenario goes last.
  const order = (s: string) => {
    const i = SCENARIOS.findIndex((x) => x.id === s)
    return i < 0 ? SCENARIOS.length : i
  }
  rows.sort((a, b) => order(a.scenario) - order(b.scenario))
  const scenarioName = (s: string) => SCENARIOS.find((x) => x.id === s)?.name ?? s
  const title = (id: number | string) =>
    id === 'gate-a' ? 'Gate A reading test' : (SCENARIOS.flatMap((s) => s.tasks).find((t) => t.id === id)?.title ?? String(id))
  const cell = (scenario: string, id: number | string, mode: Mode) => {
    const xs = done.filter((r) => scenarioOf(r) === scenario && r.task === id && r.mode === mode).map((r) => r.signals)
    return xs.length ? String(median(xs)) : '-'
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-10 px-4 py-10 sm:px-10">
      <header className="flex flex-wrap items-center gap-4 border-b border-line pb-6">
        <h1 className="mr-auto display text-title">Results</h1>
        <button type="button" onClick={() => downloadCsv(toCsv(records))} className="btn lit text-lg">
          Export CSV
        </button>
        <button type="button" onClick={onClose} className="btn btn-ghost text-lg">
          Close
        </button>
      </header>

      {records.length === 0 ? (
        <p className="text-body">No tasks yet. Select “Start test session” on the setup screen to record one.</p>
      ) : (
        <>
          {summaries.length > 0 && (
            <p className="text-muted">The numbers below use completed tasks only. Every attempt, done or not, is in “All attempts”.</p>
          )}
          <section className="grid gap-4 md:grid-cols-3">
            {summaries.map((s) => (
              <article key={s.mode} className="flex flex-col gap-4 glass rounded-outer border border-line p-6 sm:p-8">
                <div title={MODE_HINT[s.mode]}>
                  <h2 className="text-body font-semibold">{MODE_LABEL[s.mode]}</h2>
                  <p className="text-muted">{s.tasks} tasks</p>
                </div>
                <div>
                  <p className="text-title">{s.medianSignals}</p>
                  <p>median signals per task</p>
                  <p className="text-muted">
                    range {s.minSignals} to {s.maxSignals}
                  </p>
                </div>
                <div>
                  <p className="text-heading">{(s.medianMs / 1000).toFixed(1)} s</p>
                  <p>median time</p>
                </div>
                {s.mode !== 'baseline' && (
                  <div className="flex flex-col gap-1 border-t border-line pt-4">
                    {baseline && (
                      <p className="font-semibold">
                        {savingPct(baseline.medianSignals, s.medianSignals)}% fewer signals than baseline
                      </p>
                    )}
                    <p>
                      Top action correct: {pct(s.topRate)}
                    </p>
                    <p>
                      On screen: {pct(s.top5Rate)}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </section>

          <table className="w-full border-collapse text-left text-lg">
            <thead>
              <tr className="border-b border-line">
                <th className="py-3 pr-6 font-normal text-muted">Task</th>
                {summaries.map((s) => (
                  <th key={s.mode} className="py-3 pr-6 font-normal text-muted">
                    {MODE_LABEL[s.mode]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ scenario, id }, i) => (
                <Fragment key={`${scenario}/${id}`}>
                  {scenario !== rows[i - 1]?.scenario && (
                    <tr className="border-b border-line">
                      <th colSpan={summaries.length + 1} className="pt-6 pb-2 text-base font-normal text-muted">
                        {scenarioName(scenario)}
                      </th>
                    </tr>
                  )}
                  <tr className="border-b border-line">
                    <td className="py-2.5 pr-6">
                      {typeof id === 'number' ? `${id}. ` : ''}
                      {title(id)}
                    </td>
                    {summaries.map((s) => (
                      <td key={s.mode} className="py-2.5 pr-6">
                        {cell(scenario, id, s.mode)}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>

          <History records={records} title={title} />
        </>
      )}

      <p className="text-muted">Report the real numbers. With fewer than 5 testers, make no statistical claim.</p>
    </main>
  )
}

/** Every task attempt, newest session first. Each one says if the task was done or not. */
function History({ records, title }: { records: TaskRecord[]; title: (id: number | string) => string }) {
  const sessions = new Map<string, TaskRecord[]>()
  for (const r of records) sessions.set(r.session, [...(sessions.get(r.session) ?? []), r])
  return (
    <section className="flex flex-col gap-6">
      <h2 className="display text-heading">All attempts</h2>
      {[...sessions].reverse().map(([id, rs]) => {
        const done = rs.filter((r) => r.completed).length
        return (
          <article key={id} className="glass flex flex-col gap-3 rounded-outer border border-line p-6 sm:p-8">
            <p className="flex flex-wrap gap-x-4 text-muted">
              <span className="text-ink">{when(rs[0].startedAt)}</span>
              <span>Tester: {rs[0].tester}</span>
              <span>
                {done} done, {rs.length - done} not done
              </span>
            </p>
            <ul className="flex flex-col divide-y divide-line">
              {[...rs].reverse().map((r) => (
                <li key={`${r.startedAt}-${r.task}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2.5">
                  <span className={`w-24 shrink-0 font-semibold ${r.completed ? 'text-accent' : 'text-muted'}`}>
                    {r.completed ? '✓ Done' : '○ Not done'}
                  </span>
                  <span className="mr-auto">{title(r.task)}</span>
                  <span className="text-muted">
                    {MODE_LABEL[r.mode]}, {r.signals} signals, {(r.ms / 1000).toFixed(1)} s
                  </span>
                </li>
              ))}
            </ul>
          </article>
        )
      })}
    </section>
  )
}
