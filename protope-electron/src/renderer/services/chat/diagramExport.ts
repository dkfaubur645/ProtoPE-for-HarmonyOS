import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import { sanitizeDiagramFilename } from '@renderer/utils/svgToPng'

export type DiagramExportFormat = 'png' | 'pdf'

const FORMAT_LABELS: Record<DiagramExportFormat, string> = {
  png: 'PNG 图片',
  pdf: 'PDF 文档'
}

function buildDefaultName(label: string, format: DiagramExportFormat): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  return `${sanitizeDiagramFilename(label)}-${timestamp}`
}

export async function saveDiagramBase64(
  ipc: IPCClient,
  dataBase64: string,
  label: string,
  format: DiagramExportFormat
): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
  const result = await ipc.saveBinary({
    dataBase64,
    defaultName: buildDefaultName(label, format),
    extension: format
  })

  if (!result.success) {
    if (result.error === 'Cancelled') return { success: false, cancelled: true }
    return { success: false, error: result.error ?? '保存失败' }
  }

  return { success: true }
}

export function getDiagramFormatLabel(format: DiagramExportFormat): string {
  return FORMAT_LABELS[format]
}

/** @deprecated Use saveDiagramBase64 */
export async function savePngBase64(
  ipc: IPCClient,
  dataBase64: string,
  label: string
): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
  return saveDiagramBase64(ipc, dataBase64, label, 'png')
}
