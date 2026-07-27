import { useEffect, useState } from 'react'
import { CANVAS_VIEWPORT_ROOT_MARGIN_PX } from './canvasConstants'

/**
 * Track whether a card element is currently within (or near) the viewport.
 * Used to decide when to mount/unmount the inner iframe.
 */
export function useCardVisibility(
  elementRef: React.RefObject<HTMLElement | null>,
  rootRef: React.RefObject<HTMLElement | null>
): boolean {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const target = elementRef.current
    const root = rootRef.current
    if (!target) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setVisible(entry.isIntersecting)
        }
      },
      {
        root: root ?? null,
        rootMargin: `${CANVAS_VIEWPORT_ROOT_MARGIN_PX}px`,
        threshold: 0
      }
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [elementRef, rootRef])

  return visible
}
