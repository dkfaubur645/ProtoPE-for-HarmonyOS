import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CANVAS_MAX_SCALE,
  CANVAS_MIN_SCALE,
  CANVAS_WHEEL_ZOOM_SENSITIVITY,
  CANVAS_ZOOM_ANIM_MS,
  CANVAS_ZOOM_STEP
} from './canvasConstants'

export interface CanvasTransform {
  x: number
  y: number
  scale: number
}

export interface UseCanvasTransformOptions {
  viewportRef: React.RefObject<HTMLElement | null>
  contentWidth: number
  contentHeight: number
  initial?: Partial<CanvasTransform>
}

export interface UseCanvasTransformResult {
  transform: CanvasTransform
  isDragging: boolean
  isZooming: boolean
  setTransform: (t: CanvasTransform) => void
  /** Zoom by an absolute multiplier with optional eased animation. */
  zoomBy: (
    factor: number,
    originClientX?: number,
    originClientY?: number,
    options?: { animated?: boolean }
  ) => void
  /** Apply a relative wheel delta — exponential zoom with damping. */
  zoomByWheel: (deltaY: number, originClientX: number, originClientY: number) => void
  resetView: () => void
  fitToScreen: (padding?: number) => void
  /** Animate so a specific canvas-space rect fits comfortably in the viewport. */
  focusRect: (
    rect: { x: number; y: number; width: number; height: number },
    options?: { padding?: number; maxScale?: number; animated?: boolean }
  ) => void
  bind: {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => void
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => void
  }
}

const DEFAULT_TRANSFORM: CanvasTransform = { x: 0, y: 0, scale: 1 }

function clampScale(scale: number): number {
  if (scale < CANVAS_MIN_SCALE) return CANVAS_MIN_SCALE
  if (scale > CANVAS_MAX_SCALE) return CANVAS_MAX_SCALE
  return scale
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

export function useCanvasTransform({
  viewportRef,
  contentWidth,
  contentHeight,
  initial
}: UseCanvasTransformOptions): UseCanvasTransformResult {
  const [transform, setTransformState] = useState<CanvasTransform>({
    ...DEFAULT_TRANSFORM,
    ...initial
  })
  const transformRef = useRef(transform)
  useEffect(() => {
    transformRef.current = transform
  }, [transform])

  const [isDragging, setIsDragging] = useState(false)
  const [isZooming, setIsZooming] = useState(false)
  const zoomEndTimerRef = useRef<number | null>(null)
  const animRafRef = useRef<number | null>(null)

  const dragStateRef = useRef<{
    pointerId: number
    startClientX: number
    startClientY: number
    startTx: number
    startTy: number
  } | null>(null)

  const cancelAnim = useCallback(() => {
    if (animRafRef.current != null) {
      window.cancelAnimationFrame(animRafRef.current)
      animRafRef.current = null
    }
  }, [])

  const writeTransform = useCallback((next: CanvasTransform) => {
    const clamped = { ...next, scale: clampScale(next.scale) }
    transformRef.current = clamped
    setTransformState(clamped)
  }, [])

  const applyTransform = useCallback(
    (next: CanvasTransform) => {
      cancelAnim()
      writeTransform(next)
    },
    [cancelAnim, writeTransform]
  )

  const markZooming = useCallback(() => {
    setIsZooming(true)
    if (zoomEndTimerRef.current != null) {
      window.clearTimeout(zoomEndTimerRef.current)
    }
    zoomEndTimerRef.current = window.setTimeout(() => {
      setIsZooming(false)
      zoomEndTimerRef.current = null
    }, 220)
  }, [])

  const animateTo = useCallback(
    (target: CanvasTransform, duration: number) => {
      cancelAnim()
      const start = { ...transformRef.current }
      const clampedTarget = { ...target, scale: clampScale(target.scale) }
      const startedAt = performance.now()

      const step = (now: number) => {
        const t = Math.min(1, (now - startedAt) / duration)
        const eased = easeOutCubic(t)
        writeTransform({
          x: start.x + (clampedTarget.x - start.x) * eased,
          y: start.y + (clampedTarget.y - start.y) * eased,
          scale: start.scale + (clampedTarget.scale - start.scale) * eased
        })
        if (t < 1) {
          animRafRef.current = window.requestAnimationFrame(step)
        } else {
          animRafRef.current = null
        }
      }

      animRafRef.current = window.requestAnimationFrame(step)
      markZooming()
    },
    [cancelAnim, markZooming, writeTransform]
  )

  const computeZoomTarget = useCallback(
    (nextScaleRaw: number, originClientX?: number, originClientY?: number) => {
      const viewport = viewportRef.current
      const current = transformRef.current
      const nextScale = clampScale(nextScaleRaw)
      if (nextScale === current.scale) return null

      let originX: number
      let originY: number
      if (viewport && originClientX != null && originClientY != null) {
        const rect = viewport.getBoundingClientRect()
        originX = originClientX - rect.left
        originY = originClientY - rect.top
      } else if (viewport) {
        const rect = viewport.getBoundingClientRect()
        originX = rect.width / 2
        originY = rect.height / 2
      } else {
        originX = 0
        originY = 0
      }

      const ratio = nextScale / current.scale
      return {
        x: originX - (originX - current.x) * ratio,
        y: originY - (originY - current.y) * ratio,
        scale: nextScale
      }
    },
    [viewportRef]
  )

  const zoomBy = useCallback(
    (
      factor: number,
      originClientX?: number,
      originClientY?: number,
      options?: { animated?: boolean }
    ) => {
      const target = computeZoomTarget(
        transformRef.current.scale * factor,
        originClientX,
        originClientY
      )
      if (!target) return
      if (options?.animated) {
        animateTo(target, CANVAS_ZOOM_ANIM_MS)
      } else {
        cancelAnim()
        writeTransform(target)
        markZooming()
      }
    },
    [animateTo, cancelAnim, computeZoomTarget, markZooming, writeTransform]
  )

  const zoomByWheel = useCallback(
    (deltaY: number, originClientX: number, originClientY: number) => {
      const factor = Math.exp(-deltaY * CANVAS_WHEEL_ZOOM_SENSITIVITY)
      const target = computeZoomTarget(
        transformRef.current.scale * factor,
        originClientX,
        originClientY
      )
      if (!target) return
      cancelAnim()
      writeTransform(target)
      markZooming()
    },
    [cancelAnim, computeZoomTarget, markZooming, writeTransform]
  )

  const fitToScreen = useCallback(
    (padding = 64) => {
      const viewport = viewportRef.current
      if (!viewport || contentWidth <= 0 || contentHeight <= 0) {
        applyTransform(DEFAULT_TRANSFORM)
        return
      }
      const rect = viewport.getBoundingClientRect()
      const availW = Math.max(1, rect.width - padding * 2)
      const availH = Math.max(1, rect.height - padding * 2)
      const scale = clampScale(Math.min(availW / contentWidth, availH / contentHeight, 1))
      const x = (rect.width - contentWidth * scale) / 2
      const y = (rect.height - contentHeight * scale) / 2
      animateTo({ x, y, scale }, CANVAS_ZOOM_ANIM_MS)
    },
    [animateTo, applyTransform, contentHeight, contentWidth, viewportRef]
  )

  const resetView = useCallback(() => {
    fitToScreen()
  }, [fitToScreen])

  const focusRect = useCallback(
    (
      rect: { x: number; y: number; width: number; height: number },
      options?: { padding?: number; maxScale?: number; animated?: boolean }
    ) => {
      const viewport = viewportRef.current
      if (!viewport || rect.width <= 0 || rect.height <= 0) return
      const padding = options?.padding ?? 48
      const maxScale = options?.maxScale ?? 1
      const animated = options?.animated ?? true
      const vRect = viewport.getBoundingClientRect()
      const availW = Math.max(1, vRect.width - padding * 2)
      const availH = Math.max(1, vRect.height - padding * 2)
      const scale = clampScale(
        Math.min(availW / rect.width, availH / rect.height, maxScale)
      )
      const x = (vRect.width - rect.width * scale) / 2 - rect.x * scale
      const y = (vRect.height - rect.height * scale) / 2 - rect.y * scale
      if (animated) {
        animateTo({ x, y, scale }, CANVAS_ZOOM_ANIM_MS)
      } else {
        applyTransform({ x, y, scale })
      }
    },
    [animateTo, applyTransform, viewportRef]
  )

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.button !== 1) return
    const target = e.target as HTMLElement | null
    const interactive = target?.closest('[data-canvas-no-pan="true"]')
    if (interactive) return

    cancelAnim()
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startTx: transformRef.current.x,
      startTy: transformRef.current.y
    }
    setIsDragging(true)
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId)
    } catch {
      /* noop */
    }
  }, [cancelAnim])

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const state = dragStateRef.current
      if (!state || state.pointerId !== e.pointerId) return
      const dx = e.clientX - state.startClientX
      const dy = e.clientY - state.startClientY
      writeTransform({
        x: state.startTx + dx,
        y: state.startTy + dy,
        scale: transformRef.current.scale
      })
    },
    [writeTransform]
  )

  const endDrag = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current
    if (!state || state.pointerId !== e.pointerId) return
    dragStateRef.current = null
    setIsDragging(false)
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId)
    } catch {
      /* noop */
    }
  }, [])

  useEffect(() => {
    return () => {
      if (zoomEndTimerRef.current != null) {
        window.clearTimeout(zoomEndTimerRef.current)
      }
      cancelAnim()
    }
  }, [cancelAnim])

  // Exposed helper to use the default zoom step (kept for backwards compat).
  void CANVAS_ZOOM_STEP

  return {
    transform,
    isDragging,
    isZooming,
    setTransform: applyTransform,
    zoomBy,
    zoomByWheel,
    resetView,
    fitToScreen,
    focusRect,
    bind: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerLeave: endDrag
    }
  }
}
