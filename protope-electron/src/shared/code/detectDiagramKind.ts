import { normalizeLanguageId } from '@shared/code/languageLabels'

export type DiagramBlockKind = 'mermaid' | 'echarts' | 'math' | 'code'

const NON_ASCII_RE = /[^\x00-\x7F]/

const MERMAID_LANGUAGE_IDS = new Set([
  'mermaid',
  'flowchart',
  'graph',
  'sequence',
  'sequencediagram',
  'state',
  'statediagram',
  'journey',
  'gantt',
  'pie',
  'er',
  'erdiagram',
  'class',
  'classdiagram',
  'c4',
  'architecture',
  'sankey',
  'xychart',
  'timeline',
  'gitgraph',
  'mindmap',
  'block',
  'packet',
  'quadrant',
  'quadrantchart',
  'requirement',
  'orgchart',
  'org',
  'organization',
  'organizationchart',
  'conceptmap',
  'concept',
  'concept-map'
])

const ECHARTS_LANGUAGE_IDS = new Set([
  'echarts',
  'chart',
  'heatmap',
  'radar',
  'wordcloud',
  'wordcloudchart',
  'word-cloud',
  'sankeychart',
  'multiseries',
  'multi-series',
  'knowledgegraph',
  'knowledge-graph',
  'graphchart'
])

const MATH_LANGUAGE_IDS = new Set([
  'math',
  'latex',
  'katex',
  'formula',
  'tex',
  'mathjax'
])

const MERMAID_STARTERS = [
  'flowchart',
  'graph',
  'sequencediagram',
  'statediagram',
  'stateDiagram-v2',
  'journey',
  'gantt',
  'pie',
  'erdiagram',
  'classdiagram',
  'c4context',
  'c4container',
  'c4component',
  'c4dynamic',
  'c4deployment',
  'architecture-beta',
  'architecture',
  'sankey-beta',
  'sankey',
  'xychart-beta',
  'xychart',
  'timeline',
  'gitgraph',
  'mindmap',
  'block-beta',
  'packet-beta',
  'quadrantchart',
  'requirementdiagram'
]

function getFirstMeaningfulLine(code: string): string {
  return code
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('%%'))
    ?.toLowerCase() ?? ''
}

function looksLikeSankeyCsvRow(line: string): boolean {
  const trimmed = normalizeSankeyQuoteSyntax(line.trim())
  if (!trimmed) return false

  const lower = trimmed.toLowerCase()
  if (lower.includes('source') && lower.includes('target')) return true

  const parts = parseSankeyCsvFields(trimmed)
  if (parts.length < 3) return false
  return Number.isFinite(Number.parseFloat(parts[parts.length - 1]!))
}

function looksLikeSankeyCsv(code: string): boolean {
  const lines = code
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('%%'))

  if (lines.length === 0) return false

  return lines.every((line, index) => {
    if (index === 0 && line.toLowerCase().includes('source') && line.toLowerCase().includes('target')) {
      return true
    }
    if (isSankeyHeaderLine(line)) return true
    return looksLikeSankeyCsvRow(line)
  })
}

function isSankeyHeaderLine(line: string): boolean {
  const trimmed = line.trim().toLowerCase()
  return trimmed === 'sankey-beta' || trimmed === 'sankey'
}

function isSankeyLike(code: string, language: string): boolean {
  const normalized = normalizeLanguageId(language)
  if (normalized === 'sankey' || normalized === 'sankeychart') return true

  const firstLine = getFirstMeaningfulLine(code)
  if (isSankeyHeaderLine(firstLine)) return true
  if (/^sankey-beta(?:\s|\S)/.test(firstLine) && firstLine !== 'sankey-beta') return true
  if (/^sankey(?:\s|\S)/.test(firstLine) && firstLine !== 'sankey' && !firstLine.startsWith('sankey-beta')) {
    return true
  }

  return looksLikeSankeyCsv(code)
}

/** Split rows accidentally concatenated after numeric values, e.g. `850首页访问, ...`. */
function normalizeSankeyQuoteSyntax(line: string): string {
  let result = line.replace(/'([^']*)'/g, '$1')
  // Convert smart/curly quotes to ASCII straight quotes
  result = result.replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
  return result
}

function normalizeSankeyDelimiters(line: string): string {
  let result = line.replace(/\t+/g, ',')
  // Always convert full-width commas to ASCII, using quote-aware scan
  // to skip commas inside quoted strings
  const chars: string[] = []
  let inQuotes = false
  for (const ch of result) {
    if (ch === '"') {
      inQuotes = !inQuotes
      chars.push(ch)
    } else if (ch === '\uFF0C' && !inQuotes) {
      chars.push(',')
    } else {
      chars.push(ch)
    }
  }
  return chars.join('')
}

function stripSankeyValue(value: string): string {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)/)
  return match ? match[1]! : value.trim()
}

function parseSankeyCsvFields(line: string): string[] {
  const normalizedLine = normalizeSankeyDelimiters(normalizeSankeyQuoteSyntax(line))
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < normalizedLine.length; i++) {
    const ch = normalizedLine[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (normalizedLine[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        current += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      fields.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }

  fields.push(current.trim())
  return fields
}

function unwrapSankeyField(field: string): string {
  return field.trim().replace(/^['"]+|['"]+$/g, '')
}

function needsSankeyQuoting(field: string): boolean {
  if (!field) return false
  return /[^\x00-\x7F]/.test(field) || /[,"\s&'/]/.test(field)
}

function splitMergedSankeyRows(line: string): string[] {
  const normalized = normalizeSankeyQuoteSyntax(line.trim())
  const fields = parseSankeyCsvFields(normalized)
  if (
    fields.length === 3 &&
    Number.isFinite(Number.parseFloat(fields[fields.length - 1]!))
  ) {
    return [normalized]
  }

  let expanded = normalized
  expanded = expanded.replace(/(\d+(?:\.\d+)?)(['"\u4e00-\u9fffA-Za-z_])/g, '$1\n$2')
  expanded = expanded.replace(/(\d+(?:\.\d+)?)([\u4e00-\u9fffA-Za-z_][^,\n]*?,)/g, '$1\n$2')
  return expanded
    .split('\n')
    .map((row) => row.trim())
    .filter(Boolean)
}

function quoteSankeyField(field: string): string {
  const trimmed = field.trim()
  if (!needsSankeyQuoting(trimmed)) return trimmed
  return `"${trimmed.replace(/"/g, '""')}"`
}

function formatSankeyCsvRow(line: string): string {
  const trimmed = normalizeSankeyQuoteSyntax(line.trim())
  const lower = trimmed.toLowerCase()
  if (lower.includes('source') && lower.includes('target')) return trimmed

  const parts = parseSankeyCsvFields(trimmed).map((part) => unwrapSankeyField(part))
  if (parts.length < 3) return trimmed

  const value = stripSankeyValue(parts[parts.length - 1]!)
  const target = parts[parts.length - 2]!
  const source = parts.slice(0, -2).join(', ')
  return `${quoteSankeyField(source)},${quoteSankeyField(target)},${value}`
}

function extractSankeyRowFromLine(line: string): { headerOnly: boolean; rows: string[] } {
  const trimmed = normalizeSankeyQuoteSyntax(line.trim())
  if (!trimmed) return { headerOnly: false, rows: [] }
  if (isSankeyHeaderLine(trimmed)) return { headerOnly: true, rows: [] }

  const gluedHeader = trimmed.match(/^(sankey-beta|sankey)(.+)$/i)
  if (gluedHeader) {
    const rest = gluedHeader[2].trim()
    if (!rest) return { headerOnly: true, rows: [] }
    if (looksLikeSankeyCsvRow(rest)) {
      return { headerOnly: true, rows: splitMergedSankeyRows(rest) }
    }
  }

  if (looksLikeSankeyCsvRow(trimmed)) {
    return { headerOnly: false, rows: splitMergedSankeyRows(trimmed) }
  }

  return { headerOnly: false, rows: [] }
}

function preprocessSankeyGluedInput(code: string): string {
  const trimmed = code.trim()
  if (trimmed.includes('\n')) return code

  const glued = trimmed.match(/^(sankey-beta|sankey)\s*(.+)$/i)
  if (!glued) return code

  const body = glued[2]?.trim()
  if (!body) return 'sankey-beta'
  return `sankey-beta\n${splitMergedSankeyRows(body).join('\n')}`
}

function aggressivelySplitSankeyRows(code: string): string[] {
  let text = normalizeSankeyQuoteSyntax(code.trim())
  text = text.replace(/^sankey-beta\s*/i, '').replace(/^sankey\s*/i, '')

  const rows: string[] = []
  for (const row of splitMergedSankeyRows(text)) {
    if (!looksLikeSankeyCsvRow(row)) continue
    rows.push(formatSankeyCsvRow(row))
  }
  return rows
}

function normalizeSankeyLayout(code: string): string {
  // Mermaid's sankey-beta parser is sensitive to CRLF line endings — normalize to LF.
  const sanitized = code.replace(/\r\n?/g, '\n')
  const preprocessed = preprocessSankeyGluedInput(sanitized)
  const output: string[] = ['sankey-beta']
  let sawDataRow = false

  for (const rawLine of preprocessed.split('\n')) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith('%%')) continue

    const extracted = extractSankeyRowFromLine(trimmed)
    if (extracted.headerOnly && extracted.rows.length === 0) continue

    for (const row of extracted.rows) {
      if (!looksLikeSankeyCsvRow(row)) continue
      output.push(formatSankeyCsvRow(row))
      sawDataRow = true
    }
  }

  if (sawDataRow) return output.join('\n') + '\n'

  const aggressive = aggressivelySplitSankeyRows(preprocessed)
  if (aggressive.length > 0) return ['sankey-beta', ...aggressive].join('\n') + '\n'

  return 'sankey-beta\n'
}

function looksLikeMermaid(code: string): boolean {
  if (looksLikeSankeyCsv(code)) return true

  const firstLine = getFirstMeaningfulLine(code)
  if (!firstLine) return false
  return hasMermaidStarterLine(firstLine)
}

function hasMermaidStarterLine(firstLine: string): boolean {
  if (isSankeyHeaderLine(firstLine)) return true

  return MERMAID_STARTERS.some(
    (starter) => firstLine === starter || firstLine.startsWith(`${starter} `)
  )
}

function hasAnyMermaidStarter(code: string): boolean {
  return hasMermaidStarterLine(getFirstMeaningfulLine(code))
}

function isQuadrantLike(code: string): boolean {
  return getFirstMeaningfulLine(code).startsWith('quadrantchart')
}

/** Convert flowchart-style points A[label] (x, y) to quadrantChart syntax label: [x, y]. */
function normalizeQuadrantChartCode(code: string): string {
  return code
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('%%')) return line

      const flowNode = trimmed.match(/^(\w+)\[([^\]"]+)\]\s*\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)\s*$/)
      if (flowNode) {
        const [, , label, x, y] = flowNode
        const indent = line.slice(0, line.indexOf(trimmed))
        return `${indent}${label}: [${x}, ${y}]`
      }

      const bareNode = trimmed.match(/^(\S+)\s+\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)\s*$/)
      if (bareNode && !trimmed.startsWith('x-axis') && !trimmed.startsWith('y-axis')) {
        const [, label, x, y] = bareNode
        const indent = line.slice(0, line.indexOf(trimmed))
        return `${indent}${label}: [${x}, ${y}]`
      }

      return line
    })
    .join('\n')
}

function isFlowchartLike(code: string): boolean {
  const firstLine = getFirstMeaningfulLine(code)
  return firstLine.startsWith('flowchart') || firstLine.startsWith('graph ')
}

function normalizeFlowchartBrTags(code: string): string {
  return code.replace(/<br\s*>/gi, '<br/>')
}

/** Mermaid does not support trailing inline `%%` comments on edge lines. */
function stripInlineFlowchartComments(code: string): string {
  return code
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('%%')) return line
      const idx = line.indexOf('%%')
      if (idx < 0) return line
      return line.slice(0, idx).replace(/\s+$/g, '')
    })
    .join('\n')
}

/** Fix malformed node labels like R1("(Router1")) -> R1("Router1"). */
function normalizeFlowchartNodeParens(code: string): string {
  return code
    .replace(/(\b[\w-]+)\(\("\(([^)]+)\)"\)\)/g, '$1("$2")')
    .replace(/(\b[\w-]+)\("\(([^)]+)\)"\)/g, '$1("$2")')
    .replace(/(\b[\w-]+)\("\(?([^)"]+?)\)?"\)\)/g, '$1("$2")')
}

function splitMergedFlowchartLines(code: string): string {
  return code
    .split('\n')
    .flatMap((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('%%')) return [line]

      const merged = trimmed.match(
        /^(flowchart|graph)(\s+(?:TB|BT|RL|LR|TD|DT|DR))?\s+(subgraph\b.+)$/i
      )
      if (merged) {
        return [`${merged[1]}${merged[2] ?? ''}`, merged[3]!]
      }

      const mergedHeader = trimmed.match(
        /^(flowchart|graph)(\s+(?:TB|BT|RL|LR|TD|DT|DR))?\s+(\S.+)$/i
      )
      if (mergedHeader && looksLikeFlowchartNodeContent(mergedHeader[3]!)) {
        return [`${mergedHeader[1]}${mergedHeader[2] ?? ''}`, mergedHeader[3]!]
      }

      return [line]
    })
    .join('\n')
}

function normalizeBareSubgraphTitles(code: string): string {
  let counter = 0

  return code
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      if (!/^subgraph\b/i.test(trimmed)) return line

      const indent = line.slice(0, line.indexOf(trimmed))

      if (/^subgraph\s+.+\[[^\]]+\]\s*$/i.test(trimmed)) {
        return line
      }

      if (/^subgraph\s+[\w-]+\s*\["[^"]+"\]\s*$/i.test(trimmed)) {
        return line
      }

      let titlePart = trimmed.replace(/^subgraph\s+/i, '').trim()
      titlePart = titlePart.replace(/[\s\-–—=~·.…_]+$/g, '').trim()
      if (!titlePart) return line

      if (/^[\w-]+$/.test(titlePart)) {
        return `${indent}subgraph ${titlePart}`
      }

      counter += 1
      const escaped = titlePart.replace(/"/g, '#quot;')
      return `${indent}subgraph sg_${counter}["${escaped}"]`
    })
    .join('\n')
}

function quoteSubgraphTitles(code: string): string {
  return code.replace(/subgraph\s+([\w-]+)\[([^\]"'\n]+)\]/gi, (_full, id, title) => {
    if (title.includes('"')) return _full
    const escaped = title.replace(/"/g, '#quot;')
    return `subgraph ${id}["${escaped}"]`
  })
}

function collectFlowchartNodeIds(lines: string[]): Set<string> {
  const ids = new Set<string>()
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('%%') || /^subgraph\b/i.test(trimmed) || trimmed === 'end') {
      continue
    }
    const match = trimmed.match(/^([\w-]+)[\[\({<]/)
    if (match) ids.add(match[1]!)
  }
  return ids
}

function normalizeFlowchartSubgraphIdCollisions(code: string): string {
  const lines = code.split('\n')
  const result: string[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]!
    const trimmed = line.trim()
    const subgraphMatch = trimmed.match(
      /^subgraph\s+([\w-]+)(?:\["([^"]+)"\]|\[([^\]"'\n]+)\])?\s*$/i
    )

    if (!subgraphMatch) {
      result.push(line)
      index++
      continue
    }

    const subgraphId = subgraphMatch[1]!
    const quotedTitle = subgraphMatch[2]
    const bracketTitle = subgraphMatch[3]
    const blockLines: string[] = []
    index++

    while (index < lines.length) {
      const innerLine = lines[index]!
      if (innerLine.trim() === 'end') break
      blockLines.push(innerLine)
      index++
    }

    const nodeIds = collectFlowchartNodeIds(blockLines)
    let nextSubgraphId = subgraphId
    let titleSuffix = ''

    if (quotedTitle !== undefined) {
      titleSuffix = `["${quotedTitle}"]`
    } else if (bracketTitle !== undefined) {
      titleSuffix = `["${bracketTitle.replace(/"/g, '#quot;')}"]`
    }

    if (nodeIds.has(subgraphId)) {
      nextSubgraphId = `${subgraphId}_grp`
      if (!titleSuffix) {
        titleSuffix = `["${subgraphId}"]`
      }
    }

    const indent = line.slice(0, line.indexOf(trimmed))
    result.push(`${indent}subgraph ${nextSubgraphId}${titleSuffix}`)
    result.push(...blockLines)

    if (index < lines.length && lines[index]!.trim() === 'end') {
      result.push(lines[index]!)
      index++
    }
  }

  return result.join('\n')
}

const MAX_FLOWCHART_NODES = 80

function countFlowchartNodeDefinitions(code: string): number {
  let count = 0
  for (const line of code.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('%%') || trimmed.startsWith('subgraph')) continue
    if (/-->|---|==>|-.->|--o|--x|===/.test(trimmed)) count++
    else if (/^[\w-]+[\[\({<{]/.test(trimmed)) count++
  }
  return count
}

export function validateFlowchartSize(code: string): { ok: boolean; error?: string } | null {
  if (!isFlowchartLike(code)) return null
  const count = countFlowchartNodeDefinitions(code)
  if (count > MAX_FLOWCHART_NODES) {
    return {
      ok: false,
      error: `流程图节点/连线过多（${count} 条），建议拆分为多个子图（上限 ${MAX_FLOWCHART_NODES}）`
    }
  }
  return { ok: true }
}

export interface SankeyRow {
  source: string
  target: string
  value: number
}

export function parseSankeyRows(code: string): SankeyRow[] {
  const normalized = normalizeSankeyLayout(code.trim())
  const rows: SankeyRow[] = []

  for (const line of normalized.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('%%') || isSankeyHeaderLine(trimmed)) continue

    const parts = parseSankeyCsvFields(trimmed).map((part) => unwrapSankeyField(part))
    if (parts.length < 3) continue

    const value = Number.parseFloat(parts[parts.length - 1]!)
    if (!Number.isFinite(value)) continue

    rows.push({
      source: parts.slice(0, -2).join(', '),
      target: parts[parts.length - 2]!,
      value
    })
  }

  return rows
}

export function detectSankeyCycle(rows: SankeyRow[]): boolean {
  const graph = new Map<string, string[]>()
  const allNodes = new Set<string>()

  for (const { source, target } of rows) {
    allNodes.add(source)
    allNodes.add(target)
    const neighbors = graph.get(source) ?? []
    neighbors.push(target)
    graph.set(source, neighbors)
  }

  const visited = new Set<string>()
  const stack = new Set<string>()

  const dfs = (node: string): boolean => {
    visited.add(node)
    stack.add(node)
    for (const next of graph.get(node) ?? []) {
      if (!visited.has(next)) {
        if (dfs(next)) return true
      } else if (stack.has(next)) {
        return true
      }
    }
    stack.delete(node)
    return false
  }

  for (const node of allNodes) {
    if (!visited.has(node) && dfs(node)) return true
  }

  return false
}

export function validateSankeyCode(code: string): { ok: boolean; error?: string } {
  const rows = parseSankeyRows(code)
  if (rows.length === 0) {
    return { ok: false, error: '桑基图需要 CSV 格式：source,target,value（首行可为 sankey-beta）' }
  }
  if (detectSankeyCycle(rows)) {
    return {
      ok: false,
      error: '桑基图不允许环路。请确保 source→target 构成 DAG，或改用 flowchart 表示循环流程。'
    }
  }
  return { ok: true }
}

/**
 * Mermaid v11 sankey-beta lexer only accepts ASCII characters (U+0020..U+007E) in
 * source/target fields. CJK / non-ASCII fields throw `Expecting 'DQUOTE', got 'ESCAPED_TEXT'`.
 * Detect that case so we can re-render the same data via ECharts sankey series.
 */
export function sankeyHasNonAsciiFields(code: string): boolean {
  const rows = parseSankeyRows(code)
  if (rows.length === 0) return false
  return rows.some(({ source, target }) => NON_ASCII_RE.test(source) || NON_ASCII_RE.test(target))
}

/**
 * Convert sankey-beta CSV into a minimal ECharts sankey option JSON string.
 * Falls back to an empty `sankey-beta` header when the input has no parseable rows.
 */
export function sankeyCsvToEchartsJson(code: string): string {
  const rows = parseSankeyRows(code)
  if (rows.length === 0) return ''

  const nodes = new Map<string, true>()
  for (const { source, target } of rows) {
    nodes.set(source, true)
    nodes.set(target, true)
  }

  const option = {
    series: [
      {
        type: 'sankey',
        layout: 'none',
        emphasis: { focus: 'adjacency' },
        data: [...nodes.keys()].map((name) => ({ name })),
        links: rows.map(({ source, target, value }) => ({ source, target, value })),
        layoutIterations: 32,
        nodeAlign: 'justify',
        lineStyle: { color: 'gradient', curveness: 0.5 }
      }
    ]
  }

  return JSON.stringify(option, null, 2)
}

export function isSankeyDiagram(code: string, language = ''): boolean {
  return isSankeyLike(code, normalizeLanguageId(language))
}

/** Put flowchart header and first node on separate lines when the model merges them. */
const FLOWCHART_DIRECTION_ONLY = /^(?:TB|BT|RL|LR|TD|DT|DR)$/i

function looksLikeFlowchartNodeContent(rest: string): boolean {
  const trimmed = rest.trim()
  if (!trimmed || FLOWCHART_DIRECTION_ONLY.test(trimmed)) return false
  return /-->|---|==>|-.->|--o|--x|===|[\[\({<{]|^\s*subgraph\b/i.test(trimmed)
}

function normalizeFlowchartLayout(code: string): string {
  const lines = code.split('\n')
  const firstIndex = lines.findIndex((line) => {
    const trimmed = line.trim()
    return trimmed.length > 0 && !trimmed.startsWith('%%')
  })
  if (firstIndex < 0) return code

  const firstLine = lines[firstIndex].trim()
  const mergedHeader = firstLine.match(
    /^(flowchart|graph)(\s+(?:TB|BT|RL|LR|TD|DT|DR))?\s+(\S.+)$/i
  )
  if (!mergedHeader) return code

  const [, kind, direction = '', rest] = mergedHeader
  if (!looksLikeFlowchartNodeContent(rest)) return code

  lines[firstIndex] = `${kind}${direction}\n${rest}`
  return lines.join('\n')
}

const FLOWCHART_LABEL_SPECIAL = /[()/#;]|(?:\/)/

function quoteFlowchartNodeLabels(code: string): string {
  let next = code.replace(/(\b[\w-]+)\[([^\]"'\n]+)\]/g, (full, id, label) => {
    if (!FLOWCHART_LABEL_SPECIAL.test(label)) return full
    const escaped = label.replace(/"/g, '#quot;')
    return `${id}["${escaped}"]`
  })

  next = next.replace(/(\b[\w-]+)\((?!\()([^)"'\n]+)\)/g, (full, id, label) => {
    if (!FLOWCHART_LABEL_SPECIAL.test(label)) return full
    const escaped = label.replace(/"/g, '#quot;')
    return `${id}("${escaped}")`
  })

  return next
}

const FENCE_TO_MERMAID_HEADER: Record<string, string> = {
  sankey: 'sankey-beta',
  flowchart: 'flowchart',
  graph: 'flowchart',
  gantt: 'gantt',
  pie: 'pie',
  xychart: 'xychart-beta',
  quadrant: 'quadrantChart',
  quadrantchart: 'quadrantChart',
  journey: 'journey',
  sequencediagram: 'sequenceDiagram',
  sequence: 'sequenceDiagram',
  statediagram: 'stateDiagram-v2',
  state: 'stateDiagram-v2',
  mindmap: 'mindmap',
  timeline: 'timeline',
  gitgraph: 'gitGraph',
  orgchart: 'flowchart TD',
  org: 'flowchart TD',
  organization: 'flowchart TD',
  organizationchart: 'flowchart TD',
  conceptmap: 'mindmap',
  concept: 'mindmap',
  'concept-map': 'mindmap'
}

function hasMermaidHeader(code: string, header: string): boolean {
  const firstLine = getFirstMeaningfulLine(code)
  const normalizedHeader = header.toLowerCase()
  return firstLine === normalizedHeader || firstLine.startsWith(`${normalizedHeader} `)
}

/** Ensure Mermaid diagram type header exists before render (e.g. sankey CSV). */
export function prepareMermaidCode(language: string, code: string): string {
  let trimmed = code.trim()
  if (!trimmed) return trimmed

  const normalized = normalizeLanguageId(language)

  if (isQuadrantLike(trimmed)) {
    return normalizeQuadrantChartCode(trimmed)
  }

  if (isSankeyLike(trimmed, normalized)) {
    return normalizeSankeyLayout(trimmed)
  }

  const headerFromFence = FENCE_TO_MERMAID_HEADER[normalized]

  if (!hasAnyMermaidStarter(trimmed)) {
    if (
      headerFromFence &&
      !hasMermaidHeader(trimmed, headerFromFence) &&
      !hasMermaidHeader(trimmed, normalized)
    ) {
      trimmed = `${headerFromFence}\n${trimmed}`
    }
  }

  if (isFlowchartLike(trimmed)) {
    trimmed = normalizeFlowchartBrTags(trimmed)
    trimmed = stripInlineFlowchartComments(trimmed)
    trimmed = splitMergedFlowchartLines(trimmed)
    trimmed = normalizeFlowchartLayout(trimmed)
    trimmed = normalizeBareSubgraphTitles(trimmed)
    trimmed = quoteSubgraphTitles(trimmed)
    trimmed = normalizeFlowchartSubgraphIdCollisions(trimmed)
    trimmed = normalizeFlowchartNodeParens(trimmed)
    trimmed = quoteFlowchartNodeLabels(trimmed)
  }

  return trimmed
}

function getSeriesTypes(parsed: Record<string, unknown>): string[] {
  const series = parsed.series
  if (!series) return []
  const list = Array.isArray(series) ? series : [series]
  return list
    .filter((item): item is { type?: string } => Boolean(item && typeof item === 'object'))
    .map((item) => item.type ?? 'line')
}

function looksLikeEchartsJson(code: string): boolean {
  const trimmed = code.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false

  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return false

    if (
      'series' in parsed ||
      'xAxis' in parsed ||
      'yAxis' in parsed ||
      'dataset' in parsed ||
      'radar' in parsed ||
      'geo' in parsed ||
      'visualMap' in parsed ||
      'calendar' in parsed ||
      'singleAxis' in parsed ||
      'parallel' in parsed ||
      'title' in parsed ||
      ('nodes' in parsed && 'links' in parsed)
    ) {
      return true
    }

    const types = getSeriesTypes(parsed)
    return types.some((type) =>
      ['heatmap', 'radar', 'sankey', 'wordCloud', 'graph', 'lines', 'candlestick'].includes(type)
    )
  } catch {
    return false
  }
}

const GENERIC_CODE_LANGUAGE_IDS = new Set(['', 'text', 'plaintext', 'txt', 'code', 'plain'])

export function looksLikeLatex(code: string): boolean {
  const trimmed = code.trim()
  if (!trimmed) return false
  if (looksLikeEchartsJson(trimmed)) return false
  if (looksLikeMermaid(trimmed)) return false

  const patterns = [
    /\\frac\b/,
    /\\sum\b/,
    /\\int\b/,
    /\\begin\{/,
    /\\sqrt\b/,
    /\\alpha\b/,
    /\\beta\b/,
    /\\gamma\b/,
    /\\cdot\b/,
    /\\times\b/,
    /\\leq\b/,
    /\\geq\b/,
    /\\infty\b/,
    /\\pm\b/,
    /\\rightarrow\b/,
    /\^\{[^}]+\}/,
    /_\{[^}]+\}/
  ]

  return patterns.some((pattern) => pattern.test(trimmed))
}

export function repairMathCode(code: string): string {
  let text = code.trim()
  text = text.replace(/^\$\$\s*/, '').replace(/\s*\$\$$/, '')
  text = text.replace(/^\\\[\s*/, '').replace(/\s*\\\]$/, '')
  return text.trim()
}

export function detectDiagramKind(language: string, code: string): DiagramBlockKind {
  const normalized = normalizeLanguageId(language)

  if (MATH_LANGUAGE_IDS.has(normalized)) return 'math'
  if (ECHARTS_LANGUAGE_IDS.has(normalized)) return 'echarts'
  if (looksLikeEchartsJson(code)) return 'echarts'
  if (MERMAID_LANGUAGE_IDS.has(normalized)) return 'mermaid'
  if (looksLikeMermaid(code)) return 'mermaid'
  if (GENERIC_CODE_LANGUAGE_IDS.has(normalized) && looksLikeLatex(code)) return 'math'

  return 'code'
}

export function getMermaidDiagramLabel(code: string, language = ''): string {
  const firstLine = getFirstMeaningfulLine(code)
  const normalizedLang = normalizeLanguageId(language)

  if (['orgchart', 'org', 'organization', 'organizationchart'].includes(normalizedLang)) {
    return '组织结构图'
  }
  if (['conceptmap', 'concept', 'concept-map'].includes(normalizedLang)) {
    return '概念图'
  }

  if (looksLikeSankeyCsv(code) || firstLine.startsWith('sankey')) return '桑基图'
  if (firstLine.startsWith('flowchart') || firstLine.startsWith('graph')) return '流程图'
  if (firstLine.startsWith('sequencediagram')) return '时序图'
  if (firstLine.startsWith('statediagram') || firstLine.startsWith('state ')) return '状态图'
  if (firstLine.startsWith('journey')) return '用户旅程图'
  if (firstLine.startsWith('c4') || firstLine.startsWith('architecture')) return '架构拓扑'
  if (firstLine.startsWith('pie')) return '饼图'
  if (firstLine.startsWith('xychart')) return 'XY图表'
  if (firstLine.startsWith('gantt')) return '甘特图'
  if (firstLine.startsWith('quadrantchart') || firstLine.startsWith('quadrant')) return '象限图'
  if (firstLine.startsWith('erdiagram') || firstLine.startsWith('er ')) return 'ER 图'
  if (firstLine.startsWith('classdiagram')) return '类图'
  if (firstLine.startsWith('mindmap')) return '思维导图'
  if (firstLine.startsWith('timeline')) return '时间线图'
  if (firstLine.startsWith('gitgraph')) return 'Git 图'

  return '图表'
}

const ECHARTS_TYPE_LABELS: Record<string, string> = {
  bar: '柱状图',
  line: '折线图',
  scatter: '散点图',
  pie: '饼图',
  radar: '雷达图',
  map: '地图',
  heatmap: '热力图',
  graph: '关系图',
  sankey: '桑基图',
  funnel: '漏斗图',
  gauge: '仪表盘',
  candlestick: 'K 线图',
  boxplot: '箱线图',
  wordCloud: '词云图'
}

const MULTI_SERIES_TYPE_LABELS: Record<string, string> = {
  bar: '多系列柱状图',
  line: '多系列折线图',
  scatter: '多系列散点图',
  pie: '多系列饼图',
  radar: '多系列雷达图',
  heatmap: '多系列热力图'
}

export function getEchartsDiagramLabel(code: string, language = ''): string {
  const normalizedLang = normalizeLanguageId(language)
  if (['knowledgegraph', 'knowledge-graph', 'graphchart'].includes(normalizedLang)) {
    return '知识图谱'
  }

  try {
    const parsed = JSON.parse(code.trim()) as {
      series?: Array<{ type?: string; areaStyle?: unknown; stack?: unknown }>
    }
    const series = parsed.series
    if (!Array.isArray(series) || series.length === 0) return '统计图表'

    const types = series.map((item) => item.type ?? 'line')
    const uniqueTypes = [...new Set(types)]

    if (series.length > 1) {
      if (uniqueTypes.length === 1) {
        const type = uniqueTypes[0]
        return MULTI_SERIES_TYPE_LABELS[type] ?? '多系列图表'
      }
      return '多系列图表'
    }

    const primary = series[0]
    const type = primary.type ?? 'line'

    if (type === 'line' && primary.areaStyle) return '面积图'
    if (type === 'bar') {
      const hasHorizontal = Boolean(
        (parsed as { xAxis?: { type?: string }; yAxis?: { type?: string } }).yAxis?.type ===
          'category' &&
          (parsed as { xAxis?: { type?: string } }).xAxis?.type === 'value'
      )
      return hasHorizontal ? '条形图' : '柱状图'
    }

    if (type === 'graph' || type === 'lines') return '知识图谱'

    return ECHARTS_TYPE_LABELS[type] ?? '统计图表'
  } catch {
    return '统计图表'
  }
}

export function getEchartsCanvasMinHeight(code: string): number {
  try {
    const parsed = JSON.parse(code.trim()) as { series?: Array<{ type?: string }> }
    const types = getSeriesTypes(parsed as Record<string, unknown>)
    if (types.includes('wordCloud')) return 360
    if (types.includes('sankey')) return 420
    if (types.includes('heatmap')) return 320
    if (types.includes('radar')) return 360
    if (types.includes('graph') || types.includes('lines')) return 360
    if (types.length > 1) return 300
    return 240
  } catch {
    return 240
  }
}
