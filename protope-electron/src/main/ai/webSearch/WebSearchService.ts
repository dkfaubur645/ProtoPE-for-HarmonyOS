import type {
  WebSearchRequest,
  WebSearchResponse,
  WebSearchTestResult
} from '@shared/types/webSearch'
import { searchBocha } from './bochaAdapter'
import { searchMetaso } from './metasoAdapter'

export async function searchWeb(request: WebSearchRequest): Promise<WebSearchResponse> {
  const query = request.query.trim()
  if (!query) {
    throw new Error('搜索关键词不能为空')
  }

  const results =
    request.provider === 'metaso' ? await searchMetaso(request) : await searchBocha(request)

  return {
    results,
    provider: request.provider
  }
}

export async function testWebSearchConnection(
  request: WebSearchRequest
): Promise<WebSearchTestResult> {
  try {
    const response = await searchWeb({
      ...request,
      query: request.query.trim() || '今天天气',
      count: Math.min(request.count ?? 3, 3)
    })

    if (response.results.length === 0) {
      return {
        ok: true,
        message: '连接成功，但未返回搜索结果（可尝试更换关键词）',
        resultCount: 0
      }
    }

    return {
      ok: true,
      message: `连接成功，检索到 ${response.results.length} 条结果`,
      resultCount: response.results.length
    }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : '连接测试失败'
    }
  }
}
