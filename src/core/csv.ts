// The CSV for the session log and the action logs, and its download.

/** One CSV cell. Quotes every cell, and stops a spreadsheet from reading page or app text as a formula. */
const cell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`

/** A header line, then one quoted line for each row. */
export function toCsv(header: string[], rows: string[][]): string {
  return [header.join(','), ...rows.map((r) => r.map(cell).join(','))].join('\n')
}

/** Starts a download of the CSV text as transcendent-log.csv. */
export function downloadCsv(csv: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = 'transcendent-log.csv'
  document.body.append(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(a.href)
}
