import type { BinaryFiles } from '@excalidraw/excalidraw/types'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { ProtoPEDiagramDocument } from '@shared/types/diagram'

export function basename(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  return normalized.split('/').pop() ?? filePath
}

export function dirname(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  const index = normalized.lastIndexOf('/')
  if (index <= 0) return ''
  return filePath.slice(0, index)
}

export function joinPath(...parts: string[]): string {
  return parts
    .map((part, index) => {
      if (index === 0) return part.replace(/[\\/]+$/g, '')
      return part.replace(/^[\\/]+|[\\/]+$/g, '')
    })
    .filter(Boolean)
    .join('/')
}

export function withoutExtension(fileName: string): string {
  return fileName.replace(/\.excalidraw$/i, '')
}

export function isInsideRoot(rootPath: string, filePath: string): boolean {
  const normalizedRoot = rootPath.replace(/\\/g, '/').replace(/\/+$/g, '')
  const normalizedPath = filePath.replace(/\\/g, '/')
  return normalizedPath === normalizedRoot || normalizedPath.startsWith(`${normalizedRoot}/`)
}

export function buildDiagramDocument(
  elements: readonly ExcalidrawElement[],
  appState: Record<string, unknown>,
  files: BinaryFiles
): ProtoPEDiagramDocument {
  return {
    type: 'protope-excalidraw',
    version: 1,
    source: 'ProtoPE',
    elements,
    appState,
    files,
    updatedAt: new Date().toISOString()
  }
}

export function parseDiagramDocument(content: string): ProtoPEDiagramDocument | null {
  try {
    const parsed = JSON.parse(content) as unknown
    if (!parsed || typeof parsed !== 'object') return null
    const candidate = parsed as Partial<ProtoPEDiagramDocument>
    if (!Array.isArray(candidate.elements)) return null
    return {
      type: 'protope-excalidraw',
      version: 1,
      source: 'ProtoPE',
      elements: candidate.elements,
      appState: isRecord(candidate.appState) ? candidate.appState : {},
      files: isRecord(candidate.files) ? candidate.files as BinaryFiles : {},
      updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : new Date().toISOString()
    }
  } catch {
    return null
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('读取导出内容失败'))
    reader.readAsDataURL(blob)
  })
  return dataUrl.split(',')[1] ?? ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
