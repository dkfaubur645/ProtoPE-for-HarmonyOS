import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { WebSearchProviderId } from '@shared/types/webSearch'
import {
  DEFAULT_WEB_SEARCH_PROVIDER,
  WEB_SEARCH_RESULT_COUNT_DEFAULT
} from '@shared/webSearch/providers'
import { createMainBackedStorage } from '@renderer/stores/createMainBackedStorage'

interface WebSearchConfigState {
  provider: WebSearchProviderId
  apiKey: string
  resultCount: number

  setProvider: (provider: WebSearchProviderId) => void
  setApiKey: (apiKey: string) => void
  setResultCount: (count: number) => void
  isConfigured: () => boolean
}

export const useWebSearchConfigStore = create<WebSearchConfigState>()(
  persist(
    (set, get) => ({
      provider: DEFAULT_WEB_SEARCH_PROVIDER,
      apiKey: '',
      resultCount: WEB_SEARCH_RESULT_COUNT_DEFAULT,

      setProvider: (provider) => set({ provider }),
      setApiKey: (apiKey) => set({ apiKey }),
      setResultCount: (resultCount) => set({ resultCount }),

      isConfigured: () => Boolean(get().apiKey.trim())
    }),
    {
      name: 'protope-web-search-config',
      storage: createJSONStorage(createMainBackedStorage)
    }
  )
)
