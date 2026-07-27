import { useCallback, useEffect, useMemo, useState } from 'react'
import { Excalidraw } from '@excalidraw/excalidraw'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { useThemeStore } from '@renderer/stores/useThemeStore'

interface ExcalidrawEditorProps {
  initialData: object | null
  onAPIReady: (api: ExcalidrawImperativeAPI) => void
  onChange: () => void
}

export function ExcalidrawEditor({ initialData, onAPIReady, onChange }: ExcalidrawEditorProps) {
  const resolvedTheme = useThemeStore((s) => s.resolved)
  const [draftKey, setDraftKey] = useState(0)

  useEffect(() => {
    if (initialData) {
      setDraftKey((k) => k + 1)
    }
  }, [initialData])

  const theme = resolvedTheme === 'dark' ? 'dark' : 'light'

  const handleChange = useCallback(() => {
    onChange()
  }, [onChange])

  const UIOptions = useMemo(
    () => ({
      canvasActions: {
        changeViewBackgroundColor: true,
        clearCanvas: true,
        export: { saveFileToDisk: true },
        loadScene: false,
        saveToActiveFile: false,
        toggleTheme: false
      }
    }),
    []
  )

  return (
    <Excalidraw
      key={draftKey}
      excalidrawAPI={(api) => onAPIReady(api)}
      initialData={initialData ?? undefined}
      theme={theme}
      langCode="zh-CN"
      onChange={handleChange}
      UIOptions={UIOptions}
    />
  )
}
