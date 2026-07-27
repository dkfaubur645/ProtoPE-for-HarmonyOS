import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'

let lastRefreshAt = 0

/** Refresh preview iframe only — preserves module/modal context when possible. */
export function refreshPreviewArea(): boolean {
  if (!useFileTreeStore.getState().rootPath) return false

  const now = Date.now()
  if (now - lastRefreshAt < 350) return true
  lastRefreshAt = now

  const store = useAppStore.getState()
  store.capturePreviewContext?.()
  window.setTimeout(() => {
    store.refreshPreview()
  }, 120)

  return true
}
