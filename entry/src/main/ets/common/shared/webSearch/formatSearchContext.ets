import { ChatSearchSource } from '../../../model/ExpertTypes';
import { WebSearchResult } from '../../../model/WebSearchTypes';
import { sanitizeSearchSnippet } from './sanitizeWebSearchArtifacts';

export function formatSearchSourcesDetail(results: WebSearchResult[]): string {
  if (results.length === 0) {
    return '';
  }
  const lines: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    const title = sanitizeSearchSnippet(item.title.length > 0 ? item.title : '（无标题）');
    const url = item.url.trim();
    const snippet = sanitizeSearchSnippet(item.snippet);
    const block: string[] = [`${i + 1}. ${title}`];
    if (url.length > 0) {
      block.push(`   ${url}`);
    }
    if (snippet.length > 0) {
      block.push(`   ${snippet}`);
    }
    lines.push(block.join('\n'));
  }
  return lines.join('\n\n');
}

export function formatSearchContextForLLM(userQuestion: string, results: WebSearchResult[]): string {
  if (results.length === 0) {
    return `${userQuestion}\n\n（联网搜索未返回有效结果，请基于已有知识回答，并说明未能检索到最新网页信息。）`;
  }
  const references: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    const title = sanitizeSearchSnippet(item.title.length > 0 ? item.title : '无标题');
    const url = item.url.trim();
    const snippet = sanitizeSearchSnippet(item.snippet);
    let block = `[${i + 1}] ${title}`;
    if (url.length > 0) {
      block = `${block}\n链接: ${url}`;
    }
    if (snippet.length > 0) {
      block = `${block}\n摘要: ${snippet}`;
    }
    references.push(block);
  }
  return `【联网搜索结果】\n${references.join('\n\n')}\n\n【用户问题】\n${userQuestion}\n\n` +
    '请优先基于以上联网搜索结果回答；直接给出结论，不要在回复中列出引用来源或来源序号。若信息不足请明确说明，不要编造链接或来源。';
}

export function getSearchCollapsedLabel(resultCount: number): string {
  return `联网搜索到 ${resultCount} 条结果`;
}

export function getSearchStepLabel(resultCount: number, failed: boolean = false): string {
  if (failed) {
    return '联网搜索失败，将基于已有知识回答';
  }
  return `已联网检索 ${resultCount} 条`;
}

export function copySearchResultsToSources(results: WebSearchResult[]): ChatSearchSource[] {
  const sources: ChatSearchSource[] = [];
  for (let i = 0; i < results.length; i++) {
    const src = new ChatSearchSource();
    src.title = results[i].title;
    src.url = results[i].url;
    src.snippet = results[i].snippet;
    sources.push(src);
  }
  return sources;
}
