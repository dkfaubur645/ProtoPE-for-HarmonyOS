import { create } from 'zustand'
import type {
  FileTreeNode,
  ContextMenuState,
  FileTreeDragState,
  DropPosition
} from '@shared/types/file-tree'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'

interface FileTreeState {
  rootPath: string | null
  tree: FileTreeNode[]
  expandedPaths: Record<string, boolean>
  selectedPath: string | null
  renamingPath: string | null
  contextMenu: ContextMenuState | null
  dragState: FileTreeDragState | null
  externalDropTarget: string | null
  isLoading: boolean
  error: string | null
  pendingTreeRefresh: boolean
  htmlDisplayNames: Record<string, string>

  // Actions
  setTree: (rootPath: string, nodes: FileTreeNode[]) => void
  setHtmlDisplayNames: (names: Record<string, string>) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  toggleExpanded: (path: string) => void
  expandPath: (path: string) => void
  setSelectedPath: (path: string | null) => void
  setRenamingPath: (path: string | null) => void
  setContextMenu: (menu: ContextMenuState | null) => void
  setDragState: (state: FileTreeDragState | null) => void
  updateDragOver: (overId: string | null, position: DropPosition) => void
  setExternalDropTarget: (path: string | null) => void
  setPendingTreeRefresh: (pending: boolean) => void
  reset: () => void
}

const initialState = {
  rootPath: null as string | null,
  tree: [] as FileTreeNode[],
  expandedPaths: {} as Record<string, boolean>,
  selectedPath: null as string | null,
  renamingPath: null as string | null,
  contextMenu: null as ContextMenuState | null,
  dragState: null as FileTreeDragState | null,
  externalDropTarget: null as string | null,
  isLoading: false,
  error: null as string | null,
  pendingTreeRefresh: false,
  htmlDisplayNames: {} as Record<string, string>
}

export const useFileTreeStore = create<FileTreeState>((set) => ({
  ...initialState,

  setTree: (rootPath, nodes) =>
    set((s) => ({
      rootPath,
      tree: nodes,
      error: null,
      expandedPaths: { ...s.expandedPaths, [rootPath]: true }
    })),

  setHtmlDisplayNames: (names) => set({ htmlDisplayNames: names }),

  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),

  toggleExpanded: (path) =>
    set((s) => {
      const existingKey =
        Object.keys(s.expandedPaths).find((key) => pathsEqual(key, path)) ?? path
      return {
        expandedPaths: {
          ...s.expandedPaths,
          [existingKey]: !s.expandedPaths[existingKey]
        }
      }
    }),

  expandPath: (path) =>
    set((s) => {
      const existingKey =
        Object.keys(s.expandedPaths).find((key) => pathsEqual(key, path)) ?? path
      return {
        expandedPaths: { ...s.expandedPaths, [existingKey]: true }
      }
    }),

  setSelectedPath: (path) => set({ selectedPath: path }),
  setRenamingPath: (path) => set({ renamingPath: path }),
  setContextMenu: (menu) => set({ contextMenu: menu }),

  setDragState: (state) => set({ dragState: state }),

  updateDragOver: (overId, position) =>
    set((s) => {
      if (!s.dragState) return s
      return {
        dragState: { ...s.dragState, overId, position }
      }
    }),

  setExternalDropTarget: (path) => set({ externalDropTarget: path }),

  setPendingTreeRefresh: (pending) => set({ pendingTreeRefresh: pending }),

  reset: () => set(initialState)
}))
