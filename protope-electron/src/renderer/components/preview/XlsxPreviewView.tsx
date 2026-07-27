import { useEffect, useState } from 'react'
import * as XLSX from 'xlsx'
import { useIPC } from '@renderer/hooks/useIPC'

interface XlsxPreviewViewProps {
  filePath: string
}

export function XlsxPreviewView({ filePath }: XlsxPreviewViewProps) {
  const ipc = useIPC()
  const [sheetHtml, setSheetHtml] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    void (async () => {
      setError(null)
      setSheetHtml(null)
      const result = await ipc.readBinaryFile(filePath)
      if (cancelled) return
      if (!result.success || !result.data) {
        setError(result.error ?? '无法读取表格')
        return
      }

      try {
        const binary = Uint8Array.from(atob(result.data.base64), (c) => c.charCodeAt(0))
        const arrayBuffer = binary.buffer.slice(
          binary.byteOffset,
          binary.byteOffset + binary.byteLength
        )
        const workbook = XLSX.read(arrayBuffer, { type: 'array' })
        const firstSheet = workbook.SheetNames[0]
        if (!firstSheet) {
          setError('表格为空')
          return
        }
        const sheet = workbook.Sheets[firstSheet]
        const html = XLSX.utils.sheet_to_html(sheet)
        if (!cancelled) setSheetHtml(html)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '表格转换失败')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [filePath, ipc])

  if (error) {
    return (
      <div className="flex items-center justify-center h-full p-8 text-center">
        <p className="text-xs text-foreground-subtle">{error}</p>
      </div>
    )
  }

  if (!sheetHtml) {
    return (
      <div className="flex items-center justify-center h-full">
        <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="h-full overflow-auto p-4 bg-surface">
      <p className="text-[10px] text-foreground-subtle mb-3">
        Excel 预览仅供参考，仅展示第一个工作表
      </p>
      <div
        className="requirement-xlsx-preview overflow-x-auto text-xs [&_table]:w-full [&_table]:border-collapse
                   [&_td]:border [&_td]:border-border-subtle [&_td]:px-2 [&_td]:py-1
                   [&_th]:border [&_th]:border-border-subtle [&_th]:px-2 [&_th]:py-1 [&_th]:bg-surface-elevated"
        dangerouslySetInnerHTML={{ __html: sheetHtml }}
      />
    </div>
  )
}
