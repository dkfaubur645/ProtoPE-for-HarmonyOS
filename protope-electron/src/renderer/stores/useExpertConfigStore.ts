import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { ExpertProfile } from '@shared/types/expert'
import { randomUUID } from '@renderer/utils/id'
import { createMainBackedStorage } from '@renderer/stores/createMainBackedStorage'

const DEFAULT_EXPERTS: ExpertProfile[] = []
const LEGACY_PRESET_EXPERT_IDS = new Set(['default-product', 'default-design'])

interface ExpertConfigState {
  experts: ExpertProfile[]
  addExpert: (name: string, prompt: string) => ExpertProfile | null
  updateExpert: (id: string, patch: Partial<Pick<ExpertProfile, 'name' | 'prompt'>>) => boolean
  removeExpert: (id: string) => void
  getExpertById: (id: string | null | undefined) => ExpertProfile | undefined
  getExpertByName: (name: string) => ExpertProfile | undefined
  isNameTaken: (name: string, excludeId?: string) => boolean
}

export const useExpertConfigStore = create<ExpertConfigState>()(
  persist(
    (set, get) => ({
      experts: DEFAULT_EXPERTS,

      addExpert: (name, prompt) => {
        const trimmedName = name.trim()
        if (!trimmedName || !prompt.trim()) return null
        if (get().isNameTaken(trimmedName)) return null

        const expert: ExpertProfile = {
          id: randomUUID(),
          name: trimmedName,
          prompt: prompt.trim(),
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
        set((s) => ({ experts: [...s.experts, expert] }))
        return expert
      },

      updateExpert: (id, patch) => {
        const nextName = patch.name?.trim()
        if (nextName && get().isNameTaken(nextName, id)) return false

        set((s) => ({
          experts: s.experts.map((expert) => {
            if (expert.id !== id) return expert
            return {
              ...expert,
              ...(nextName ? { name: nextName } : {}),
              ...(patch.prompt !== undefined ? { prompt: patch.prompt.trim() } : {}),
              updatedAt: Date.now()
            }
          })
        }))
        return true
      },

      removeExpert: (id) =>
        set((s) => ({ experts: s.experts.filter((expert) => expert.id !== id) })),

      getExpertById: (id) => {
        if (!id) return undefined
        return get().experts.find((expert) => expert.id === id)
      },

      getExpertByName: (name) => {
        const trimmed = name.trim()
        return get().experts.find((expert) => expert.name === trimmed)
      },

      isNameTaken: (name, excludeId) =>
        get().experts.some(
          (expert) => expert.name === name.trim() && expert.id !== excludeId
        )
    }),
    {
      name: 'protope-experts',
      storage: createJSONStorage(createMainBackedStorage),
      version: 1,
      migrate: (persisted) => {
        if (!persisted || typeof persisted !== 'object') return persisted
        const state = persisted as Partial<ExpertConfigState>
        if (!Array.isArray(state.experts)) return persisted
        return {
          ...state,
          experts: state.experts.filter((expert) => !LEGACY_PRESET_EXPERT_IDS.has(expert.id))
        }
      }
    }
  )
)
