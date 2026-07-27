import { useEffect, useRef, useState } from 'react'
import type { WebSearchProviderGuide } from '@shared/webSearch/providers'

interface WebSearchProviderInfoPopoverProps {
  provider: WebSearchProviderGuide
  className?: string
  /** start = 左对齐触发按钮；end = 右对齐（适合列表右侧的 ℹ️） */
  align?: 'start' | 'end'
}

export function WebSearchProviderInfoPopover({
  provider,
  className = '',
  align = 'start'
}: WebSearchProviderInfoPopoverProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className={`relative ${className}`.trim()}>
      <button
        type="button"
        aria-label={`查看${provider.label}注册与接入说明`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="w-6 h-6 inline-flex items-center justify-center rounded-md
                   text-foreground-subtle hover:text-foreground hover:bg-border-subtle transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 11v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="12" cy="8" r="0.9" fill="currentColor" />
        </svg>
      </button>

      {open ? (
        <div
          className={`absolute top-full mt-1.5 z-30 w-[min(280px,calc(100vw-4rem))]
                     rounded-xl border border-border-subtle bg-surface-elevated shadow-panel p-3
                     ${align === 'end' ? 'right-0' : 'left-0'}`}
        >
          <div className="flex items-start gap-2 mb-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-foreground">{provider.label}</h4>
                {provider.recommended ? (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/10 text-accent">
                    推荐
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-foreground-muted mt-1 leading-relaxed">
                {provider.tagline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 mb-3">
            <a
              href={provider.registerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-accent hover:opacity-80"
            >
              前往注册
            </a>
            <a
              href={provider.docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-accent hover:opacity-80"
            >
              查看文档
            </a>
          </div>

          <ol className="list-decimal pl-4 space-y-1 text-[11px] text-foreground-muted leading-relaxed">
            {provider.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <p className="text-[11px] text-foreground-muted mt-3 leading-relaxed">
            {provider.apiKeyHint}
          </p>
          <p className="text-[11px] text-foreground-subtle mt-2 leading-relaxed">
            {provider.pricingNote}
          </p>
          <p className="text-[10px] text-foreground-subtle mt-2 leading-relaxed">
            推荐仅供参考，请以服务商最新政策为准。
          </p>
        </div>
      ) : null}
    </div>
  )
}
