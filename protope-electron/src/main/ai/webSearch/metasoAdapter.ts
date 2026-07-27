import type { WebSearchRequest, WebSearchResult } from '@shared/types/webSearch'
import { sanitizeSearchSnippet } from '@shared/webSearch/sanitizeWebSearchArtifacts'

const METASO_SEARCH_URL = 'https://metaso.cn/api/v1/search'
const REQUEST_TIMEOUT_MS = 8000

interface MetasoSearchItem {
  title?: string
  name?: string
  url?: string
  link?: string
  snippet?: string
  summary?: string
  content?: string
}

interface MetasoSearchResponse {
  webpages?: MetasoSearchItem[]
  webPages?: MetasoSearchItem[]
  data?: MetasoSearchItem[] | { results?: MetasoSearchItem[]; webPages?: MetasoSearchItem[]; webpages?: MetasoSearchItem[] }
  results?: MetasoSearchItem[]
}

function extractMetasoItems(payload: MetasoSearchResponse): MetasoSearchItem[] {
  if (Array.isArray(payload.webpages)) return payload.webpages
  if (Array.isArray(payload.webPages)) return payload.webPages
  if (Array.isArray(payload.results)) return payload.results
  if (Array.isArray(payload.data)) return payload.data
  if (payload.data && typeof payload.data === 'object') {
    const nested = payload.data
    if (Array.isArray(nested.webpages)) return nested.webpages
    if (Array.isArray(nested.webPages)) return nested.webPages
    if (Array.isArray(nested.results)) return nested.results
  }
  return []
}

function normalizeMetasoItem(item: MetasoSearchItem): WebSearchResult | null {
  const title = sanitizeSearchSnippet((item.title ?? item.name ?? '').trim())
  const url = (item.link ?? item.url ?? '').trim()
  const snippet = sanitizeSearchSnippet((item.snippet ?? item.summary ?? item.content ?? '').trim())
  if (!title && !url && !snippet) return null
  return { title, url, snippet }
}

export async function searchMetaso(request: WebSearchRequest): Promise<WebSearchResult[]> {
  const apiKey = request.apiKey.trim()
  if (!apiKey) {
    throw new Error('请填写秘塔 API Key')
  }

  const count = Math.min(Math.max(request.count ?? 5, 1), 10)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(METASO_SEARCH_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        q: request.query.trim(),
        scope: 'webpage',
        size: count,
        page: 1,
        includeSummary: true,
        includeRawContent: false,
        conciseSnippet: false
      }),
      signal: controller.signal
    })

    if (response.status === 401 || response.status === 403) {
      throw new Error('秘塔 API Key 无效或无权访问')
    }

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(
        errText.trim()
          ? `秘塔搜索失败（HTTP ${response.status}）：${errText.slice(0, 120)}`
          : `秘塔搜索失败（HTTP ${response.status}）`
      )
    }

    const payload = (await response.json()) as MetasoSearchResponse
    return extractMetasoItems(payload)
      .map(normalizeMetasoItem)
      .filter((item): item is WebSearchResult => Boolean(item))
      .slice(0, count)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('秘塔搜索请求超时，请稍后重试')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}
