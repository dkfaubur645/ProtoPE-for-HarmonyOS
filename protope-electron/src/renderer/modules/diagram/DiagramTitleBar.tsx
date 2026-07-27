import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { TitleBarIconButton } from '@renderer/components/titlebar/TitleBarIconButton'
import {
  ExportIcon,
  LibraryIcon,
  MermaidIcon,
  SaveIcon,
  SearchIcon
} from '@renderer/components/titlebar/TitleBarIcons'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'
import { usePlatform } from '@renderer/hooks/usePlatform'

interface DiagramTitleBarProps {
  fileName: string
  saveState: string
  libraryOpen?: boolean
  searchOpen?: boolean
  onExportSvg?: () => void
  onExportPng?: () => void
  onSave?: () => void
  onToggleLibrary?: () => void
  onToggleSearch?: () => void
  onOpenMermaid?: () => void
}

export function DiagramTitleBar({
  fileName,
  saveState,
  libraryOpen = false,
  searchOpen = false,
  onExportSvg,
  onExportPng,
  onSave,
  onToggleLibrary,
  onToggleSearch,
  onOpenMermaid
}: DiagramTitleBarProps) {
  const [exportOpen, setExportOpen] = useState(false)
  const [exportRect, setExportRect] = useState<{ top: number; right: number } | null>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)
  const { isWindows } = usePlatform()
  const titleAreaClass = isWindows ? 'pl-3' : 'pl-[74px]'
  const actionsClass = isWindows ? 'pr-[138px]' : 'pr-2'

  const exportButtonRef = useRef<HTMLButtonElement>(null)

  useDismissOnOutsideInteract(exportMenuRef, () => setExportOpen(false), {
    enabled: exportOpen,
    ignore: [exportButtonRef]
  })

  const updateExportRect = useCallback(() => {
    const button = exportButtonRef.current
    if (!button) return
    const rect = button.getBoundingClientRect()
    setExportRect({
      top: rect.bottom + 4,
      right: Math.max(8, window.innerWidth - rect.right)
    })
  }, [])

  useLayoutEffect(() => {
    if (!exportOpen) return
    updateExportRect()
  }, [exportOpen, updateExportRect])

  useEffect(() => {
    if (!exportOpen) return
    const onResize = () => updateExportRect()
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onResize, true)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onResize, true)
    }
  }, [exportOpen, updateExportRect])

  const handleExport = useCallback((format: 'png' | 'svg') => {
    setExportOpen(false)
    if (format === 'png') {
      onExportPng?.()
      return
    }
    onExportSvg?.()
  }, [onExportPng, onExportSvg])

  return (
    <div className="drag-region flex h-[var(--titlebar-height)] shrink-0 items-center border-b border-border-subtle bg-surface/75 glass">
      <div className={`flex min-w-0 flex-1 items-center gap-2 ${titleAreaClass}`}>
        <span className="truncate text-sm font-semibold text-foreground">{fileName}</span>
        <span className="shrink-0 text-[11px] text-foreground-subtle">{saveState}</span>
      </div>

      <div className={`no-drag flex shrink-0 items-center gap-1 ${actionsClass}`}>
        {onSave ? (
          <TitleBarIconButton
            icon={<SaveIcon />}
            label="保存图表"
            onClick={onSave}
            rotateOnHover={-6}
          />
        ) : null}
        {onOpenMermaid ? (
          <TitleBarIconButton
            icon={<MermaidIcon />}
            label="Mermaid 转图表"
            onClick={onOpenMermaid}
            rotateOnHover={6}
          />
        ) : null}
        <TitleBarIconButton
          icon={<SearchIcon />}
          label={searchOpen ? '关闭搜索' : '打开搜索'}
          active={searchOpen}
          activeStyle="subtle"
          onClick={onToggleSearch}
          rotateOnHover={6}
        />
        <TitleBarIconButton
          icon={<LibraryIcon />}
          label={libraryOpen ? '关闭素材库' : '打开素材库'}
          active={libraryOpen}
          activeStyle="subtle"
          onClick={onToggleLibrary}
          rotateOnHover={-6}
        />
        <div className="mx-1 h-4 w-px bg-border/60" />
        <button
          ref={exportButtonRef}
          type="button"
          aria-label="导出图表"
          title="导出图表"
          onClick={() => setExportOpen((value) => !value)}
          className={`no-drag relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-lg transition-colors duration-200 ${exportOpen ? 'bg-accent-muted text-foreground-muted' : 'text-foreground-muted hover:bg-border-subtle hover:text-foreground'}`}
        >
          <ExportIcon />
        </button>
      </div>

      {exportOpen && exportRect
        ? createPortal(
            <motion.div
              ref={exportMenuRef}
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              style={{ position: 'fixed', top: exportRect.top, right: exportRect.right }}
              className="z-[260] min-w-[132px] rounded-lg border border-border bg-surface-elevated py-1 shadow-panel backdrop-blur-xl"
              onMouseDown={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              onWheel={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => handleExport('png')}
                className="w-full whitespace-nowrap px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-border-subtle"
              >
                导出 PNG
              </button>
              <button
                type="button"
                onClick={() => handleExport('svg')}
                className="w-full whitespace-nowrap px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-border-subtle"
              >
                导出 SVG
              </button>
            </motion.div>,
            document.body
          )
        : null}
    </div>
  )
}
