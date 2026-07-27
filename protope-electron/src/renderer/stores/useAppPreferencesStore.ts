import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { createMainBackedStorage } from '@renderer/stores/createMainBackedStorage'

export const APP_PREFERENCES_STORAGE_KEY = 'protope-app-preferences'

/**
 * 资源管理器显示模式：
 * - `html-only`：仅显示 HTML 文件（默认）
 * - `all`：显示项目内全部文件
 */
export type FileExplorerDisplayMode = 'html-only' | 'all'

interface AppPreferencesState {
  fileExplorerDisplayMode: FileExplorerDisplayMode
  setFileExplorerDisplayMode: (mode: FileExplorerDisplayMode) => void
}

export const useAppPreferencesStore = create<AppPreferencesState>()(
  persist(
    (set) => ({
      fileExplorerDisplayMode: 'html-only',
      setFileExplorerDisplayMode: (mode) => set({ fileExplorerDisplayMode: mode })
    }),
    {
      name: APP_PREFERENCES_STORAGE_KEY,
      storage: createJSONStorage(createMainBackedStorage),
      version: 1
    }
  )
)
