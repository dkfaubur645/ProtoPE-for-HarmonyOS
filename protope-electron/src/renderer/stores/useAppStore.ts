import { create } from 'zustand'
import type { SettingsSection } from '@shared/types/settings'
import type { ProtopeExportMode } from '@shared/types/protopePackage'
import { isPreviewLocked } from '@shared/project/permissions'

export type ViewTab = 'create' | 'requirements' | 'preview'

export type PreviewViewMode = 'page' | 'canvas'

export interface DemoToast {
  id: string
  title: string
  message: string
}

interface WorkspaceLayoutSnapshot {
  sidebarVisible: boolean
  chatPanelVisible: boolean
  editorPanelVisible: boolean
}

interface AppState {
  sidebarVisible: boolean
  sidebarWidth: number
  rightPanelWidth: number
  editorPanelVisible: boolean
  chatPanelVisible: boolean
  requirementsPanelVisible: boolean

  activeViewTab: ViewTab
  layoutBeforePreview: WorkspaceLayoutSnapshot | null
  projectName: string
  documentPath: string | null
  exportMode: ProtopeExportMode | null
  settingsOpen: boolean
  settingsSection: SettingsSection

  demoToast: DemoToast | null
  isLoading: boolean
  exportDialogOpen: boolean

  toggleSidebar: () => void
  setSidebarWidth: (width: number) => void
  setRightPanelWidth: (width: number) => void
  toggleEditorPanel: () => void
  toggleChatPanel: () => void
  toggleRequirementsPanel: () => void
  setEditorPanelVisible: (visible: boolean) => void
  setChatPanelVisible: (visible: boolean) => void
  enterWorkspace: () => void
  setActiveViewTab: (tab: ViewTab) => void
  setProjectName: (name: string) => void
  setProjectDocument: (documentPath: string | null, exportMode?: ProtopeExportMode | null) => void
  resetProjectSession: () => void
  setSettingsOpen: (open: boolean, section?: SettingsSection) => void
  setSettingsSection: (section: SettingsSection) => void
  setDemoToast: (toast: DemoToast | null) => void
  setLoading: (loading: boolean) => void
  setExportDialogOpen: (open: boolean) => void

  previewKey: number
  previewContentVersion: number
  previewHtmlPath: string | null
  previewRouteSuffix: string
  /** CSS selector of the topmost visible modal in preview, if any */
  previewModalSelector: string | null
  /** Active in-page module/view within the current HTML file */
  previewViewContextKey: string | null
  requirementMarkersVisible: boolean
  /** Cursor-style "Select element" mode in create preview. When on, hovering shows outline and left-click adds the element to chat. */
  selectElementMode: boolean
  /** Preview area view mode: single page iframe or multi-page canvas overview. */
  previewViewMode: PreviewViewMode
  refreshPreview: () => void
  bumpPreviewContent: () => void
  setPreviewHtmlPath: (path: string | null) => void
  setPreviewRouteSuffix: (suffix: string) => void
  setPreviewTarget: (path: string | null, suffix?: string) => void
  setPreviewModalSelector: (selector: string | null) => void
  setPreviewViewContextKey: (key: string | null) => void
  /** Registered by PreviewFrame — sync iframe module/modal context before refresh */
  capturePreviewContext: (() => void) | null
  toggleRequirementMarkers: () => void
  setRequirementMarkersVisible: (visible: boolean) => void
  toggleSelectElementMode: () => void
  setSelectElementMode: (enabled: boolean) => void
  setPreviewViewMode: (mode: PreviewViewMode) => void
  togglePreviewViewMode: () => void
}

function openSettingsWindow(section: SettingsSection): void {
  void window.protope.createSettingsWindow(section)
}

function createPreviewTargetState(
  currentPath: string | null,
  nextPath: string | null,
  nextSuffix?: string
): Pick<AppState, 'previewHtmlPath'> & Partial<Pick<AppState, 'previewRouteSuffix' | 'previewModalSelector' | 'previewViewContextKey'>> {
  const normalize = (value: string | null) =>
    value?.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase() ?? ''
  const sameFile = Boolean(nextPath && currentPath && normalize(nextPath) === normalize(currentPath))
  return {
    previewHtmlPath: nextPath,
    ...(nextSuffix === undefined ? {} : { previewRouteSuffix: nextSuffix }),
    ...(sameFile ? {} : { previewModalSelector: null, previewViewContextKey: null })
  }
}

export const useAppStore = create<AppState>((set) => ({
  sidebarVisible: false,
  sidebarWidth: 260,
  rightPanelWidth: 380,
  editorPanelVisible: false,
  chatPanelVisible: true,
  requirementsPanelVisible: true,
  activeViewTab: 'create',
  layoutBeforePreview: null,
  projectName: '未命名项目',
  documentPath: null,
  exportMode: null,
  settingsOpen: false,
  settingsSection: 'general',
  demoToast: null,
  isLoading: false,
  exportDialogOpen: false,

  toggleSidebar: () => set((s) => ({ sidebarVisible: !s.sidebarVisible })),
  setSidebarWidth: (width) => set({ sidebarWidth: width }),
  setRightPanelWidth: (width) => set({ rightPanelWidth: width }),
  toggleEditorPanel: () =>
    set((s) =>
      isPreviewLocked(s.exportMode) ? s : { editorPanelVisible: !s.editorPanelVisible }
    ),
  toggleChatPanel: () =>
    set((s) =>
      isPreviewLocked(s.exportMode) ? s : { chatPanelVisible: !s.chatPanelVisible }
    ),
  toggleRequirementsPanel: () =>
    set((s) => ({ requirementsPanelVisible: !s.requirementsPanelVisible })),
  setEditorPanelVisible: (visible) =>
    set((s) => (isPreviewLocked(s.exportMode) ? s : { editorPanelVisible: visible })),
  setChatPanelVisible: (visible) =>
    set((s) => (isPreviewLocked(s.exportMode) ? s : { chatPanelVisible: visible })),
  enterWorkspace: () =>
    set((s) => {
      if (isPreviewLocked(s.exportMode)) {
        return {
          sidebarVisible: true,
          requirementsPanelVisible: true,
          editorPanelVisible: false,
          chatPanelVisible: false,
          activeViewTab: 'preview' as ViewTab
        }
      }
      return { sidebarVisible: true, editorPanelVisible: false, chatPanelVisible: true }
    }),
  setActiveViewTab: (tab) =>
    set((s) => {
      if (isPreviewLocked(s.exportMode) && tab !== 'preview') {
        return s
      }

      if (tab === 'preview') {
        return {
          activeViewTab: tab,
          layoutBeforePreview: {
            sidebarVisible: s.sidebarVisible,
            chatPanelVisible: s.chatPanelVisible,
            editorPanelVisible: s.editorPanelVisible
          },
          sidebarVisible: false,
          chatPanelVisible: false,
          editorPanelVisible: false
        }
      }

      if (s.activeViewTab === 'preview' && s.layoutBeforePreview) {
        const restored = s.layoutBeforePreview
        return {
          activeViewTab: tab,
          layoutBeforePreview: null,
          sidebarVisible: restored.sidebarVisible,
          editorPanelVisible: false,
          chatPanelVisible: tab === 'requirements' || tab === 'create' ? true : restored.chatPanelVisible
        }
      }

      return {
        activeViewTab: tab,
        chatPanelVisible: tab === 'requirements' ? true : s.chatPanelVisible
      }
    }),
  setProjectName: (name) => set({ projectName: name }),
  setProjectDocument: (documentPath, exportMode) =>
    set((s) => ({
      documentPath,
      exportMode: exportMode === undefined ? s.exportMode : exportMode
    })),
  resetProjectSession: () =>
    set({
      documentPath: null,
      exportMode: null,
      activeViewTab: 'create',
      layoutBeforePreview: null,
      sidebarVisible: false,
      editorPanelVisible: false,
      chatPanelVisible: true,
      requirementsPanelVisible: true,
      requirementMarkersVisible: false,
      previewHtmlPath: null,
      previewRouteSuffix: '',
      previewModalSelector: null,
      previewViewContextKey: null
    }),
  setSettingsOpen: (open, section) =>
    set((s) => {
      const nextSection = section ?? s.settingsSection
      if (open) {
        openSettingsWindow(nextSection)
      }
      return {
        settingsOpen: false,
        settingsSection: nextSection
      }
    }),
  setSettingsSection: (section) => set({ settingsSection: section }),
  setDemoToast: (toast) => set({ demoToast: toast }),
  setLoading: (loading) => set({ isLoading: loading }),
  setExportDialogOpen: (open) => set({ exportDialogOpen: open }),

  previewKey: 0,
  previewContentVersion: 0,
  previewHtmlPath: null,
  previewRouteSuffix: '',
  previewModalSelector: null,
  previewViewContextKey: null,
  requirementMarkersVisible: false,
  /** Hard reload — rebuild preview document and reload iframe (save, manual refresh, page switch). */
  refreshPreview: () => set((s) => ({ previewKey: s.previewKey + 1 })),
  /** @deprecated Use refreshPreview(). Kept for compatibility; no longer triggers iframe reload alone. */
  bumpPreviewContent: () => set((s) => ({ previewKey: s.previewKey + 1 })),
  setPreviewHtmlPath: (path) =>
    set((s) => createPreviewTargetState(s.previewHtmlPath, path)),
  setPreviewRouteSuffix: (suffix) =>
    set((s) =>
      s.previewRouteSuffix === suffix
        ? s
        : {
            previewRouteSuffix: suffix,
            previewModalSelector: null,
            previewViewContextKey: null
          }
    ),
  setPreviewTarget: (path, suffix = '') =>
    set((s) => createPreviewTargetState(s.previewHtmlPath, path, suffix)),
  setPreviewModalSelector: (selector) => set({ previewModalSelector: selector }),
  setPreviewViewContextKey: (key) => set({ previewViewContextKey: key }),
  capturePreviewContext: null,
  toggleRequirementMarkers: () =>
    set((s) => ({ requirementMarkersVisible: !s.requirementMarkersVisible })),
  setRequirementMarkersVisible: (visible) => set({ requirementMarkersVisible: visible }),
  selectElementMode: false,
  toggleSelectElementMode: () => set((s) => ({ selectElementMode: !s.selectElementMode })),
  setSelectElementMode: (enabled) => set({ selectElementMode: enabled }),
  previewViewMode: 'page',
  setPreviewViewMode: (mode) => set({ previewViewMode: mode }),
  togglePreviewViewMode: () =>
    set((s) => ({ previewViewMode: s.previewViewMode === 'page' ? 'canvas' : 'page' }))
}))
