import { useCallback, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'
import {
  EditIcon,
  FitContentIcon,
  HelpIcon,
  MenuDotsIcon,
  RedoIcon,
  UndoIcon,
  ZoomInIcon,
  ZoomOutIcon
} from '@renderer/components/titlebar/TitleBarIcons'

type ToolbarMode = 'edit' | 'view'

interface DiagramCanvasToolbarProps {
  mode?: ToolbarMode
  zoomPercent: number
  currentBackground?: string
  onClearCanvas?: () => void
  onChangeBackground?: (color: string) => void
  onUndo?: () => void
  onRedo?: () => void
  onZoomOut: () => void
  onZoomIn: () => void
  onFitContent?: () => void
  onEdit?: () => void
  onHelp: () => void
}

const CANVAS_BACKGROUND_COLORS = [
  '#ffffff',
  '#f8f9fa',
  '#f5f5f4',
  '#fff5f5',
  '#fff8e1',
  '#e8f5e9',
  '#e3f2fd',
  '#ede7f6',
  '#1e1e1e',
  '#121212'
]

interface ToolbarButtonProps {
  label: string
  children: ReactNode
  onClick: () => void
  active?: boolean
  buttonRef?: React.RefObject<HTMLButtonElement>
}

function ToolbarButton({ label, children, onClick, active = false, buttonRef }: ToolbarButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${active ? 'bg-border-subtle text-foreground' : 'text-foreground-muted hover:bg-border-subtle hover:text-foreground'}`}
    >
      {children}
    </button>
  )
}

export function DiagramCanvasToolbar({
  mode = 'edit',
  zoomPercent,
  currentBackground,
  onClearCanvas,
  onChangeBackground,
  onUndo,
  onRedo,
  onZoomOut,
  onZoomIn,
  onFitContent,
  onEdit,
  onHelp
}: DiagramCanvasToolbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [bgOpen, setBgOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null!)
  const bgPanelRef = useRef<HTMLDivElement>(null)

  useDismissOnOutsideInteract(menuRef, () => setMenuOpen(false), {
    enabled: menuOpen,
    ignore: [menuButtonRef]
  })

  useDismissOnOutsideInteract(bgPanelRef, () => setBgOpen(false), {
    enabled: bgOpen
  })

  const selectMenuItem = useCallback((action: (() => void) | undefined) => {
    setMenuOpen(false)
    action?.()
  }, [])

  if (mode === 'view') {
    return (
      <div
        className="no-drag pointer-events-auto absolute bottom-4 left-1/2 z-[120] flex -translate-x-1/2 items-center gap-1 rounded-full border border-border/70 bg-surface-elevated/90 p-1 shadow-panel backdrop-blur-xl"
        onMouseDown={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <ToolbarButton label="缩小" onClick={onZoomOut}><ZoomOutIcon /></ToolbarButton>
        <button
          type="button"
          onClick={onZoomIn}
          className="h-8 min-w-[54px] rounded-full px-2 text-[11px] font-medium text-foreground-muted transition-colors hover:bg-border-subtle hover:text-foreground"
          title="缩放比例"
        >
          {zoomPercent}%
        </button>
        <ToolbarButton label="放大" onClick={onZoomIn}><ZoomInIcon /></ToolbarButton>
        {onFitContent ? (
          <>
            <div className="h-4 w-px bg-border/60" />
            <ToolbarButton label="适应画布" onClick={onFitContent}><FitContentIcon /></ToolbarButton>
          </>
        ) : null}
        <div className="h-4 w-px bg-border/60" />
        <ToolbarButton label="快捷键帮助" onClick={onHelp}><HelpIcon /></ToolbarButton>
        {onEdit ? (
          <ToolbarButton label="编辑图表" onClick={onEdit}><EditIcon /></ToolbarButton>
        ) : null}
      </div>
    )
  }

  return (
    <div
      className="no-drag pointer-events-auto absolute bottom-4 left-1/2 z-[120] flex -translate-x-1/2 items-center gap-1 rounded-full border border-border/70 bg-surface-elevated/90 p-1 shadow-panel backdrop-blur-xl"
      onMouseDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="relative">
        <ToolbarButton
          label="打开菜单"
          onClick={() => setMenuOpen((value) => !value)}
          active={menuOpen}
          buttonRef={menuButtonRef}
        >
          <MenuDotsIcon />
        </ToolbarButton>
        {menuOpen ? (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.95, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className="absolute bottom-full left-0 z-[230] mb-2 min-w-[136px] rounded-lg border border-border bg-surface-elevated py-1 shadow-panel backdrop-blur-xl"
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onWheel={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                setBgOpen((value) => !value)
              }}
              className="w-full whitespace-nowrap px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-border-subtle"
            >
              画布背景
            </button>
            <button
              type="button"
              onClick={() => selectMenuItem(onClearCanvas)}
              className="w-full whitespace-nowrap px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-border-subtle"
            >
              清空画布
            </button>
            <div className="my-1 h-px bg-border-subtle" />
            <button
              type="button"
              onClick={() => selectMenuItem(onHelp)}
              className="w-full whitespace-nowrap px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-border-subtle"
            >
              快捷键帮助
            </button>
          </motion.div>
        ) : null}
        {bgOpen ? (
          <motion.div
            ref={bgPanelRef}
            initial={{ opacity: 0, scale: 0.95, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className="absolute bottom-full left-0 z-[230] mb-2 w-[180px] rounded-lg border border-border bg-surface-elevated p-3 shadow-panel backdrop-blur-xl"
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onWheel={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 text-[11px] font-medium text-foreground-muted">画布背景颜色</div>
            <div className="grid grid-cols-5 gap-2">
              {CANVAS_BACKGROUND_COLORS.map((color) => {
                const active = color.toLowerCase() === (currentBackground || '').toLowerCase()
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={color}
                    title={color}
                    onClick={() => {
                      onChangeBackground?.(color)
                      setBgOpen(false)
                    }}
                    className={`h-6 w-6 rounded-md border transition-all ${active ? 'border-accent ring-2 ring-accent/40' : 'border-border-subtle hover:border-border'}`}
                    style={{ backgroundColor: color }}
                  />
                )
              })}
            </div>
          </motion.div>
        ) : null}
      </div>
      <div className="h-4 w-px bg-border/60" />
      {onUndo ? <ToolbarButton label="撤销" onClick={onUndo}><UndoIcon /></ToolbarButton> : null}
      {onRedo ? <ToolbarButton label="重做" onClick={onRedo}><RedoIcon /></ToolbarButton> : null}
      <div className="h-4 w-px bg-border/60" />
      <ToolbarButton label="缩小" onClick={onZoomOut}><ZoomOutIcon /></ToolbarButton>
      <button
        type="button"
        onClick={onZoomIn}
        className="h-8 min-w-[54px] rounded-full px-2 text-[11px] font-medium text-foreground-muted transition-colors hover:bg-border-subtle hover:text-foreground"
        title="缩放比例"
      >
        {zoomPercent}%
      </button>
      <ToolbarButton label="放大" onClick={onZoomIn}><ZoomInIcon /></ToolbarButton>
      <div className="h-4 w-px bg-border/60" />
      <ToolbarButton label="快捷键帮助" onClick={onHelp}><HelpIcon /></ToolbarButton>
    </div>
  )
}
