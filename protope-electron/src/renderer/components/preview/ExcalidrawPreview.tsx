import { useEffect, useState } from 'react'
import { Excalidraw } from '@excalidraw/excalidraw'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import { useIPC } from '@renderer/hooks/useIPC'

interface ExcalidrawPreviewProps {
  filePath: string
}

export function ExcalidrawPreview({ filePath }: ExcalidrawPreviewProps) {
  const ipc = useIPC()
  const resolvedTheme = useThemeStore((s) => s.resolved)
  const [initialData, setInitialData] = useState<object | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError(null)
      const result = await ipc.readFile(filePath)
      if (result.success && result.data) {
        try {
          const parsed = JSON.parse(result.data.content)
          setInitialData(parsed)
        } catch {
          setError('无法解析图表文件')
        }
      } else {
        setError(result.error ?? '无法读取图表文件')
      }
      setLoading(false)
    }
    void load()
  }, [filePath, ipc])

  const theme = resolvedTheme === 'dark' ? 'dark' : 'light'

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="text-4xl mb-4 opacity-40">&#x1F4CA;</div>
        <h3 className="text-sm font-medium text-foreground-muted mb-1">预览失败</h3>
        <p className="text-xs text-foreground-subtle max-w-xs">{error}</p>
      </div>
    )
  }

  return (
    <Excalidraw
      initialData={initialData ?? undefined}
      theme={theme}
      langCode="zh-CN"
      viewModeEnabled={true}
      UIOptions={{
        canvasActions: {
          changeViewBackgroundColor: false,
          clearCanvas: false,
          export: false,
          loadScene: false,
          saveToActiveFile: false,
          toggleTheme: false
        }
      }}
    />
  )
}
