import { create } from 'zustand'
import {
  getPreviewFileKind,
  type PreviewFileKind
} from '@shared/preview/previewFileKind'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { useAppStore } from '@renderer/stores/useAppStore'

export interface PreviewTab {
  id: string
  path: string
  name: string
  kind: PreviewFileKind
}

interface PreviewTabsState {
  tabs: PreviewTab[]
  activeTabId: string | null

  openFile: (path: string) => PreviewFileKind | null
  closeTab: (id: string) => void
  setActiveTab: (id: string) => void
  reset: () => void
}

function syncHtmlPreviewPath(tabs: PreviewTab[], activeTabId: string | null): void {
  const active = tabs.find((tab) => tab.id === activeTabId)
  if (active?.kind === 'html') {
    useAppStore.getState().setPreviewHtmlPath(active.path)
    return
  }

  const lastHtml = [...tabs].reverse().find((tab) => tab.kind === 'html')
  useAppStore.getState().setPreviewHtmlPath(lastHtml?.path ?? null)
}

export const usePreviewTabsStore = create<PreviewTabsState>((set, get) => ({
  tabs: [],
  activeTabId: null,

  openFile: (path) => {
    const kind = getPreviewFileKind(path)
    if (!kind) return null

    const name = path.split(/[/\\]/).pop() ?? path
    const existing = get().tabs.find((tab) => pathsEqual(tab.path, path))

    if (existing) {
      set({ activeTabId: existing.id })
      if (kind === 'html') {
        useAppStore.getState().setPreviewHtmlPath(path)
      }
      return kind
    }

    const tab: PreviewTab = { id: path, path, name, kind }
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id
    }))

    if (kind === 'html') {
      useAppStore.getState().setPreviewHtmlPath(path)
    }

    return kind
  },

  closeTab: (id) => {
    set((state) => {
      const tabs = state.tabs.filter((tab) => tab.id !== id)
      let activeTabId = state.activeTabId
      if (activeTabId === id) {
        activeTabId = tabs.length > 0 ? tabs[tabs.length - 1].id : null
      }
      syncHtmlPreviewPath(tabs, activeTabId)
      return { tabs, activeTabId }
    })
  },

  setActiveTab: (id) => {
    const tab = get().tabs.find((entry) => entry.id === id)
    if (!tab) return
    set({ activeTabId: id })
    if (tab.kind === 'html') {
      useAppStore.getState().setPreviewHtmlPath(tab.path)
    }
  },

  reset: () => set({ tabs: [], activeTabId: null })
}))
