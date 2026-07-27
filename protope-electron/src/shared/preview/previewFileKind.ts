export type PreviewFileKind = 'html' | 'image' | 'video' | 'pdf' | 'docx' | 'xlsx' | 'office' | 'markdown' | 'diagram'

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])

export function getFileExtension(path: string): string {
  const dot = path.lastIndexOf('.')
  if (dot <= 0) return ''
  return path.slice(dot).toLowerCase()
}

export function getPreviewFileKind(path: string): PreviewFileKind | null {
  const ext = getFileExtension(path)
  if (ext === '.html') return 'html'
  if (ext === '.pdf') return 'pdf'
  if (ext === '.mp4') return 'video'
  if (IMAGE_EXTENSIONS.has(ext)) return 'image'
  if (ext === '.docx') return 'docx'
  if (ext === '.xlsx') return 'xlsx'
  if (ext === '.doc' || ext === '.xls') return 'office'
  if (ext === '.md') return 'markdown'
  if (ext === '.excalidraw') return 'diagram'
  return null
}

export function isPreviewableFile(path: string): boolean {
  return getPreviewFileKind(path) !== null
}
