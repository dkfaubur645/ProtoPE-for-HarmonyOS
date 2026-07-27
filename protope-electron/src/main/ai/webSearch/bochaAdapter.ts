import type { WebSearchRequest, WebSearchResult } from '@shared/types/webSearch'
import { sanitizeSearchSnippet } from '@shared/webSearch/sanitizeWebSearchArtifacts'

const BOCHA_SEARCH_URL = 'https://api.bochaai.com/v1/web-search'
const REQUEST_TIMEOUT_MS = 8000

interface BochaWebPage {
  name?: string
  url?: string
  snippet?: string
  summary?: string
}

interface BochaSearchResponse {
  data?: {
    webPages?: {
      value?: BochaWebPage[]
    }
  }
  webPages?: {
    value?: BochaWebPage[]
  }
}

function normalizeBochaPage(page: BochaWebPage): WebSearchResult | null {
  const title = sanitizeSearchSnippet(page.name?.trim() ?? '')
  const url = page.url?.trim() ?? ''
  const snippet = sanitizeSearchSnippet((page.summary ?? page.snippet ?? '').trim())
  if (!title && !url && !snippet) return null
  return { title, url, snippet }
}

export async function searchBocha(request: WebSearchRequest): Promise<WebSearchResult[]> {
  const apiKey = request.apiKey.trim()
  if (!apiKey) {
    throw new Error('请填写博查 API Key')
  }

  const count = Math.min(Math.max(request.count ?? 5, 1), 10)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(BOCHA_SEARCH_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        query: request.query.trim(),
        count,
        summary: true,
        freshness: 'noLimit'
      }),
      signal: controller.signal
    })

    if (response.status === 401 || response.status === 403) {
      throw new Error('博查 API Key 无效或无权访问')
    }

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(
        errText.trim()
          ? `博查搜索失败（HTTP ${response.status}）：${errText.slice(0, 120)}`
          : `博查搜索失败（HTTP ${response.status}）`
      )
    }

    const payload = (await response.json()) as BochaSearchResponse
    const pages = payload.data?.webPages?.value ?? payload.webPages?.value ?? []

    return pages
      .map(normalizeBochaPage)
      .filter((item): item is WebSearchResult => Boolean(item))
      .slice(0, count)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('博查搜索请求超时，请稍后重试')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}
