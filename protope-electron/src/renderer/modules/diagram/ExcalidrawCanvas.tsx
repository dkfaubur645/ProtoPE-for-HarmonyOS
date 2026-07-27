import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  CaptureUpdateAction,
  DefaultSidebar,
  Excalidraw,
  exportToBlob,
  exportToSvg,
  getNonDeletedElements,
  serializeAsJSON,
  THEME,
  TTDDialog,
  TTDDialogTrigger
} from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import './diagramExcalidraw.css'
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI
} from '@excalidraw/excalidraw/types'
import type { ImportedDataState } from '@excalidraw/excalidraw/data/types'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { useIPC } from '@renderer/hooks/useIPC'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import type { DiagramWindowContext, ProtoPEDiagramDocument } from '@shared/types/diagram'
import {
  basename,
  blobToBase64,
  buildDiagramDocument,
  parseDiagramDocument,
  withoutExtension
} from './diagramUtils'
import { DiagramCanvasToolbar } from './DiagramCanvasToolbar'
import { DiagramHelpModal } from './DiagramHelpModal'
import { useDiagramLabelOverrides } from './diagramLabelOverrides'

interface ExcalidrawCanvasProps {
  context: DiagramWindowContext
  activeDrawer: 'library' | 'search' | null
  onDrawerChange: (drawer: 'library' | 'search' | null) => void
  onFilePathChange: (path: string) => void
  onSaveStateChange: (state: string) => void
}

export interface DiagramCanvasHandle {
  save: () => Promise<void>
  exportSvg: () => Promise<void>
  exportPng: () => Promise<void>
  toggleSidebar: (drawer: 'library' | 'search') => void
  closeSidebar: () => void
  openMermaidDialog: () => void
}

type SceneSnapshot = {
  elements: readonly ExcalidrawElement[]
  appState: AppState
  files: BinaryFiles
}

const EMPTY_FILES: BinaryFiles = {}

export const ExcalidrawCanvas = forwardRef<DiagramCanvasHandle, ExcalidrawCanvasProps>(
  function ExcalidrawCanvas({
    context,
    activeDrawer,
    onDrawerChange,
    onFilePathChange,
    onSaveStateChange
  }, ref) {
    const ipc = useIPC()
    const theme = useThemeStore((s) => s.resolved)
    const [filePath, setFilePath] = useState(context.defaultDiagramPath)
    const isStandalone = context.mode === 'standalone'
    const [initialData, setInitialData] = useState<ImportedDataState | null>(null)
    const [sceneKey, setSceneKey] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const [helpOpen, setHelpOpen] = useState(false)
    const [zoomPercent, setZoomPercent] = useState(100)
    const [backgroundColor, setBackgroundColor] = useState('#ffffff')
    const snapshotRef = useRef<SceneSnapshot | null>(null)
    const saveTimerRef = useRef<number | null>(null)
    const ignoreNextChangeRef = useRef(false)
    const excalidrawApiRef = useRef<ExcalidrawImperativeAPI | null>(null)
    const unsubscribeScrollRef = useRef<(() => void) | null>(null)

    const excalidrawTheme = theme === 'dark' ? THEME.DARK : THEME.LIGHT
    useDiagramLabelOverrides()

    const defaultInitialData = useMemo<ImportedDataState>(() => ({
      appState: {
        name: withoutExtension(basename(filePath)),
        theme: excalidrawTheme,
        viewBackgroundColor: theme === 'dark' ? '#121212' : '#ffffff'
      },
      files: EMPTY_FILES
    }), [excalidrawTheme, filePath, theme])

    useEffect(() => {
      onFilePathChange(filePath)
    }, [filePath, onFilePathChange])

    useEffect(() => {
      let cancelled = false

      async function loadInitialData() {
        setInitialData(null)
        snapshotRef.current = null
        const stat = await ipc.statPath(filePath)
        if (cancelled) return
        if (stat.success && stat.data?.isFile) {
          const content = await ipc.readFile(filePath)
          if (cancelled) return
          if (content.success && content.data) {
            const parsed = parseDiagramDocument(content.data.content)
            if (parsed) {
              setInitialData({
                elements: parsed.elements,
                appState: {
                  ...parsed.appState,
                  theme: excalidrawTheme
                },
                files: parsed.files,
                scrollToContent: true
              })
              setSceneKey((value) => value + 1)
              onSaveStateChange('已加载')
              return
            }
          }
        }

        setInitialData(defaultInitialData)
        setSceneKey((value) => value + 1)
        onSaveStateChange('新建图表')
      }

      void loadInitialData().catch((err: unknown) => {
        if (cancelled) return
        setError(String(err))
        setInitialData(defaultInitialData)
        onSaveStateChange('加载失败')
      })

      return () => {
        cancelled = true
      }
    }, [defaultInitialData, excalidrawTheme, filePath, ipc, onSaveStateChange])

    const getCurrentSnapshot = useCallback((): SceneSnapshot | null => {
      const api = excalidrawApiRef.current
      if (api) {
        return {
          elements: api.getSceneElementsIncludingDeleted(),
          appState: api.getAppState(),
          files: api.getFiles()
        }
      }
      return snapshotRef.current
    }, [])

    const buildCurrentDocument = useCallback((): ProtoPEDiagramDocument | null => {
      const snapshot = getCurrentSnapshot()
      if (!snapshot) return null
      const serialized = serializeAsJSON(
        snapshot.elements,
        snapshot.appState,
        snapshot.files,
        'local'
      )
      const parsed = parseDiagramDocument(serialized)
      return parsed ?? buildDiagramDocument(
        snapshot.elements,
        snapshot.appState as unknown as Record<string, unknown>,
        snapshot.files
      )
    }, [getCurrentSnapshot])

    const saveNow = useCallback(async () => {
      const document = buildCurrentDocument()
      if (!document) {
        onSaveStateChange('暂无可保存内容')
        return
      }

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      ignoreNextChangeRef.current = true
      onSaveStateChange('保存中…')
      const content = JSON.stringify(document, null, 2)
      const result = isStandalone
        ? await ipc.saveContent({
            content,
            defaultName: basename(filePath),
            extension: 'excalidraw'
          })
        : await ipc.writeFile(filePath, content)
      if (!result.success) {
        ignoreNextChangeRef.current = false
        if (result.error === 'Cancelled') {
          onSaveStateChange('已取消保存')
          return
        }
        onSaveStateChange('保存失败')
        setError(result.error ?? '保存失败')
        return
      }
      if (isStandalone && result.data?.path) {
        setFilePath(result.data.path)
      }
      const snapshot = getCurrentSnapshot()
      if (snapshot) snapshotRef.current = snapshot
      onSaveStateChange('已保存')
      setError(null)
      window.setTimeout(() => {
        ignoreNextChangeRef.current = false
      }, 120)
    }, [buildCurrentDocument, filePath, getCurrentSnapshot, ipc, isStandalone, onSaveStateChange])

    const scheduleSave = useCallback(() => {
      onSaveStateChange('有未保存更改')
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null
        void saveNow()
      }, 900)
    }, [onSaveStateChange, saveNow])

    useEffect(() => {
      return () => {
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current)
        }
        unsubscribeScrollRef.current?.()
        unsubscribeScrollRef.current = null
      }
    }, [])

    const handleChange = useCallback((
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles
    ) => {
      snapshotRef.current = { elements, appState, files }
      if (appState.viewBackgroundColor && appState.viewBackgroundColor !== backgroundColor) {
        setBackgroundColor(appState.viewBackgroundColor)
      }
      if (ignoreNextChangeRef.current) return
      if (isStandalone) {
        onSaveStateChange('有未保存更改')
        return
      }
      scheduleSave()
    }, [backgroundColor, isStandalone, onSaveStateChange, scheduleSave])

    const exportSvgToProject = useCallback(async () => {
      try {
        const snapshot = getCurrentSnapshot()
        if (!snapshot) {
          onSaveStateChange('暂无可导出内容')
          return
        }
        const elements = getNonDeletedElements(snapshot.elements)
        if (elements.length === 0) {
          onSaveStateChange('没有可导出的内容')
          return
        }

        onSaveStateChange('导出 SVG 中…')
        const svg = await exportToSvg({
          elements,
          appState: snapshot.appState,
          files: snapshot.files,
          exportPadding: 16
        })
        const svgContent = new XMLSerializer().serializeToString(svg)
        const baseName = withoutExtension(basename(filePath))
        const result = await ipc.saveContent({
          content: svgContent,
          defaultName: `${baseName}.svg`,
          extension: 'svg'
        })
        if (!result.success) {
          if (result.error === 'Cancelled') {
            onSaveStateChange('已取消导出')
            return
          }
          onSaveStateChange('导出失败')
          setError(result.error ?? '导出失败')
          return
        }
        onSaveStateChange(result.data?.path ? `已导出到 ${basename(result.data.path)}` : '已导出')
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        setError(message)
        onSaveStateChange('导出失败')
      }
    }, [filePath, getCurrentSnapshot, ipc, onSaveStateChange])

    const exportPngToProject = useCallback(async () => {
      try {
        const snapshot = getCurrentSnapshot()
        if (!snapshot) {
          onSaveStateChange('暂无可导出内容')
          return
        }
        const elements = getNonDeletedElements(snapshot.elements)
        if (elements.length === 0) {
          onSaveStateChange('没有可导出的内容')
          return
        }

        onSaveStateChange('导出 PNG 中…')
        const blob = await exportToBlob({
          elements,
          appState: snapshot.appState,
          files: snapshot.files,
          mimeType: 'image/png',
          exportPadding: 16
        })
        const base64 = await blobToBase64(blob)
        const baseName = withoutExtension(basename(filePath))
        const result = await ipc.saveBinary({
          dataBase64: base64,
          defaultName: `${baseName}.png`,
          extension: 'png'
        })
        if (!result.success) {
          if (result.error === 'Cancelled') {
            onSaveStateChange('已取消导出')
            return
          }
          onSaveStateChange('导出失败')
          setError(result.error ?? '导出失败')
          return
        }
        onSaveStateChange(result.data?.path ? `已导出到 ${basename(result.data.path)}` : '已导出')
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        setError(message)
        onSaveStateChange('导出失败')
      }
    }, [filePath, getCurrentSnapshot, ipc, onSaveStateChange])

    const updateZoom = useCallback((delta: number) => {
      const api = excalidrawApiRef.current
      if (!api) return
      const appState = api.getAppState()
      const nextZoom = Math.min(3, Math.max(0.1, appState.zoom.value + delta)) as AppState['zoom']['value']
      api.updateScene({
        appState: {
          zoom: {
            ...appState.zoom,
            value: nextZoom
          }
        },
        captureUpdate: CaptureUpdateAction.NEVER
      })
      setZoomPercent(Math.round(nextZoom * 100))
    }, [])

    const clearCanvas = useCallback(() => {
      const api = excalidrawApiRef.current
      if (!api) return
      api.updateScene({
        elements: [],
        appState: { selectedElementIds: {} },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY
      })
      onSaveStateChange('有未保存更改')
    }, [onSaveStateChange])

    const changeBackgroundColor = useCallback((color: string) => {
      const api = excalidrawApiRef.current
      if (!api) return
      api.updateScene({
        appState: { viewBackgroundColor: color },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY
      })
      setBackgroundColor(color)
    }, [])

    const dispatchHistoryShortcut = useCallback((key: 'z' | 'Z') => {
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key,
        code: 'KeyZ',
        metaKey: true,
        ctrlKey: true,
        shiftKey: key === 'Z',
        bubbles: true,
        cancelable: true
      }))
    }, [])

    const closeSidebar = useCallback(() => {
      excalidrawApiRef.current?.toggleSidebar({ name: 'default', force: false })
      onDrawerChange(null)
    }, [onDrawerChange])

    const openMermaidDialog = useCallback(() => {
      const api = excalidrawApiRef.current
      if (!api) return
      api.updateScene({
        appState: { openDialog: { name: 'ttd', tab: 'mermaid' } },
        captureUpdate: CaptureUpdateAction.NEVER
      })
    }, [])

    const toggleSidebar = useCallback((drawer: 'library' | 'search') => {
      const tab = drawer === 'library' ? 'library' : 'search'
      excalidrawApiRef.current?.toggleSidebar({ name: 'default', tab, force: activeDrawer !== drawer })
      onDrawerChange(activeDrawer === drawer ? null : drawer)
    }, [activeDrawer, onDrawerChange])


    useImperativeHandle(ref, () => ({
      save: saveNow,
      exportSvg: exportSvgToProject,
      exportPng: exportPngToProject,
      toggleSidebar,
      closeSidebar,
      openMermaidDialog
    }), [closeSidebar, exportPngToProject, exportSvgToProject, openMermaidDialog, saveNow, toggleSidebar])

    if (!initialData) {
      return (
        <div className="flex flex-1 items-center justify-center bg-background text-sm text-foreground-muted">
          正在准备离线画板…
        </div>
      )
    }

    return (
      <div className="protope-diagram-canvas flex min-h-0 flex-1 flex-col bg-background">
        {error ? (
          <div className="shrink-0 border-b border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-600">
            {error}
          </div>
        ) : null}
        <div className="relative min-h-0 flex-1">
          <Excalidraw
            key={sceneKey}
            initialData={initialData}
            excalidrawAPI={(api) => {
              excalidrawApiRef.current = api
              const initialAppState = api.getAppState()
              setZoomPercent(Math.round(initialAppState.zoom.value * 100))
              if (initialAppState.viewBackgroundColor) {
                setBackgroundColor(initialAppState.viewBackgroundColor)
              }
              unsubscribeScrollRef.current?.()
              unsubscribeScrollRef.current = api.onScrollChange((_scrollX, _scrollY, zoom) => {
                setZoomPercent(Math.round(zoom.value * 100))
              })
            }}
            onChange={handleChange}
            langCode="zh-CN"
            theme={excalidrawTheme}
            name={withoutExtension(basename(filePath))}
            renderTopRightUI={() => <TTDDialogTrigger />}
            UIOptions={{
              dockedSidebarBreakpoint: 0,
              canvasActions: {
                export: false,
                loadScene: false,
                saveToActiveFile: false,
                saveAsImage: false,
                toggleTheme: false
              }
            }}
          >
            <DefaultSidebar onDock={false} onStateChange={(state) => {
              if (!state) {
                onDrawerChange(null)
                return
              }
              if (state.tab === 'library') onDrawerChange('library')
              if (state.tab === 'search') onDrawerChange('search')
            }} />
            <TTDDialog __fallback />
          </Excalidraw>
          <DiagramCanvasToolbar
            zoomPercent={zoomPercent}
            currentBackground={backgroundColor}
            onClearCanvas={clearCanvas}
            onChangeBackground={changeBackgroundColor}
            onUndo={() => dispatchHistoryShortcut('z')}
            onRedo={() => dispatchHistoryShortcut('Z')}
            onZoomOut={() => updateZoom(-0.1)}
            onZoomIn={() => updateZoom(0.1)}
            onHelp={() => setHelpOpen(true)}
          />
        </div>
        <DiagramHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      </div>
    )
  }
)
