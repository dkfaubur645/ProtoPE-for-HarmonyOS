import type { WebSearchResult } from '@shared/types/webSearch'
import { sanitizeSearchSnippet } from '@shared/webSearch/sanitizeWebSearchArtifacts'

export function formatSearchSourcesDetail(results: WebSearchResult[]): string {
  if (results.length === 0) return ''

  return results
    .map((item, index) => {
      const title = sanitizeSearchSnippet(item.title.trim() || '（无标题）')
      const url = item.url.trim()
      const snippet = sanitizeSearchSnippet(item.snippet.trim())
      const lines = [`${index + 1}. ${title}`]
      if (url) lines.push(`   ${url}`)
      if (snippet) lines.push(`   ${snippet}`)
      return lines.join('\n')
    })
    .join('\n\n')
}

export function formatSearchContextForLLM(
  userQuestion: string,
  results: WebSearchResult[]
): string {
  if (results.length === 0) {
    return `${userQuestion}\n\n（联网搜索未返回有效结果，请基于已有知识回答，并说明未能检索到最新网页信息。）`
  }

  const references = results
    .map((item, index) => {
      const title = sanitizeSearchSnippet(item.title.trim() || '无标题')
      const url = item.url.trim()
      const snippet = sanitizeSearchSnippet(item.snippet.trim())
      return `[${index + 1}] ${title}${url ? `\n链接: ${url}` : ''}${snippet ? `\n摘要: ${snippet}` : ''}`
    })
    .join('\n\n')

  return `【联网搜索结果】
${references}

【用户问题】
${userQuestion}

请优先基于以上联网搜索结果回答；引用信息时用 [1][2] 标注来源序号。若信息不足请明确说明，不要编造链接或来源。`
}

export function getSearchStepLabel(resultCount: number, failed = false): string {
  if (failed) return '联网搜索失败，将基于已有知识回答'
  return `已联网检索 ${resultCount} 条`
}
