/** File tree node — mirrors local filesystem */
export interface FileTreeNode {
  id: string
  name: string
  path: string
  type: 'file' | 'directory'
  extension?: string
  children?: FileTreeNode[]
}

/** Flattened visible row for virtual list rendering */
export interface FlatTreeItem {
  id: string
  name: string
  path: string
  type: 'file' | 'directory'
  extension?: string
  depth: number
  hasChildren: boolean
  isExpanded: boolean
  /** Phantom row for dropping into empty expanded folders */
  isEmptyFolderDropZone?: boolean
}

export type DropPosition = 'before' | 'inside' | 'after'

export interface FileTreeDragState {
  activeId: string
  overId: string | null
  position: DropPosition
}

export interface ContextMenuState {
  x: number
  y: number
  targetPath: string
  targetType: 'file' | 'directory' | 'root'
}

export interface MoveFilePayload {
  sourcePath: string
  destinationPath: string
}

export interface CopyFilePayload {
  sourcePath: string
  destinationPath: string
}

export interface CreateFilePayload {
  path: string
  content?: string
}

export interface RenameFilePayload {
  oldPath: string
  newPath: string
}

export interface FileContent {
  path: string
  content: string
}

export interface BinaryFileContent {
  path: string
  base64: string
  contentType: string
}

export interface ProjectTree {
  root: string
  nodes: FileTreeNode[]
}

export interface IPCResponse<T = void> {
  success: boolean
  data?: T
  error?: string
}
