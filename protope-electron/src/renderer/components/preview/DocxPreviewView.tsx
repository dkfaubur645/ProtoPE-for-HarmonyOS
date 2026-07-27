import { useEffect, useState } from 'react'
import mammoth from 'mammoth'
import { useIPC } from '@renderer/hooks/useIPC'

interface DocxPreviewViewProps {
  filePath: string
}

export function DocxPreviewView({ filePath }: DocxPreviewViewProps) {
  const ipc = useIPC()
  const [html, setHtml] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    void (async () => {
      setError(null)
      setHtml(null)
      const result = await ipc.readBinaryFile(filePath)
      if (cancelled) return
      if (!result.success || !result.data) {
        setError(result.error ?? '无法读取文档')
        return
      }

      try {
        const binary = Uint8Array.from(atob(result.data.base64), (c) => c.charCodeAt(0))
        const arrayBuffer = binary.buffer.slice(
          binary.byteOffset,
          binary.byteOffset + binary.byteLength
        )
        const converted = await mammoth.convertToHtml({ arrayBuffer })
        if (!cancelled) setHtml(converted.value)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '文档转换失败')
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

  if (!html) {
    return (
      <div className="flex items-center justify-center h-full">
        <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="h-full overflow-auto p-6 bg-surface">
      <p className="text-[10px] text-foreground-subtle mb-4">
        Word 预览仅供参考，排版可能与原文档有差异
      </p>
      <div
        className="prose prose-sm max-w-none text-foreground requirement-docx-preview"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
