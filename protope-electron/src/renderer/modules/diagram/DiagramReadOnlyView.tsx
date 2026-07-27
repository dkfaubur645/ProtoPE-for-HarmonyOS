import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CaptureUpdateAction, Excalidraw, THEME } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import './diagramExcalidraw.css'
import type { ImportedDataState } from '@excalidraw/excalidraw/data/types'
import type { AppState, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { useIPC } from '@renderer/hooks/useIPC'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import type { FileChangeEvent } from '@shared/types/ai'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { basename, parseDiagramDocument, withoutExtension } from './diagramUtils'
import { DiagramCanvasToolbar } from './DiagramCanvasToolbar'
import { DiagramHelpModal } from './DiagramHelpModal'
import { useDiagramLabelOverrides } from './diagramLabelOverrides'

interface DiagramReadOnlyViewProps {
  filePath: string
}

export function DiagramReadOnlyView({ filePath }: DiagramReadOnlyViewProps) {
  const ipc = useIPC()
  const theme = useThemeStore((s) => s.resolved)
  const [initialData, setInitialData] = useState<ImportedDataState | null>(null)
  const [sceneKey, setSceneKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [zoomPercent, setZoomPercent] = useState(100)
  const cancelRef = useRef(false)
  const excalidrawApiRef = useRef<ExcalidrawImperativeAPI | null>(null)
  const unsubscribeScrollRef = useRef<(() => void) | null>(null)

  const excalidrawTheme = theme === 'dark' ? THEME.DARK : THEME.LIGHT
  useDiagramLabelOverrides()

  const loadContent = useCallback(async () => {
    cancelRef.current = false
    setError(null)
    const stat = await ipc.statPath(filePath)
    if (cancelRef.current) return
    if (!stat.success || !stat.data?.isFile) {
      setError('文件不存在或无法访问')
      return
    }
    const result = await ipc.readFile(filePath)
    if (cancelRef.current) return
    if (!result.success || !result.data) {
      setError(result.error ?? '无法读取图表内容')
      return
    }
    const parsed = parseDiagramDocument(result.data.content)
    if (!parsed) {
      setError('图表文件已损坏或格式不兼容')
      return
    }
    setInitialData({
      elements: parsed.elements,
      appState: {
        ...parsed.appState,
        theme: excalidrawTheme,
        viewModeEnabled: true
      },
      files: parsed.files,
      scrollToContent: true
    })
    setSceneKey((value) => value + 1)
  }, [excalidrawTheme, filePath, ipc])

  useEffect(() => {
    void loadContent()
    return () => {
      cancelRef.current = true
    }
  }, [loadContent])

  useEffect(() => {
    const unsub = ipc.onFileChanged((event: FileChangeEvent) => {
      if (event.event !== 'change' && event.event !== 'add') return
      if (!pathsEqual(event.path, filePath)) return
      void loadContent()
    })
    return unsub
  }, [ipc, filePath, loadContent])

  useEffect(() => {
    return () => {
      unsubscribeScrollRef.current?.()
      unsubscribeScrollRef.current = null
    }
  }, [])

  const fileName = useMemo(() => basename(filePath), [filePath])

  const updateZoom = useCallback((delta: number) => {
    const api = excalidrawApiRef.current
    if (!api) return
    const appState = api.getAppState()
    const nextZoom = Math.min(3, Math.max(0.1, appState.zoom.value + delta)) as AppState['zoom']['value']
    api.updateScene({
      appState: { zoom: { ...appState.zoom, value: nextZoom } },
      captureUpdate: CaptureUpdateAction.NEVER
    })
    setZoomPercent(Math.round(nextZoom * 100))
  }, [])

  const fitContent = useCallback(() => {
    const api = excalidrawApiRef.current
    if (!api) return
    api.scrollToContent(api.getSceneElements(), { fitToContent: true, animate: true })
  }, [])

  const openInEditor = useCallback(async () => {
    const result = await ipc.openDiagramFileWindow(filePath)
    if (!result.success) {
      setError(result.error ?? '无法打开图表编辑窗口')
    }
  }, [filePath, ipc])

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
        <p className="text-sm font-medium text-foreground">无法预览图表</p>
        <p className="max-w-sm text-xs text-foreground-subtle">{error}</p>
      </div>
    )
  }

  if (!initialData) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="protope-diagram-canvas flex h-full min-h-0 flex-col bg-background">
      <div className="relative min-h-0 flex-1">
        <Excalidraw
          key={sceneKey}
          initialData={initialData}
          excalidrawAPI={(api) => {
            excalidrawApiRef.current = api
            setZoomPercent(Math.round(api.getAppState().zoom.value * 100))
            unsubscribeScrollRef.current?.()
            unsubscribeScrollRef.current = api.onScrollChange((_x, _y, zoom) => {
              setZoomPercent(Math.round(zoom.value * 100))
            })
          }}
          langCode="zh-CN"
          theme={excalidrawTheme}
          name={withoutExtension(fileName)}
          viewModeEnabled
          renderTopRightUI={() => null}
          UIOptions={{
            dockedSidebarBreakpoint: 0,
            canvasActions: {
              export: false,
              loadScene: false,
              saveToActiveFile: false,
              saveAsImage: false,
              toggleTheme: false,
              changeViewBackgroundColor: false,
              clearCanvas: false
            }
          }}
        />
        <DiagramCanvasToolbar
          mode="view"
          zoomPercent={zoomPercent}
          onZoomOut={() => updateZoom(-0.1)}
          onZoomIn={() => updateZoom(0.1)}
          onFitContent={fitContent}
          onHelp={() => setHelpOpen(true)}
          onEdit={() => void openInEditor()}
        />
      </div>
      <DiagramHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
