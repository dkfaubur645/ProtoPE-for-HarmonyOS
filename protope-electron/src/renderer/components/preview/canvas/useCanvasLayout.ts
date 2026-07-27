import { useMemo } from 'react'
import type { CanvasHtmlInfo } from '@renderer/services/preview/collectProjectHtmlFiles'
import {
  CANVAS_CARD_GAP,
  CANVAS_CARD_HEIGHT,
  CANVAS_CARD_TITLE_HEIGHT,
  CANVAS_CARD_WIDTH
} from './canvasConstants'

export interface CanvasCardLayout {
  info: CanvasHtmlInfo
  /** Top-left X in canvas units (0 = canvas origin). */
  x: number
  /** Top-left Y in canvas units (includes the title strip on top). */
  y: number
  width: number
  height: number
  /** Y offset where the iframe / placeholder starts (= title height). */
  bodyOffsetY: number
}

export interface CanvasLayoutResult {
  cards: CanvasCardLayout[]
  /** Total laid-out canvas width in canvas units. */
  totalWidth: number
  /** Total laid-out canvas height in canvas units. */
  totalHeight: number
  /** Computed grid column count. */
  columns: number
}

/**
 * Simple square-ish grid layout. Each card spans CARD_WIDTH x (TITLE + CARD_HEIGHT)
 * with CARD_GAP between them. Columns derived from sqrt(N) for an even canvas.
 */
export function useCanvasLayout(infos: CanvasHtmlInfo[]): CanvasLayoutResult {
  return useMemo(() => {
    if (infos.length === 0) {
      return { cards: [], totalWidth: 0, totalHeight: 0, columns: 0 }
    }

    const columns = Math.max(1, Math.ceil(Math.sqrt(infos.length)))
    const rows = Math.ceil(infos.length / columns)
    const cardOuterWidth = CANVAS_CARD_WIDTH
    const cardOuterHeight = CANVAS_CARD_HEIGHT + CANVAS_CARD_TITLE_HEIGHT

    const cards: CanvasCardLayout[] = infos.map((info, index) => {
      const col = index % columns
      const row = Math.floor(index / columns)
      return {
        info,
        x: col * (cardOuterWidth + CANVAS_CARD_GAP),
        y: row * (cardOuterHeight + CANVAS_CARD_GAP),
        width: cardOuterWidth,
        height: cardOuterHeight,
        bodyOffsetY: CANVAS_CARD_TITLE_HEIGHT
      }
    })

    const totalWidth = columns * cardOuterWidth + (columns - 1) * CANVAS_CARD_GAP
    const totalHeight = rows * cardOuterHeight + (rows - 1) * CANVAS_CARD_GAP
    return { cards, totalWidth, totalHeight, columns }
  }, [infos])
}
