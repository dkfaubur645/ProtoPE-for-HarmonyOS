import { useEffect, type RefObject } from 'react'

interface UseDismissOptions {
  /**
   * Whether the listener is currently active. When false the hook is a no-op,
   * which is convenient for floating elements whose visibility is conditional.
   * Defaults to `true`.
   */
  enabled?: boolean
  /**
   * When true, also dismiss when the user presses Escape. Defaults to `true`.
   */
  closeOnEscape?: boolean
  /**
   * When true, also dismiss on right-click outside (contextmenu). Defaults to `true`
   * so that right-clicking the canvas or another part of the UI hides the bubble.
   */
  closeOnContextMenu?: boolean
  /**
   * Optional list of additional refs/elements that should be treated as "inside"
   * the floating element (e.g. the trigger button). Clicks on these elements
   * will NOT dismiss the floating element.
   */
  ignore?: Array<RefObject<HTMLElement | null> | HTMLElement | null | undefined>
}

/**
 * Shared dismissal behaviour for floating UI (bubbles / popovers / menus).
 *
 * Closes the floating element when:
 *   - the user mouse-downs outside it (captured pre-React so it always wins),
 *   - the user presses Escape (unless the active element is an editable input),
 *   - the user opens a context menu outside it.
 *
 * IMPORTANT: events that originate from inside cross-origin iframes never leak
 * to the host document, so floating elements stacked above an iframe will not
 * close when the user clicks *inside* that iframe. This is a browser sandbox
 * constraint, not a bug in this hook.
 */
export function useDismissOnOutsideInteract(
  ref: RefObject<HTMLElement | null>,
  onDismiss: () => void,
  options: UseDismissOptions = {}
): void {
  const {
    enabled = true,
    closeOnEscape = true,
    closeOnContextMenu = true,
    ignore
  } = options

  useEffect(() => {
    if (!enabled) return

    const ignoreList = ignore ?? []

    const isInside = (target: Node | null): boolean => {
      if (!target) return false
      const root = ref.current
      if (root && root.contains(target)) return true
      for (const entry of ignoreList) {
        if (!entry) continue
        const node = entry instanceof HTMLElement ? entry : entry.current
        if (node && node.contains(target)) return true
      }
      return false
    }

    const onPointer = (event: MouseEvent) => {
      // Left button only — let middle/right click fall through to contextmenu
      // handler below so a right-click on the bubble itself is preserved.
      if (event.type === 'mousedown' && event.button !== 0) return
      if (isInside(event.target as Node | null)) return
      onDismiss()
    }

    const onKey = (event: KeyboardEvent) => {
      if (!closeOnEscape) return
      if (event.key !== 'Escape') return
      const active = document.activeElement as HTMLElement | null
      if (active && ref.current?.contains(active)) {
        const tag = active.tagName.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || active.isContentEditable) return
      }
      onDismiss()
    }

    const onCtx = (event: MouseEvent) => {
      if (isInside(event.target as Node | null)) return
      onDismiss()
    }

    const onBlur = () => {
      // When the user clicks inside an iframe (same-origin or cross-origin),
      // the host window loses focus and `document.activeElement` becomes the
      // iframe element itself. Mousedown events from inside that iframe never
      // reach the parent document, so this is our only reliable signal.
      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null
        if (!active || active.tagName !== 'IFRAME') return
        if (isInside(active)) return
        onDismiss()
      }, 0)
    }

    // Defer attaching the pointer listener by one tick so the same click that
    // opened the floating element is not immediately caught as "outside".
    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', onPointer, true)
      if (closeOnContextMenu) window.addEventListener('contextmenu', onCtx, true)
      window.addEventListener('blur', onBlur)
    }, 0)
    if (closeOnEscape) window.addEventListener('keydown', onKey)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousedown', onPointer, true)
      window.removeEventListener('contextmenu', onCtx, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', onBlur)
    }
  }, [enabled, closeOnEscape, closeOnContextMenu, ref, onDismiss, ignore])
}
