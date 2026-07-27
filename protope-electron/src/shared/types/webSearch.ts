export type WebSearchProviderId = 'bocha' | 'metaso'

export interface WebSearchResult {
  title: string
  url: string
  snippet: string
}

export interface WebSearchRequest {
  provider: WebSearchProviderId
  apiKey: string
  query: string
  count?: number
}

export interface WebSearchResponse {
  results: WebSearchResult[]
  provider: WebSearchProviderId
}

export interface WebSearchTestResult {
  ok: boolean
  message: string
  resultCount?: number
}
