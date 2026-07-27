import type { StateStorage } from 'zustand/middleware'
import { getIPC } from '@renderer/ipc'

/**
 * Zustand persist storage backed by main-process userData files.
 * Falls back to localStorage once, then syncs to disk for upgrade safety.
 */
export function createMainBackedStorage(): StateStorage {
  return {
    getItem: async (name) => {
      const api = getIPC()
      const response = await api.getUserPreference(name)
      if (response.success && response.data?.value != null) {
        try {
          localStorage.setItem(name, response.data.value)
        } catch {
          // ignore quota errors
        }
        return response.data.value
      }

      const localValue = localStorage.getItem(name)
      if (localValue != null) {
        void api.setUserPreference(name, localValue)
      }
      return localValue
    },

    setItem: async (name, value) => {
      try {
        localStorage.setItem(name, value)
      } catch {
        // ignore quota errors
      }
      await getIPC().setUserPreference(name, value)
    },

    removeItem: async (name) => {
      localStorage.removeItem(name)
      await getIPC().removeUserPreference(name)
    }
  }
}
