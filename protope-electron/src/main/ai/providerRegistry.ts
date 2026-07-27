import type { AIProvider } from '@shared/types/ai'
import { getProviderConfig } from '@shared/ai/providers'
import { createAdapter } from './adapters/OpenAICompatibleAdapter'
import type { ProviderAdapter } from './adapters/ProviderAdapter'

const adapterCache = new Map<string, ProviderAdapter>()

export function getProviderAdapter(provider: AIProvider, baseURL?: string): ProviderAdapter {
  const url = baseURL?.trim() || getProviderConfig(provider).baseURL
  const cached = adapterCache.get(url)
  if (cached) return cached

  const adapter = createAdapter(url)
  adapterCache.set(url, adapter)
  return adapter
}
