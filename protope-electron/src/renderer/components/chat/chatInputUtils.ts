export const FULLSCREEN_INPUT_LINE_THRESHOLD = 5
export const INPUT_MAX_VISIBLE_LINES = 5
export const INPUT_MIN_HEIGHT_PX = 74
export const INPUT_FALLBACK_LINE_HEIGHT_PX = 21

export function countInputLines(value: string): number {
  if (!value) return 1
  return value.split('\n').length
}

export function shouldShowFullscreenInput(value: string): boolean {
  return countInputLines(value) > FULLSCREEN_INPUT_LINE_THRESHOLD
}

export function getInputLineHeight(element: HTMLTextAreaElement): number {
  const style = window.getComputedStyle(element)
  const lineHeight = Number.parseFloat(style.lineHeight)
  if (Number.isFinite(lineHeight) && lineHeight > 0) return lineHeight
  return INPUT_FALLBACK_LINE_HEIGHT_PX
}

export function getInputMaxHeight(element: HTMLTextAreaElement): number {
  return getInputLineHeight(element) * INPUT_MAX_VISIBLE_LINES
}

export function resizeChatTextarea(element: HTMLTextAreaElement): void {
  element.style.height = '0px'
  const maxHeight = getInputMaxHeight(element)
  const scrollHeight = element.scrollHeight
  const nextHeight = Math.max(Math.min(scrollHeight, maxHeight), INPUT_MIN_HEIGHT_PX)
  element.style.height = `${nextHeight}px`
  element.style.overflowY = scrollHeight > maxHeight ? 'auto' : 'hidden'
}
