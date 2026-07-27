import { useCallback, useEffect, useRef, useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import type { DiagramWindowContext } from '@shared/types/diagram'
import { basename } from './diagramUtils'
import { DiagramTitleBar } from './DiagramTitleBar'
import { ExcalidrawCanvas, type DiagramCanvasHandle } from './ExcalidrawCanvas'

type DiagramDrawer = 'library' | 'search' | null

export function DiagramLayout() {
  const ipc = useIPC()
  const canvasRef = useRef<DiagramCanvasHandle | null>(null)
  const [context, setContext] = useState<DiagramWindowContext | null>(null)
  const [filePath, setFilePath] = useState('')
  const [saveState, setSaveState] = useState('准备中')
  const [drawer, setDrawer] = useState<DiagramDrawer>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadContext() {
      const result = await ipc.getDiagramWindowContext()
      if (cancelled) return
      if (!result.success || !result.data) {
        setError(result.error ?? '无法获取图表窗口上下文')
        return
      }
      setContext(result.data)
      setFilePath(result.data.defaultDiagramPath)
    }

    void loadContext()
    return () => {
      cancelled = true
    }
  }, [ipc])

  const handleFilePathChange = useCallback((path: string) => {
    setFilePath(path)
  }, [])

  const handleSaveStateChange = useCallback((state: string) => {
    setSaveState(state)
  }, [])

  const toggleDrawer = useCallback((next: Exclude<DiagramDrawer, null>) => {
    setDrawer((current) => {
      const willClose = current === next
      if (willClose) {
        canvasRef.current?.closeSidebar()
        return null
      }
      canvasRef.current?.toggleSidebar(next)
      return next
    })
  }, [])

  const openMermaid = useCallback(() => {
    canvasRef.current?.openMermaidDialog()
  }, [])

  const renderShell = (children: React.ReactNode) => (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <DiagramTitleBar
        fileName={filePath ? basename(filePath) : '创建图表'}
        saveState={context ? saveState : '准备中'}
        libraryOpen={drawer === 'library'}
        searchOpen={drawer === 'search'}
        onExportSvg={() => void canvasRef.current?.exportSvg()}
        onExportPng={() => void canvasRef.current?.exportPng()}
        onSave={() => void canvasRef.current?.save()}
        onToggleLibrary={() => toggleDrawer('library')}
        onToggleSearch={() => toggleDrawer('search')}
        onOpenMermaid={openMermaid}
      />
      {children}
    </div>
  )

  if (error) {
    return renderShell(
      <div className="flex flex-1 items-center justify-center px-8 text-center text-sm text-foreground-muted">
        {error}
      </div>
    )
  }

  if (!context) {
    return renderShell(
      <div className="flex flex-1 items-center justify-center text-sm text-foreground-muted">
        正在打开图表窗口…
      </div>
    )
  }

  return renderShell(
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      <ExcalidrawCanvas
        ref={canvasRef}
        context={context}
        activeDrawer={drawer}
        onDrawerChange={setDrawer}
        onFilePathChange={handleFilePathChange}
        onSaveStateChange={handleSaveStateChange}
      />
    </div>
  )
}
