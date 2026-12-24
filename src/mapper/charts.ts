import { pointMongoText } from './text.ts'
type ChartTable = { title: string; columns: string[]; rows: string[][] }
const range = /^\d+(?:\s*[-–—]\s*\d+|\+)?$/
export function parsePointMongoChart(body: unknown, summary: unknown, stats: Record<string, any>) {
  const raw = typeof body === 'string' ? body : ''
  let descriptionBody = raw
  const tables: ChartTable[] = []
  const make = (cells: string[][], header: boolean, title = '') => {
    if (!cells.length) return
    const columns = header
      ? cells[0]
      : cells[0].map((_, i) =>
          i === 0 && range.test(cells[0][0])
            ? 'Roll'
            : i === 1 && range.test(cells[0][0])
              ? 'Result'
              : `Column ${i + 1}`,
        )
    tables.push({ title, columns, rows: header ? cells.slice(1) : cells })
  }
  if (Array.isArray(stats.tables))
    for (const table of stats.tables) {
      if (table && Array.isArray(table.columns) && Array.isArray(table.rows))
        tables.push({
          title: pointMongoText(table.title),
          columns: table.columns.map(pointMongoText),
          rows: table.rows.filter(Array.isArray).map((row: unknown[]) => row.map(pointMongoText)),
        })
    }
  if (!tables.length && Array.isArray(stats.rows) && stats.rows.length) {
    const rows = stats.rows.filter(Array.isArray).map((row: unknown[]) => row.map(pointMongoText))
    make(
      Array.isArray(stats.columns) && stats.columns.length ? [stats.columns.map(pointMongoText), ...rows] : rows,
      !!stats.columns?.length,
    )
  }
  let match: RegExpExecArray | null
  const pattern = /<table\b[^>]*>[\s\S]*?<\/table>/gi
  while ((match = pattern.exec(raw))) {
    const rows = [...match[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map((row) => [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) => pointMongoText(cell[1])))
      .filter((row) => row.length)
    const before = raw.slice(0, match.index)
    const heading = [...before.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)].at(-1)?.[1]
    if (!stats.rows?.length && !stats.tables?.length)
      make(
        rows,
        /<th\b/i.test(match[0]) || !range.test(rows[0]?.[0] || ''),
        pointMongoText(heading || match[0].match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i)?.[1]),
      )
    descriptionBody = descriptionBody.replace(match[0], '')
  }
  if (!tables.length) {
    const lines = pointMongoText(raw).split('\n')
    const remove = new Set<number>()
    let group: string[][] = [],
      title = ''
    const flush = () => {
      if (group.length) make(group, !range.test(group[0][0]), title)
      group = []
    }
    lines.forEach((line, index) => {
      if (line.includes('\t')) {
        const cells = line.split('\t').map((cell) => cell.trim())
        while (cells.at(-1) === '') cells.pop()
        if (cells.length > 1) {
          group.push(cells)
          remove.add(index)
          return
        }
      }
      if (line.trim()) {
        flush()
        title = line.trim()
      }
    })
    flush()
    if (!tables.length) {
      const numbered: string[][] = []
      lines.forEach((line, index) => {
        const entry = line.match(/^\s*(\d+(?:\s*[-–—]\s*\d+|\+)?)[.)]?\s+(.+)$/)
        if (entry) {
          numbered.push([entry[1], entry[2]])
          remove.add(index)
        }
      })
      if (numbered.length) make(numbered, false)
    }
    descriptionBody = lines.filter((_, index) => !remove.has(index)).join('\n')
  }
  const tableLines = new Set(
    tables.flatMap((table) => [table.columns, ...table.rows]).map((row) => row.map((cell) => cell.trim()).join('\t')),
  )
  const prose = pointMongoText(descriptionBody)
    .split('\n')
    .filter((line) => !tableLines.has(line.trim().replace(/\t+$/, '')))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
  const intro = pointMongoText(summary)
  const description = [intro, prose && prose !== intro ? prose : ''].filter(Boolean).join('\n\n')
  const rollFormula =
    String(stats.rollFormula || stats.formula || stats.dice || '') ||
    pointMongoText(raw).match(/\b(?:roll|formula|dice)\s*:?\s*(?:a\s+)?(\d*d\d+(?:\s*[+-]\s*\d+)?)/i)?.[1] ||
    (/\bd100\b/i.test(`${intro} ${raw}`) ? '1d100' : '')
  const first = tables[0] || { columns: [], rows: [] }
  return {
    description,
    columns: first.columns,
    rows: first.rows,
    tables: tables.length > 1 ? tables : [],
    rollFormula,
    notes: Array.isArray(stats.notes) ? stats.notes.map(pointMongoText) : [],
    category: String(stats.category || 'Partner chart'),
    pointMongoChartMissing: !tables.some((table) => table.rows.length),
  }
}
