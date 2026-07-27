/** 联网搜索 Provider */
export type WebSearchProviderId = 'bocha' | 'metaso';

/** 联网搜索配置（不含 API Key 明文） */
export class WebSearchConfig {
  provider: WebSearchProviderId = 'bocha';
  resultCount: number = 5;
}

/** 联网搜索单条结果 */
export class WebSearchResult {
  title: string = '';
  url: string = '';
  snippet: string = '';
}

/** 联网搜索请求 */
export class WebSearchRequest {
  provider: WebSearchProviderId = 'bocha';
  apiKey: string = '';
  query: string = '';
  count: number = 5;
}
