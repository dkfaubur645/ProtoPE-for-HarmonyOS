const PROTOPE_FILE_DRAG_TYPE = 'application/x-protope-file-path'

export function setProtopeFileDragData(event: React.DragEvent, filePath: string): void {
  event.dataTransfer.setData(PROTOPE_FILE_DRAG_TYPE, filePath)
  event.dataTransfer.effectAllowed = 'copy'
}

export function hasProtopeFileDrag(event: React.DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes(PROTOPE_FILE_DRAG_TYPE)
}

export function getProtopeFileDragPath(event: React.DragEvent): string | null {
  const path = event.dataTransfer.getData(PROTOPE_FILE_DRAG_TYPE)
  return path || null
}

export function isAttachableProjectFile(filePath: string): boolean {
  return /\.(html|css|js)$/i.test(filePath)
}
