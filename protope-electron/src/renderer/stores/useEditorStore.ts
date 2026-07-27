import { create } from 'zustand'
import { useAppStore } from '@renderer/stores/useAppStore'

export interface EditorTab {
  id: string
  path: string
  name: string
  content: string
  isDirty: boolean
  language: 'html' | 'css' | 'javascript'
  /** AI is actively streaming content into this tab */
  isStreamingFromAI?: boolean
}

interface EditorState {
  tabs: EditorTab[]
  activeTabId: string | null

  openTab: (tab: EditorTab) => void
  openOrSyncTab: (
    path: string,
    content: string,
    options?: { activate?: boolean; fromGeneration?: boolean }
  ) => void
  closeTab: (id: string) => void
  setActiveTab: (id: string) => void
  updateTabContent: (id: string, content: string) => void
  markTabClean: (id: string) => void
  reloadTabContent: (id: string, content: string) => void
  clearStreamingFlags: () => void
  resetAllTabs: () => void
  getActiveTab: () => EditorTab | undefined
}

function detectLanguage(filename: string): EditorTab['language'] {
  if (filename.endsWith('.css')) return 'css'
  if (filename.endsWith('.js')) return 'javascript'
  return 'html'
}

export function createTabFromFile(path: string, content: string): EditorTab {
  const name = path.split(/[/\\]/).pop() ?? path
  return {
    id: path,
    path,
    name,
    content,
    isDirty: false,
    language: detectLanguage(name)
  }
}

export const useEditorStore = create<EditorState>((set, get) => ({
  tabs: [],
  activeTabId: null,

  openTab: (tab) => {
    const existing = get().tabs.find((t) => t.id === tab.id)
    if (existing) {
      set({ activeTabId: tab.id })
      return
    }
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id
    }))
  },

  openOrSyncTab: (path, content, options = {}) => {
    const { activate = true, fromGeneration = false } = options
    const existing = get().tabs.find((t) => t.path === path)

    if (existing) {
      if (existing.isDirty && !fromGeneration) {
        if (activate) set({ activeTabId: existing.id })
        return
      }
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.path === path
            ? {
                ...t,
                content,
                isDirty: false,
                isStreamingFromAI: fromGeneration ? true : false
              }
            : t
        ),
        activeTabId: activate ? existing.id : state.activeTabId
      }))
      return
    }

    const tab = createTabFromFile(path, content)
    tab.isStreamingFromAI = fromGeneration
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: activate ? tab.id : state.activeTabId
    }))
  },

  closeTab: (id) => {
    set((state) => {
      const tabs = state.tabs.filter((t) => t.id !== id)
      let activeTabId = state.activeTabId
      if (activeTabId === id) {
        activeTabId = tabs.length > 0 ? tabs[tabs.length - 1].id : null
      }
      return { tabs, activeTabId }
    })

    if (get().tabs.length === 0) {
      useAppStore.getState().setEditorPanelVisible(false)
    }
  },

  setActiveTab: (id) => set({ activeTabId: id }),

  updateTabContent: (id, content) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, content, isDirty: true, isStreamingFromAI: false } : t
      )
    }))
  },

  markTabClean: (id) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, isDirty: false, isStreamingFromAI: false } : t
      )
    }))
  },

  reloadTabContent: (id, content) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, content, isDirty: false, isStreamingFromAI: false } : t
      )
    }))
  },

  clearStreamingFlags: () => {
    set((state) => ({
      tabs: state.tabs.map((t) => ({ ...t, isStreamingFromAI: false }))
    }))
  },

  resetAllTabs: () => {
    set({ tabs: [], activeTabId: null })
    useAppStore.getState().setEditorPanelVisible(false)
  },

  getActiveTab: () => {
    const { tabs, activeTabId } = get()
    return tabs.find((t) => t.id === activeTabId)
  }
}))
