import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getMermaidDiagramLabel } from '@shared/code/detectDiagramKind'
import { normalizeChartCode, repairChartCode, validateChartCode } from '@shared/code/chartFormatSpec'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import { randomUUID } from '@renderer/utils/id'
import { svgElementToPngBase64 } from '@renderer/utils/svgToPng'
import { svgElementToPdfBase64 } from '@renderer/utils/svgToPdf'
import { saveDiagramBase64, type DiagramExportFormat } from '@renderer/services/chat/diagramExport'
import { ChatBlockHeader, ChatBlockIconButton } from './ChatBlockHeader'
import { ChatDiagramDownloadMenu } from './ChatDiagramDownloadMenu'
import { ChatDiagramFullscreen } from './ChatDiagramFullscreen'
import { ensureMermaidReady, mermaid } from './mermaidConfig'
import { getEchartsBackground } from './echartsTheme'

interface ChatDiagramBlockProps {
  code: string
  language?: string
  compact?: boolean
  deferRender?: boolean
  showSourceButton?: boolean
}

const RENDER_DEBOUNCE_MS = 300

function showToast(title: string, message: string) {
  useAppStore.getState().setDemoToast({ id: randomUUID(), title, message })
  setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
}

export const ChatDiagramBlock = memo(function ChatDiagramBlock({
  code,
  language = '',
  compact = false,
  deferRender = false,
  showSourceButton = false
}: ChatDiagramBlockProps) {
  const ipc = useIPC()
  const resolved = useThemeStore((s) => s.resolved)
  const containerRef = useRef<HTMLDivElement>(null)
  const renderIdRef = useRef(0)

  const [svgHtml, setSvgHtml] = useState<string | null>(null)
  const [renderState, setRenderState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showSource, setShowSource] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)

  const label = useMemo(() => getMermaidDiagramLabel(code, language), [code, language])
  const codeText = compact ? 'text-[10px]' : 'text-[12px]'

  const renderDiagram = useCallback(async () => {
    const trimmed = code.trim()
    if (!trimmed) return

    const renderId = ++renderIdRef.current
    setRenderState('loading')
    setErrorMessage(null)

    const candidates = [
      normalizeChartCode(language, trimmed),
      repairChartCode(language, trimmed)
    ]

    let lastError = '图表格式不符合规范'

    for (let index = 0; index < candidates.length; index++) {
      const preparedCode = candidates[index]!
      const skipValidation = index > 0

      if (!skipValidation) {
        const validation = validateChartCode(language, preparedCode, 'mermaid')
        if (!validation.ok) {
          lastError = validation.error ?? lastError
          continue
        }
      }

      try {
        await ensureMermaidReady(resolved)
        const id = `mermaid-${randomUUID()}`
        const { svg } = await mermaid.render(id, preparedCode)
        if (renderId !== renderIdRef.current) return

        setSvgHtml(svg)
        setRenderState('ready')
        return
      } catch (error) {
        lastError = error instanceof Error ? error.message : '图表渲染失败'
      }
    }

    if (renderId !== renderIdRef.current) return
    setSvgHtml(null)
    setRenderState('error')
    setErrorMessage(lastError)
  }, [code, language, resolved])

  useEffect(() => {
    if (deferRender) {
      setRenderState('idle')
      return
    }

    const timer = window.setTimeout(() => {
      void renderDiagram()
    }, RENDER_DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [code, deferRender, renderDiagram])

  const handleDownload = async (format: DiagramExportFormat) => {
    const svgElement = containerRef.current?.querySelector('svg')
    if (!svgElement || downloading) return

    setDownloading(true)
    try {
      const backgroundColor = getEchartsBackground(resolved)
      const dataBase64 =
        format === 'pdf'
          ? await svgElementToPdfBase64(svgElement, backgroundColor)
          : await svgElementToPngBase64(svgElement, 3, backgroundColor)
      const result = await saveDiagramBase64(ipc, dataBase64, label, format)
      if (result.cancelled) return
      if (result.success) {
        showToast('保存成功', `${format.toUpperCase()} 文件已保存`)
      } else {
        showToast('保存失败', result.error ?? '未知错误')
      }
    } catch (error) {
      showToast('保存失败', error instanceof Error ? error.message : '未知错误')
    } finally {
      setDownloading(false)
    }
  }

  const canInteract = renderState === 'ready' && Boolean(svgHtml)

  return (
    <>
      <div className="chat-diagram-block my-1.5 rounded-lg border border-border-subtle overflow-hidden bg-surface-elevated">
        <ChatBlockHeader
          title={label}
          actions={
            <>
              {canInteract ? (
                <>
                  <ChatBlockIconButton label="全屏" onClick={() => setFullscreenOpen(true)} />
                  {showSourceButton ? (
                    <ChatBlockIconButton
                      label="查看源码"
                      active={showSource}
                      onClick={() => setShowSource((value) => !value)}
                    />
                  ) : null}
                  <ChatDiagramDownloadMenu
                    busy={downloading}
                    onDownload={(format) => void handleDownload(format)}
                  />
                </>
              ) : null}
              <ChatBlockIconButton
                label={collapsed ? '展开' : '收起'}
                onClick={() => setCollapsed((value) => !value)}
              />
            </>
          }
        />

        {!collapsed ? (
        <div className="chat-diagram-body">
          {deferRender ? (
            <div className="chat-diagram-placeholder">正在生成图表…</div>
          ) : renderState === 'error' ? (
            <div className="chat-diagram-error">
              <p className="text-[12px] text-danger mb-2">{errorMessage ?? '图表渲染失败'}</p>
              <button
                type="button"
                className="text-[11px] text-accent hover:opacity-80"
                onClick={() => setShowSource((value) => !value)}
              >
                {showSource ? '隐藏源码' : '查看源码'}
              </button>
              {showSource ? (
                <pre className={`mt-2 overflow-x-auto p-2 rounded bg-surface ${codeText} font-mono`}>
                  <code>{code}</code>
                </pre>
              ) : null}
            </div>
          ) : renderState === 'loading' && !svgHtml ? (
            <div className="chat-diagram-placeholder">正在渲染图表…</div>
          ) : showSource ? (
            <pre className={`overflow-x-auto p-3 ${codeText} font-mono`}>
              <code>{code}</code>
            </pre>
          ) : svgHtml ? (
            <div
              ref={containerRef}
              className="chat-diagram-canvas overflow-x-auto p-3"
              dangerouslySetInnerHTML={{ __html: svgHtml }}
            />
          ) : null}
        </div>
        ) : null}
      </div>

      <ChatDiagramFullscreen
        open={fullscreenOpen}
        title={label}
        onClose={() => setFullscreenOpen(false)}
        actions={
          <ChatDiagramDownloadMenu
            busy={downloading}
            dropDirection="up"
            onDownload={(format) => void handleDownload(format)}
          />
        }
      >
        {svgHtml ? (
          <div
            className="chat-diagram-canvas chat-diagram-canvas--fullscreen p-6"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        ) : null}
      </ChatDiagramFullscreen>
    </>
  )
})
