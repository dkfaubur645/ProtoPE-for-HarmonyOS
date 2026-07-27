import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useIPC } from '@renderer/hooks/useIPC'
import { ChatMarkdown } from '@renderer/components/chat/ChatMarkdown'
import { tabSpring } from '@renderer/lib/motion'
import type { PreviewTab } from '@renderer/stores/usePreviewTabsStore'
import type { FileChangeEvent } from '@shared/types/ai'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { usePreviewServer } from '@renderer/hooks/usePreviewServer'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { buildPreviewPageUrl } from '@renderer/services/preview/previewPath'

interface MarkdownDocumentViewProps {
  tab: PreviewTab
}

type ViewMode = 'preview' | 'source'

const VIEW_OPTIONS: Array<{ id: ViewMode; label: string }> = [
  { id: 'preview', label: '预览' },
  { id: 'source', label: 'Markdown' }
]

interface TocEntry {
  id: string
  text: string
  level: number
}

function extractToc(markdown: string): TocEntry[] {
  const entries: TocEntry[] = []
  const headingRe = /^(#{1,3})\s+(.+)$/gm
  let match: RegExpExecArray | null
  while ((match = headingRe.exec(markdown)) !== null) {
    const level = match[1]!.length
    const text = match[2]!.trim()
    const id = text
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    entries.push({ id, text, level })
  }
  return entries
}

/**
 * Replace <!--PAGE_PREVIEW:relativePath--> placeholders with iframe HTML
 * pointing at the preview server URL for the given page.
 */
function injectPagePreviews(
  markdown: string,
  baseUrl: string | null,
  projectRoot: string | null
): string {
  if (!baseUrl || !projectRoot) return markdown
  return markdown.replace(
    /<!--PAGE_PREVIEW:([^>]+)-->/g,
    (_match, relativePath: string) => {
      const decoded = relativePath.trim()
      const url = buildPreviewPageUrl(baseUrl, projectRoot, decoded)
      // Embed an iframe with a fixed height, styled as a card
      return (
        `<div style="margin: 8px 0; border: 1px solid var(--color-border-subtle, #e5e7eb); border-radius: 8px; overflow: hidden; background: #fff;">` +
        `<div style="padding: 4px 10px; font-size: 11px; color: var(--color-foreground-muted, #6b7280); background: var(--color-surface, #f9fafb); border-bottom: 1px solid var(--color-border-subtle, #e5e7eb);">` +
        `${decoded}` +
        `</div>` +
        `<iframe src="${url}" style="width: 100%; height: 320px; border: none; display: block;" sandbox="allow-scripts allow-same-origin"></iframe>` +
        `</div>`
      )
    }
  )
}

export function MarkdownDocumentView({ tab }: MarkdownDocumentViewProps) {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const { info: previewServerInfo } = usePreviewServer(rootPath)
  const [content, setContent] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<ViewMode>('preview')
  const [tocOpen, setTocOpen] = useState(true)
  const contentRef = useRef<HTMLDivElement>(null)

  const loadContent = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await ipc.readFile(tab.path)
    if (!result.success || !result.data) {
      setError(result.error ?? '无法读取文档')
      setContent('')
    } else {
      setContent(result.data.content)
    }
    setLoading(false)
  }, [ipc, tab.path])

  useEffect(() => {
    void loadContent()
  }, [loadContent])

  useEffect(() => {
    const unsub = ipc.onFileChanged((event: FileChangeEvent) => {
      if (event.event !== 'change' && event.event !== 'add') return
      if (!pathsEqual(event.path, tab.path)) return
      void loadContent()
    })
    return unsub
  }, [ipc, tab.path, loadContent])

  const toc = useMemo(() => extractToc(content), [content])
  const fileName = tab.path.split(/[/\\]/).pop() ?? tab.path

  const previewContent = useMemo(() => {
    if (mode !== 'preview') return content
    return injectPagePreviews(
      content,
      previewServerInfo?.baseUrl ?? null,
      rootPath
    )
  }, [content, mode, previewServerInfo?.baseUrl, rootPath])

  const scrollToHeading = (id: string) => {
    const el = contentRef.current?.querySelector(`[data-heading-id="${id}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="flex flex-col h-full bg-surface">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border-subtle shrink-0">
        <span className="text-[11px] text-foreground-subtle truncate min-w-0 max-w-[55%]">
          {fileName}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {mode === 'preview' && toc.length > 0 ? (
            <button
              type="button"
              onClick={() => setTocOpen((v) => !v)}
              className={`text-[11px] font-medium select-none rounded-full px-2.5 py-0.5 transition-colors
                ${tocOpen ? 'text-accent bg-accent-muted' : 'text-foreground-muted hover:text-foreground'}`}
            >
              目录
            </button>
          ) : null}
          <ViewModePill mode={mode} onChange={setMode} />
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        {mode === 'preview' && tocOpen && toc.length > 0 ? (
          <div className="w-48 shrink-0 border-r border-border-subtle overflow-y-auto py-3 px-3">
            <nav className="space-y-0.5">
              {toc.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => scrollToHeading(entry.id)}
                  className="block w-full text-left text-[11px] leading-relaxed truncate
                             text-foreground-muted hover:text-foreground transition-colors
                             rounded px-1.5 py-0.5 hover:bg-border-subtle"
                  style={{ paddingLeft: 4 + (entry.level - 1) * 10 }}
                >
                  {entry.text}
                </button>
              ))}
            </nav>
          </div>
        ) : null}

        <div ref={contentRef} className="flex-1 overflow-auto min-h-0">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-full p-8 text-center">
              <p className="text-xs text-foreground-subtle">{error}</p>
            </div>
          ) : mode === 'preview' ? (
            <div className="px-8 py-6">
              <ChatMarkdown
                content={previewContent || '_文档为空_'}
                generateHeadingIds
                allowRawHtml
                headingIndent
              />
            </div>
          ) : (
            <pre
              className="m-0 px-6 py-5 text-[12px] leading-relaxed font-mono
                         whitespace-pre-wrap break-words text-foreground"
            >
              {content}
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}

interface ViewModePillProps {
  mode: ViewMode
  onChange: (mode: ViewMode) => void
}

function ViewModePill({ mode, onChange }: ViewModePillProps) {
  return (
    <div
      className="relative flex items-center p-0.5 rounded-full
                 bg-border-subtle/80 border border-border/50"
    >
      {VIEW_OPTIONS.map((option) => {
        const active = option.id === mode
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={`
              relative z-10 px-3 py-1 text-[11px] font-medium select-none
              transition-colors duration-200 rounded-full
              ${active ? 'text-foreground' : 'text-foreground-muted hover:text-foreground'}
            `}
          >
            {active ? (
              <motion.div
                layoutId="markdown-view-switcher-pill"
                className="absolute inset-0 rounded-full bg-surface-elevated
                           border border-border/60 shadow-soft"
                transition={tabSpring}
              />
            ) : null}
            <span className="relative z-10">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
