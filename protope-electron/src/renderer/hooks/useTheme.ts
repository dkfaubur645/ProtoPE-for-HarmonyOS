import { useEffect } from 'react'
import type { ThemePreference } from '@shared/types/settings'
import { THEME_STORAGE_KEY, useThemeStore } from '@renderer/stores/useThemeStore'

function readThemePreference(raw: string | null): ThemePreference | null {
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as {
      state?: { preference?: ThemePreference; mode?: ThemePreference }
      preference?: ThemePreference
      mode?: ThemePreference
    }

    return (
      parsed.state?.preference ??
      parsed.preference ??
      parsed.state?.mode ??
      parsed.mode ??
      null
    )
  } catch {
    return null
  }
}

export function useThemeInit(): void {
  const preference = useThemeStore((s) => s.preference)
  const setPreference = useThemeStore((s) => s.setPreference)

  useEffect(() => {
    setPreference(preference)
  }, [preference, setPreference])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY || event.newValue == null) return

      const nextPreference = readThemePreference(event.newValue)
      if (!nextPreference || nextPreference === useThemeStore.getState().preference) return

      useThemeStore.getState().setPreference(nextPreference)
    }

    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
}
