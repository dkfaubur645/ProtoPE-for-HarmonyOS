import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { EChartsOption } from 'echarts'
import type { ECharts } from 'echarts'
import { getEchartsDiagramLabel, getEchartsCanvasMinHeight } from '@shared/code/detectDiagramKind'
import { validateChartCode } from '@shared/code/chartFormatSpec'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import { randomUUID } from '@renderer/utils/id'
import { dataUrlToPngBase64 } from '@renderer/utils/svgToPng'
import { pngDataUrlToPdfBase64 } from '@renderer/utils/svgToPdf'
import { saveDiagramBase64, type DiagramExportFormat } from '@renderer/services/chat/diagramExport'
import { ChatBlockHeader, ChatBlockIconButton } from './ChatBlockHeader'
import { ChatDiagramDownloadMenu } from './ChatDiagramDownloadMenu'
import { ChatDiagramFullscreen } from './ChatDiagramFullscreen'
import { echarts, getEchartsThemeName } from './echartsConfig'
import {
  getEchartsBackground,
  isLikelyCompleteJson,
  parseEchartsOption,
  repairEchartsJson
} from './echartsTheme'

interface ChatEchartsBlockProps {
  code: string
  language?: string
  compact?: boolean
  deferRender?: boolean
  showSourceButton?: boolean
}

const RENDER_DEBOUNCE_MS = 300

async function waitForContainerSize(container: HTMLElement): Promise<void> {
  if (container.clientWidth > 0 && container.clientHeight > 0) return

  await new Promise<void>((resolve) => {
    let attempts = 0
    const check = () => {
      if (container.clientWidth > 0 && container.clientHeight > 0) {
        resolve()
        return
      }
      attempts += 1
      if (attempts > 60) {
        resolve()
        return
      }
      requestAnimationFrame(check)
    }
    check()
  })
}

function showToast(title: string, message: string) {
  useAppStore.getState().setDemoToast({ id: randomUUID(), title, message })
  setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
}

export const ChatEchartsBlock = memo(function ChatEchartsBlock({
  code,
  language = '',
  compact = false,
  deferRender = false,
  showSourceButton = false
}: ChatEchartsBlockProps) {
  const ipc = useIPC()
  const resolved = useThemeStore((s) => s.resolved)
  const containerRef = useRef<HTMLDivElement>(null)
  const fullscreenChartRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ECharts | null>(null)
  const fullscreenChartRef2 = useRef<ECharts | null>(null)
  const renderIdRef = useRef(0)

  const [chartOption, setChartOption] = useState<EChartsOption | null>(null)
  const [renderState, setRenderState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showSource, setShowSource] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)

  const label = useMemo(() => getEchartsDiagramLabel(code, language), [code, language])
  const canvasMinHeight = useMemo(() => getEchartsCanvasMinHeight(code), [code])
  const codeText = compact ? 'text-[10px]' : 'text-[12px]'
  const themeName = getEchartsThemeName(resolved)

  useEffect(() => {
    if (deferRender) {
      setRenderState('idle')
      return
    }

    if (!isLikelyCompleteJson(code)) {
      if (!isLikelyCompleteJson(repairEchartsJson(code))) {
        setRenderState('error')
        setErrorMessage('JSON 格式不完整或无效')
        return
      }
    }

    const validation = validateChartCode(language, code, 'echarts')
    if (!validation.ok && !isLikelyCompleteJson(repairEchartsJson(code))) {
      setRenderState('error')
      setErrorMessage(validation.error ?? '图表格式不符合规范')
      return
    }

    const timer = window.setTimeout(() => {
      void (async () => {
        const container = containerRef.current
        if (!container) return

        const renderId = ++renderIdRef.current
        setRenderState('loading')
        setErrorMessage(null)

        const candidates = [code.trim(), repairEchartsJson(code)]
        let lastError = 'JSON 格式不完整或无效'

        for (let index = 0; index < candidates.length; index++) {
          const candidate = candidates[index]!
          if (!isLikelyCompleteJson(candidate) && index === 0) {
            continue
          }

          if (index === 0) {
            const validation = validateChartCode(language, candidate, 'echarts')
            if (!validation.ok) {
              lastError = validation.error ?? lastError
              continue
            }
          }

          try {
            await waitForContainerSize(container)
            const option = parseEchartsOption(candidate)
            setChartOption(option)

            if (!chartRef.current) {
              chartRef.current = echarts.init(container, themeName)
            } else {
              chartRef.current.dispose()
              chartRef.current = echarts.init(container, themeName)
            }

            chartRef.current.setOption(option, true)
            chartRef.current.resize()
            if (renderId !== renderIdRef.current) return
            setRenderState('ready')
            return
          } catch (error) {
            lastError = error instanceof Error ? error.message : '图表渲染失败'
          }
        }

        if (renderId !== renderIdRef.current) return
        setRenderState('error')
        setErrorMessage(lastError)
      })()
    }, RENDER_DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [code, deferRender, language, themeName])

  useEffect(() => {
    const container = containerRef.current
    if (!container || deferRender) return

    const observer = new ResizeObserver(() => {
      chartRef.current?.resize()
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [deferRender])

  useEffect(() => {
    if (!fullscreenOpen || !fullscreenChartRef.current || !chartOption) return

    fullscreenChartRef2.current?.dispose()
    fullscreenChartRef2.current = echarts.init(fullscreenChartRef.current, themeName)
    fullscreenChartRef2.current.setOption(chartOption, true)

    const observer = new ResizeObserver(() => {
      fullscreenChartRef2.current?.resize()
    })
    observer.observe(fullscreenChartRef.current)

    return () => {
      observer.disconnect()
      fullscreenChartRef2.current?.dispose()
      fullscreenChartRef2.current = null
    }
  }, [fullscreenOpen, chartOption, themeName])

  useEffect(() => {
    return () => {
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, [])

  const handleDownload = async (format: DiagramExportFormat) => {
    const chart = chartRef.current
    if (!chart || downloading) return

    setDownloading(true)
    try {
      const backgroundColor = getEchartsBackground(resolved)
      const width = chart.getWidth()
      const height = chart.getHeight()
      const dataUrl = chart.getDataURL({
        type: 'png',
        pixelRatio: 3,
        backgroundColor
      })

      const dataBase64 =
        format === 'pdf'
          ? await pngDataUrlToPdfBase64(dataUrl, width, height, backgroundColor)
          : await dataUrlToPngBase64(dataUrl)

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

  return (
    <>
      <div className="chat-diagram-block my-1.5 rounded-lg border border-border-subtle overflow-hidden bg-surface-elevated">
        <ChatBlockHeader
          title={label}
          actions={
            <>
              {renderState === 'ready' ? (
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
          ) : showSource ? (
            <pre className={`overflow-x-auto p-3 ${codeText} font-mono`}>
              <code>{code}</code>
            </pre>
          ) : (
            <>
              {renderState === 'loading' ? (
                <div className="chat-diagram-placeholder">正在渲染图表…</div>
              ) : null}
              <div
                ref={containerRef}
                className={`chat-echarts-canvas ${renderState === 'loading' ? 'hidden' : ''}`}
                style={{ minHeight: canvasMinHeight }}
              />
            </>
          )}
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
        <div ref={fullscreenChartRef} className="chat-echarts-canvas chat-echarts-canvas--fullscreen" style={{ minHeight: Math.max(canvasMinHeight, 480) }} />
      </ChatDiagramFullscreen>
    </>
  )
})
