import type { ProtopeExportMode } from './protopePackage'
import type { ProtopeTemplateMetadata } from './template'

export interface ProjectMeta {
  id: string
  name: string
  /** Workspace directory (extracted or untitled project files) */
  path: string
  /** .protope document path on disk; null until first save */
  documentPath: string | null
  exportMode: ProtopeExportMode
  createdAt: string
  updatedAt: string
}

export interface FileNode {
  name: string
  path: string
  type: 'file' | 'directory'
  children?: FileNode[]
  extension?: string
}

export interface ProjectTree {
  root: string
  nodes: FileNode[]
}

export interface FileContent {
  path: string
  content: string
}

export interface CreateProjectPayload {
  name?: string
}

export interface SaveProjectResult {
  documentPath: string
}

export interface ExportHtmlProjectResult {
  exportPath: string
}

export interface SaveDocumentOptions {
  packageMode?: ProtopeExportMode
  template?: ProtopeTemplateMetadata
}

export interface OpenProjectPayload {
  path: string
}

export interface WriteFilePayload {
  path: string
  content: string
}

export interface RenameFilePayload {
  oldPath: string
  newPath: string
}

export interface CreateFilePayload {
  path: string
  content?: string
}

export interface IPCResponse<T = void> {
  success: boolean
  data?: T
  error?: string
}

export interface ProjectPrepareSwitchResult {
  hasProject: boolean
  hasUnsaved: boolean
  isStreaming: boolean
}

export interface ProjectSaveAllResult {
  success: boolean
  error?: string
}
