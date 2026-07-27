interface CanvasToolbarProps {
  scale: number
  pageCount: number
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  onFit: () => void
}

export function CanvasToolbar({
  scale,
  pageCount,
  onZoomIn,
  onZoomOut,
  onReset,
  onFit
}: CanvasToolbarProps) {
  const percent = Math.round(scale * 100)
  return (
    <div
      data-canvas-no-pan="true"
      className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1
                 px-2 py-1 rounded-full bg-surface-elevated border border-border shadow-soft
                 text-xs text-foreground select-none"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onZoomOut}
        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-border-subtle transition-colors"
        title="缩小"
      >
        −
      </button>
      <button
        type="button"
        onClick={onReset}
        className="px-2 h-7 min-w-[3.5rem] rounded-full hover:bg-border-subtle transition-colors text-foreground-muted font-medium"
        title="重置 (Cmd/Ctrl+0)"
      >
        {percent}%
      </button>
      <button
        type="button"
        onClick={onZoomIn}
        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-border-subtle transition-colors"
        title="放大"
      >
        +
      </button>
      <span className="mx-1 h-4 w-px bg-border" />
      <button
        type="button"
        onClick={onFit}
        className="px-2 h-7 rounded-full hover:bg-border-subtle transition-colors text-foreground-muted"
        title="适应屏幕"
      >
        适应
      </button>
      <span className="mx-1 h-4 w-px bg-border" />
      <span className="px-2 text-foreground-subtle">{pageCount} 个页面</span>
    </div>
  )
}
