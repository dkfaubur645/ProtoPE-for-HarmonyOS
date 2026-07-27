import type { BinaryFiles } from '@excalidraw/excalidraw/types'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'

export interface DiagramWindowContext {
  mode?: 'project' | 'standalone'
  projectRoot: string
  projectName: string
  documentPath: string | null
  defaultDiagramPath: string
}

export interface ProtoPEDiagramDocument {
  type: 'protope-excalidraw'
  version: 1
  source: 'ProtoPE'
  elements: readonly ExcalidrawElement[]
  appState: Record<string, unknown>
  files: BinaryFiles
  updatedAt: string
}
