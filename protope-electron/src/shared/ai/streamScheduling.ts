/**
 * 自适应流式写盘调度
 *
 * 目标：让用户尽快看到首块预览，但不要每个 token 都触发写盘。
 *
 * 策略：
 * 1) 首次有完整 </file> 闭合 → 立即 flush（0ms）
 * 2) 后续小批量增量 → SHORT 防抖（250ms）
 * 3) 大文件（最近一次 flush 字符数 > LARGE_FILE_THRESHOLD）→ LONG 防抖（800ms）
 * 4) 流结束触发的 final flush 永远立即执行
 */

export const APPLY_IMMEDIATE_MS = 0
export const APPLY_SHORT_MS = 250
export const APPLY_LONG_MS = 800
export const LARGE_FILE_THRESHOLD = 20000

export interface ScheduleContext {
  /** 当前 buffer 中已闭合的文件数（含 </file>） */
  closedFileCount: number
  /** 上一次 flush 后到现在的累计新增字符数 */
  bufferDeltaChars: number
  /** 最近一次 flush 中最大文件字符数（用于判断"大文件"） */
  lastFlushMaxFileSize: number
  /** 是否已经至少 flush 过一次 */
  hasFlushedOnce: boolean
}

export function pickApplyDelay(ctx: ScheduleContext): number {
  if (!ctx.hasFlushedOnce && ctx.closedFileCount >= 1) {
    return APPLY_IMMEDIATE_MS
  }

  if (ctx.lastFlushMaxFileSize >= LARGE_FILE_THRESHOLD) {
    return APPLY_LONG_MS
  }

  return APPLY_SHORT_MS
}

export function countClosedFileTags(buffer: string): number {
  const matches = buffer.match(/<\/file>/gi)
  return matches ? matches.length : 0
}

/**
 * 内容快速 diff：长度相同且末尾 200 字符相同就认为未变。
 * 避免对长 HTML 反复跑完整字符串比较。
 */
export function isLikelyUnchanged(prev: string, next: string): boolean {
  if (prev.length !== next.length) return false
  if (prev === next) return true
  const tail = 200
  if (prev.length < tail) return prev === next
  return prev.slice(-tail) === next.slice(-tail) && prev.slice(0, tail) === next.slice(0, tail)
}
