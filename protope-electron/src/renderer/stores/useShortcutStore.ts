import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_IDS,
  type ShortcutId,
  type ShortcutMap
} from '@shared/shortcuts/defaults'
import { createMainBackedStorage } from '@renderer/stores/createMainBackedStorage'

interface ShortcutState {
  shortcuts: ShortcutMap
  recordingId: ShortcutId | null
  setShortcut: (id: ShortcutId, accelerator: string) => void
  resetShortcut: (id: ShortcutId) => void
  resetAllShortcuts: () => void
  startRecording: (id: ShortcutId) => void
  stopRecording: () => void
  findConflict: (accelerator: string, excludeId?: ShortcutId) => ShortcutId | null
}

function cloneDefaults(): ShortcutMap {
  return { ...DEFAULT_SHORTCUTS }
}

export const useShortcutStore = create<ShortcutState>()(
  persist(
    (set, get) => ({
      shortcuts: cloneDefaults(),
      recordingId: null,

      setShortcut: (id, accelerator) =>
        set((state) => ({
          shortcuts: { ...state.shortcuts, [id]: accelerator }
        })),

      resetShortcut: (id) =>
        set((state) => ({
          shortcuts: { ...state.shortcuts, [id]: DEFAULT_SHORTCUTS[id] }
        })),

      resetAllShortcuts: () => set({ shortcuts: cloneDefaults() }),

      startRecording: (id) => set({ recordingId: id }),
      stopRecording: () => set({ recordingId: null }),

      findConflict: (accelerator, excludeId) => {
        const normalized = accelerator.trim()
        if (!normalized) return null

        for (const id of SHORTCUT_IDS) {
          if (id === excludeId) continue
          if (get().shortcuts[id] === normalized) return id
        }
        return null
      }
    }),
    {
      name: 'protope-shortcuts',
      storage: createJSONStorage(createMainBackedStorage),
      partialize: (state) => ({ shortcuts: state.shortcuts })
    }
  )
)
