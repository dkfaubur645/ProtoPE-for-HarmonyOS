import { isProjectUploadExtension } from '@shared/constants'

/** Electron exposes absolute paths on File objects */
export function hasExternalFiles(event: React.DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes('Files')
}

export function getExternalFilePaths(event: React.DragEvent): string[] {
  const paths: string[] = []
  for (const file of event.dataTransfer.files) {
    const electronFile = file as File & { path?: string }
    if (electronFile.path) {
      paths.push(electronFile.path)
    }
  }
  return paths
}

export function isAllowedUploadFile(filePath: string): boolean {
  const ext = pathExtname(filePath)
  return isProjectUploadExtension(ext)
}

function pathExtname(filePath: string): string {
  const name = filePath.split(/[/\\]/).pop() ?? filePath
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot).toLowerCase() : ''
}

export function filterAllowedUploadPaths(paths: string[]): string[] {
  return paths.filter(isAllowedUploadFile)
}

export function getBaseName(filePath: string): string {
  return filePath.split(/[/\\]/).pop() ?? filePath
}
