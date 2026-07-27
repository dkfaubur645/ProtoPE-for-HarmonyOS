import { useEffect, useState } from 'react'
import { ExcalidrawEditor } from './ExcalidrawEditor'
import { ExcalidrawTitleBar } from './ExcalidrawTitleBar'
import { useIPC } from '@renderer/hooks/useIPC'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

function parseFilePathFromHash(): string | null {
  const hash = window.location.hash.replace(/^#/, '')
  const match = hash.match(/^excalidraw\?path=(.+)$/)
  if (match) {
    return decodeURIComponent(match[1]!)
  }
  return null
}

export function ExcalidrawEditorApp() {
  const ipc = useIPC()
  const filePath = parseFilePathFromHash()
  const [initialData, setInitialData] = useState<object | null>(null)
  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null)
  const [isDirty, setIsDirty] = useState(false)
  const [loading, setLoading] = useState(!!filePath)

  useEffect(() => {
    if (!filePath) {
      setLoading(false)
      return
    }

    const loadFile = async () => {
      const result = await ipc.readFile(filePath)
      if (result.success && result.data) {
        try {
          const parsed = JSON.parse(result.data.content)
          setInitialData(parsed)
        } catch {
          setInitialData(null)
        }
      }
      setLoading(false)
    }

    void loadFile()
  }, [filePath, ipc])

  const handleSave = async () => {
    if (!excalidrawAPI || !filePath) return

    const elements = excalidrawAPI.getSceneElements()
    const appState = excalidrawAPI.getAppState()
    const files = excalidrawAPI.getFiles()

    const data = {
      type: 'excalidraw',
      version: 2,
      source: 'https://excalidraw.com',
      elements,
      appState: {
        viewBackgroundColor: appState.viewBackgroundColor,
        gridSize: appState.gridSize
      },
      files
    }

    const json = JSON.stringify(data, null, 2)
    const result = await ipc.writeFile(filePath, json)
    if (result.success) {
      setIsDirty(false)
    }
  }

  const fileName = filePath ? filePath.split(/[/\\]/).pop() ?? '未命名.excalidraw' : '未命名.excalidraw'

  if (loading) {
    return (
      <div className="flex flex-col h-full w-full bg-surface">
        <ExcalidrawTitleBar
          fileName={fileName}
          isDirty={isDirty}
          onSave={handleSave}
          hasFile={!!filePath}
        />
        <div className="flex items-center justify-center flex-1">
          <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full w-full bg-surface">
      <ExcalidrawTitleBar
        fileName={fileName}
        isDirty={isDirty}
        onSave={handleSave}
        hasFile={!!filePath}
      />
      <div className="flex-1 min-h-0">
        <ExcalidrawEditor
          initialData={initialData}
          onAPIReady={setExcalidrawAPI}
          onChange={() => setIsDirty(true)}
        />
      </div>
    </div>
  )
}
