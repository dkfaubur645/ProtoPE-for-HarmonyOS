import type { EChartsOption } from 'echarts'

export const PROTOPE_ECHARTS_LIGHT_THEME = {
  color: ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'],
  backgroundColor: 'transparent',
  textStyle: {
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    color: '#262626'
  },
  title: {
    textStyle: { color: '#262626' }
  },
  legend: {
    textStyle: { color: '#525252' }
  },
  categoryAxis: {
    axisLine: { lineStyle: { color: '#d4d4d4' } },
    axisLabel: { color: '#525252' },
    splitLine: { lineStyle: { color: '#e5e5e5' } }
  },
  valueAxis: {
    axisLine: { lineStyle: { color: '#d4d4d4' } },
    axisLabel: { color: '#525252' },
    splitLine: { lineStyle: { color: '#e5e5e5' } }
  }
}

export const PROTOPE_ECHARTS_DARK_THEME = {
  color: ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#c084fc', '#22d3ee'],
  backgroundColor: 'transparent',
  textStyle: {
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    color: '#e5e5e5'
  },
  title: {
    textStyle: { color: '#e5e5e5' }
  },
  legend: {
    textStyle: { color: '#a3a3a3' }
  },
  categoryAxis: {
    axisLine: { lineStyle: { color: '#404040' } },
    axisLabel: { color: '#a3a3a3' },
    splitLine: { lineStyle: { color: '#303030' } }
  },
  valueAxis: {
    axisLine: { lineStyle: { color: '#404040' } },
    axisLabel: { color: '#a3a3a3' },
    splitLine: { lineStyle: { color: '#303030' } }
  }
}

export function getEchartsBackground(resolved: 'light' | 'dark'): string {
  return resolved === 'dark' ? '#171717' : '#ffffff'
}

export function repairEchartsJson(code: string): string {
  let trimmed = code.trim()
  trimmed = trimmed.replace(/^\s*\/\/.*$/gm, '')
  trimmed = trimmed.replace(/,\s*([}\]])/g, '$1')
  if (trimmed.includes("'") && !trimmed.includes('"')) {
    trimmed = trimmed.replace(/'/g, '"')
  }
  return trimmed.trim()
}

export function parseEchartsOption(code: string): EChartsOption {
  const trimmed = code.trim()
  try {
    const parsed = JSON.parse(trimmed) as EChartsOption
    return normalizeEchartsOption(parsed)
  } catch {
    const repaired = repairEchartsJson(trimmed)
    const parsed = JSON.parse(repaired) as EChartsOption
    return normalizeEchartsOption(parsed)
  }
}

function normalizeSankeySeries(series: Record<string, unknown>): Record<string, unknown> {
  const next = { ...series }

  if (!next.data && Array.isArray(next.nodes)) {
    next.data = next.nodes
    delete next.nodes
  }

  if (Array.isArray(next.links)) {
    const nodes = Array.isArray(next.data)
      ? (next.data as Array<{ name?: string }>)
      : []

    next.links = (next.links as Array<Record<string, unknown>>).map((link) => {
      const normalized = { ...link }
      if (typeof normalized.source === 'number' && nodes[normalized.source]?.name) {
        normalized.source = nodes[normalized.source].name
      }
      if (typeof normalized.target === 'number' && nodes[normalized.target]?.name) {
        normalized.target = nodes[normalized.target].name
      }
      return normalized
    })
  }

  if (!next.layoutIterations) {
    next.layoutIterations = 32
  }

  return next
}

export function normalizeEchartsOption(option: EChartsOption): EChartsOption {
  const raw = structuredClone(option) as Record<string, unknown>
  const topNodes = raw.nodes
  const topLinks = raw.links

  if (!raw.series && Array.isArray(topNodes) && Array.isArray(topLinks)) {
    raw.series = [
      {
        type: 'sankey',
        data: topNodes,
        links: topLinks,
        layoutIterations: 32
      }
    ]
  }

  if (Array.isArray(raw.series)) {
    raw.series = raw.series.map((item) => {
      if (!item || typeof item !== 'object') return item
      const series = item as Record<string, unknown>
      if (series.type !== 'sankey') return item

      const normalized = normalizeSankeySeries(series)
      if (!normalized.links && Array.isArray(topLinks)) {
        normalized.links = topLinks
      }
      if (!normalized.data && Array.isArray(topNodes)) {
        normalized.data = topNodes
      }
      return normalized
    })
  }

  delete raw.nodes
  delete raw.links

  return raw as EChartsOption
}

export function isLikelyCompleteJson(code: string): boolean {
  const trimmed = code.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false
  try {
    JSON.parse(trimmed)
    return true
  } catch {
    try {
      JSON.parse(repairEchartsJson(trimmed))
      return true
    } catch {
      return false
    }
  }
}
