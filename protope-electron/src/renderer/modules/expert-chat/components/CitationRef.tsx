import { useRef, useState } from 'react'
import type { ChatSearchSource } from '@shared/types/ai'
import { CitationSourcePopover } from './CitationSourcePopover'

interface CitationRefProps {
  index: number
  source?: ChatSearchSource | null
}

export function CitationRef({ index, source }: CitationRefProps) {
  const anchorRef = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const hideTimerRef = useRef<number | null>(null)

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }

  const showPopover = () => {
    clearHideTimer()
    setOpen(true)
  }

  const scheduleHide = () => {
    clearHideTimer()
    hideTimerRef.current = window.setTimeout(() => setOpen(false), 120)
  }

  return (
    <>
      <span
        ref={anchorRef}
        onMouseEnter={showPopover}
        onMouseLeave={scheduleHide}
        onFocus={showPopover}
        onBlur={scheduleHide}
        tabIndex={0}
        role="button"
        aria-label={`引用来源 ${index}`}
        className="inline-flex items-center mx-0.5 px-1 py-0 rounded text-[11px] font-semibold leading-none
                   text-citation bg-citation-muted cursor-default align-baseline"
      >
        [{index}]
      </span>
      <CitationSourcePopover
        anchorRef={anchorRef}
        open={open}
        source={source ?? null}
        index={index}
      />
    </>
  )
}
