import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AIProvider, ModelConfigEntry } from '@shared/types/ai'
import {
  DEFAULT_AI_PROVIDER,
  getProviderConfig,
  providerRequiresApiKey
} from '@shared/ai/providers'
import {
  getConfiguredModels,
  resolveModelSelection as resolveConfiguredModelSelection,
  migrateLegacyConfig,
  normalizeAIConfigSnapshot,
  entryToRequestFields,
  getDefaultBaseURL,
  getDefaultModelId,
  type AIConfigSnapshot,
  type ConfiguredModel,
  type ModelSelection
} from '@shared/ai/configuredModels'
import { createMainBackedStorage } from '@renderer/stores/createMainBackedStorage'
import { getIPC } from '@renderer/ipc'
import { randomUUID } from '@renderer/utils/id'

const AI_CONFIG_STORAGE_KEY = 'protope-ai-config'

interface PersistedAIConfigState {
  state: AIConfigSnapshot & { provider: AIProvider; model: string }
  version: number
}

interface AIConfigState extends AIConfigSnapshot {
  /** Derived from active entry — kept for backward-compatible call sites. */
  provider: AIProvider
  model: string
  /** Cached local model list from last Ollama detection. */
  ollamaModels: string[]

  setActiveEntry: (id: string) => void
  addModelEntry: (entry: Omit<ModelConfigEntry, 'sortOrder'>) => ModelConfigEntry | null
  updateModelEntry: (id: string, patch: Partial<Omit<ModelConfigEntry, 'id' | 'sortOrder'>>) => boolean
  removeModelEntry: (id: string) => boolean
  setEntryEnabled: (id: string, enabled: boolean) => void
  getEntryById: (id: string) => ModelConfigEntry | undefined
  setOllamaModels: (models: string[]) => void
  getApiKey: (provider?: AIProvider) => string
  getBaseURL: (provider?: AIProvider) => string
  requiresApiKey: (provider?: AIProvider) => boolean
  getConfiguredModels: () => ConfiguredModel[]
  resolveModelSelection: (selection?: ModelSelection | null) => ConfiguredModel | null
  persistNow: () => Promise<boolean>
}

function syncActiveFields(state: AIConfigSnapshot): { provider: AIProvider; model: string } {
  const entry = state.modelEntries.find((item) => item.id === state.activeEntryId)
  if (!entry) {
    return {
      provider: DEFAULT_AI_PROVIDER,
      model: getProviderConfig(DEFAULT_AI_PROVIDER).defaultModel
    }
  }
  const fields = entryToRequestFields(entry)
  return { provider: fields.provider, model: fields.model }
}

function buildSnapshot(state: AIConfigState): AIConfigSnapshot {
  return {
    modelEntries: state.modelEntries,
    activeEntryId: state.activeEntryId
  }
}

function serializePersistedState(state: AIConfigState): string {
  const payload: PersistedAIConfigState = {
    state: {
      modelEntries: state.modelEntries,
      activeEntryId: state.activeEntryId,
      provider: state.provider,
      model: state.model
    },
    version: 4
  }
  return JSON.stringify(payload)
}

function createDefaultEntry(
  template: ModelConfigEntry['template'] = 'deepseek',
  sortOrder = 0
): ModelConfigEntry {
  return {
    id: randomUUID(),
    name: '',
    template,
    modelId: getDefaultModelId(template),
    baseURL: getDefaultBaseURL(template),
    apiKey: '',
    enabled: true,
    sortOrder
  }
}

export const useAIConfigStore = create<AIConfigState>()(
  persist(
    (set, get) => ({
      modelEntries: [],
      activeEntryId: null,
      provider: DEFAULT_AI_PROVIDER,
      model: getProviderConfig(DEFAULT_AI_PROVIDER).defaultModel,
      ollamaModels: [],

      setActiveEntry: (id) => {
        const entry = get().modelEntries.find((item) => item.id === id)
        if (!entry) return
        const fields = entryToRequestFields(entry)
        set({ activeEntryId: id, provider: fields.provider, model: fields.model })
      },

      addModelEntry: (entry) => {
        const state = get()
        const sortOrder = state.modelEntries.length
        const created: ModelConfigEntry = {
          ...entry,
          id: entry.id || randomUUID(),
          sortOrder
        }
        const modelEntries = [...state.modelEntries, created]
        const activeEntryId = state.activeEntryId ?? created.id
        const sync = syncActiveFields({ modelEntries, activeEntryId })
        set({ modelEntries, activeEntryId, ...sync })
        return created
      },

      updateModelEntry: (id, patch) => {
        const state = get()
        const exists = state.modelEntries.some((item) => item.id === id)
        if (!exists) return false

        const modelEntries = state.modelEntries.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        )
        const nextState = { modelEntries, activeEntryId: state.activeEntryId }
        const sync = state.activeEntryId === id ? syncActiveFields(nextState) : {}
        set({ ...nextState, ...sync })
        return true
      },

      removeModelEntry: (id) => {
        const state = get()
        if (!state.modelEntries.some((item) => item.id === id)) return false

        const modelEntries = state.modelEntries
          .filter((item) => item.id !== id)
          .map((item, index) => ({ ...item, sortOrder: index }))

        let activeEntryId = state.activeEntryId
        if (activeEntryId === id) {
          const configured = getConfiguredModels({ modelEntries, activeEntryId: null })
          activeEntryId = configured[0]?.id ?? modelEntries[0]?.id ?? null
        }

        const sync = syncActiveFields({ modelEntries, activeEntryId })
        set({ modelEntries, activeEntryId, ...sync })
        return true
      },

      setEntryEnabled: (id, enabled) => {
        const state = get()
        get().updateModelEntry(id, { enabled })
        if (!enabled && state.activeEntryId === id) {
          const after = get()
          const configured = getConfiguredModels(buildSnapshot(after))
          const nextId = configured[0]?.id ?? null
          if (nextId) {
            get().setActiveEntry(nextId)
          } else {
            set({
              activeEntryId: null,
              ...syncActiveFields({ modelEntries: after.modelEntries, activeEntryId: null })
            })
          }
        }
      },

      getEntryById: (id) => get().modelEntries.find((item) => item.id === id),

      setOllamaModels: (models) => set({ ollamaModels: models }),

      getApiKey: (provider) => {
        const state = get()
        const entry = state.modelEntries.find((item) => item.id === state.activeEntryId)
        if (entry) return entry.apiKey
        if (provider) return ''
        return ''
      },

      getBaseURL: (provider) => {
        const state = get()
        const entry = state.modelEntries.find((item) => item.id === state.activeEntryId)
        if (entry) {
          return entryToRequestFields(entry).baseURL
        }
        const activeProvider = provider ?? state.provider
        return getProviderConfig(activeProvider).baseURL
      },

      requiresApiKey: (provider) => providerRequiresApiKey(provider ?? get().provider),

      getConfiguredModels: () => getConfiguredModels(buildSnapshot(get())),

      resolveModelSelection: (selection) =>
        resolveConfiguredModelSelection(buildSnapshot(get()), selection),

      persistNow: async () => {
        const response = await getIPC().setUserPreference(AI_CONFIG_STORAGE_KEY, serializePersistedState(get()))
        return response.success
      }
    }),
    {
      name: AI_CONFIG_STORAGE_KEY,
      storage: createJSONStorage(createMainBackedStorage),
      version: 4,
      migrate: (persisted: unknown, version: number) => {
        if (version < 3) {
          return migrateLegacyConfig(persisted as Parameters<typeof migrateLegacyConfig>[0])
        }
        const state = persisted as Partial<AIConfigState>
        const rawSnapshot: AIConfigSnapshot = {
          modelEntries: state.modelEntries ?? [],
          activeEntryId: state.activeEntryId ?? null
        }
        const snapshot = normalizeAIConfigSnapshot(rawSnapshot)
        return {
          ...state,
          ...snapshot,
          ...syncActiveFields(snapshot),
          ollamaModels: state.ollamaModels ?? []
        }
      },
      partialize: (state) => ({
        modelEntries: state.modelEntries,
        activeEntryId: state.activeEntryId,
        provider: state.provider,
        model: state.model
      })
    }
  )
)

if (typeof window !== 'undefined' && window.protope?.onUserPreferenceChanged) {
  window.protope.onUserPreferenceChanged(({ key, value }) => {
    if (key !== AI_CONFIG_STORAGE_KEY || !value) return
    try {
      const parsed = JSON.parse(value) as { state?: PersistedAIConfigState['state'] }
      const next = parsed?.state
      if (!next || !Array.isArray(next.modelEntries)) return

      const snapshot = normalizeAIConfigSnapshot({
        modelEntries: next.modelEntries,
        activeEntryId: next.activeEntryId ?? null
      })
      const sync = syncActiveFields(snapshot)
      useAIConfigStore.setState({
        modelEntries: snapshot.modelEntries,
        activeEntryId: snapshot.activeEntryId,
        provider: sync.provider,
        model: sync.model
      })
    } catch {
      // ignore malformed payloads
    }
  })
}

export { createDefaultEntry }
