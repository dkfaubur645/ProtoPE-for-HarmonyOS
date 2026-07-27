import { getUserPreferencesService } from '../services/UserPreferencesService'
import type { AIProvider } from '@shared/types/ai'
import { DEFAULT_AI_PROVIDER, getProviderConfig } from '@shared/ai/providers'

interface AIConfigFromDisk {
  provider: AIProvider
  model: string
  apiKey: string
  baseURL: string
}

/**
 * Read the persisted AI config from user preferences.
 * The config is stored by the renderer's useAIConfigStore via createMainBackedStorage
 * under the key 'protope-ai-config'.
 */
export async function readAIConfigFromDisk(): Promise<AIConfigFromDisk> {
  try {
    const raw = await getUserPreferencesService().get('protope-ai-config')
    if (raw) {
      const parsed = JSON.parse(raw) as {
        state?: {
          modelEntries?: Array<{
            id: string
            template: string
            modelId: string
            baseURL: string
            apiKey: string
            enabled: boolean
          }>
          activeEntryId?: string | null
          provider?: string
          model?: string
        }
      }

      const state = parsed.state
      if (state) {
        // Try to find the active entry
        const entries = state.modelEntries ?? []
        const activeEntry = entries.find((e) => e.id === state.activeEntryId && e.enabled)
          ?? entries.find((e) => e.enabled)
          ?? entries[0]

        if (activeEntry) {
          return {
            provider: activeEntry.template as AIProvider,
            model: activeEntry.modelId,
            apiKey: activeEntry.apiKey ?? '',
            baseURL: activeEntry.baseURL || getProviderConfig(activeEntry.template as AIProvider).baseURL
          }
        }

        // Fallback to legacy provider/model fields
        if (state.provider && state.model) {
          const provider = state.provider as AIProvider
          return {
            provider,
            model: state.model,
            apiKey: '',
            baseURL: getProviderConfig(provider).baseURL
          }
        }
      }
    }
  } catch {
    // Config file doesn't exist or is malformed — use defaults
  }

  // Default fallback
  const defaultConfig = getProviderConfig(DEFAULT_AI_PROVIDER)
  return {
    provider: DEFAULT_AI_PROVIDER,
    model: defaultConfig.defaultModel,
    apiKey: '',
    baseURL: defaultConfig.baseURL
  }
}
