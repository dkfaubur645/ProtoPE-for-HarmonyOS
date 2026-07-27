import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { ResolvedTheme, ThemePreference } from '@shared/types/settings'
import { createMainBackedStorage } from '@renderer/stores/createMainBackedStorage'

export const THEME_STORAGE_KEY = 'protope-theme'

interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
  setPreference: (preference: ThemePreference) => void
  toggleTheme: () => void
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? getSystemTheme() : preference
}

function applyTheme(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference)
  document.documentElement.setAttribute('data-theme', resolved)
  return resolved
}

let mediaListener: ((e: MediaQueryListEvent) => void) | null = null

function bindSystemThemeListener(preference: ThemePreference): void {
  if (mediaListener) {
    window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', mediaListener)
    mediaListener = null
  }

  if (preference !== 'system') return

  mediaListener = () => {
    const state = useThemeStore.getState()
    if (state.preference !== 'system') return
    const resolved = applyTheme('system')
    useThemeStore.setState({ resolved })
  }

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', mediaListener)
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      preference: 'light',
      resolved: 'light',

      setPreference: (preference) => {
        const resolved = applyTheme(preference)
        bindSystemThemeListener(preference)
        set({ preference, resolved })
      },

      toggleTheme: () => {
        const current = get().resolved
        const next: ThemePreference = current === 'dark' ? 'light' : 'dark'
        get().setPreference(next)
      }
    }),
    {
      name: THEME_STORAGE_KEY,
      storage: createJSONStorage(createMainBackedStorage),
      version: 1,
      migrate: (persisted) => {
        const state = persisted as { mode?: 'light' | 'dark'; preference?: ThemePreference }
        if (state?.mode && !state.preference) {
          return { preference: state.mode, resolved: state.mode }
        }
        return persisted as { preference: ThemePreference; resolved: ResolvedTheme }
      },
      onRehydrateStorage: () => (state) => {
        if (!state) return
        const resolved = applyTheme(state.preference)
        bindSystemThemeListener(state.preference)
        useThemeStore.setState({ resolved })
      }
    }
  )
)
