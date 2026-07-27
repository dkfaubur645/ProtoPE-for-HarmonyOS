function escapeTableCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\n/g, ' ')
}

function isTableSeparatorLine(line: string): boolean {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line.trim())
}

export function parseMarkdownTableLines(lines: string[]): string[][] | null {
  const tableLines = lines.filter((line) => line.trim().startsWith('|'))
  if (tableLines.length < 2) return null

  const rows: string[][] = []
  for (const line of tableLines) {
    if (isTableSeparatorLine(line)) continue
    const cells = line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim().replace(/\\\|/g, '|'))
    if (cells.length > 0) rows.push(cells)
  }

  return rows.length > 0 ? rows : null
}

export function tableToMarkdown(table: string[][]): string {
  if (table.length === 0) return ''

  const columnCount = Math.max(...table.map((row) => row.length), 1)
  const normalized = table.map((row) => {
    const next = [...row]
    while (next.length < columnCount) next.push('')
    return next.map((cell) => escapeTableCell(cell ?? ''))
  })

  const header = normalized[0]!
  const body = normalized.slice(1)
  const separator = Array.from({ length: columnCount }, () => '---')

  const renderRow = (cells: string[]) => `| ${cells.join(' | ')} |`
  return [renderRow(header), renderRow(separator), ...body.map(renderRow)].join('\n')
}

export function splitDescriptionWithTable(description: string): {
  prose: string
  table: string[][] | null
} {
  const lines = description.split('\n')
  const startIdx = lines.findIndex((line) => line.trim().startsWith('|'))
  if (startIdx < 0) {
    return { prose: description, table: null }
  }

  let endIdx = startIdx
  while (endIdx < lines.length && lines[endIdx]!.trim().startsWith('|')) {
    endIdx++
  }

  const table = parseMarkdownTableLines(lines.slice(startIdx, endIdx))
  const prose = [...lines.slice(0, startIdx), ...lines.slice(endIdx)].join('\n').trimEnd()

  return { prose, table }
}

export function joinDescriptionWithTable(prose: string, table: string[][] | null): string {
  const trimmedProse = prose.trim()
  if (!table || table.length === 0) return trimmedProse

  const tableMarkdown = tableToMarkdown(table)
  if (!trimmedProse) return tableMarkdown
  return `${trimmedProse}\n\n${tableMarkdown}`
}

export function createEmptyTable(rows = 3, columns = 3): string[][] {
  return Array.from({ length: rows }, () => Array.from({ length: columns }, () => ''))
}
