import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

/**
 * 判断键盘事件是否处于输入法 (IME) 组词阶段。
 * 在拼音 / 日文 / 韩文等输入法候选窗激活时，回车键用于确认候选词，
 * 不应被业务逻辑当作 "提交/发送"。
 *
 * 同时兼容部分浏览器在 IME 期间 keydown 上报 keyCode === 229 的行为。
 */
export function isImeComposing(
  event: ReactKeyboardEvent | KeyboardEvent
): boolean {
  const native: KeyboardEvent =
    'nativeEvent' in event ? (event as ReactKeyboardEvent).nativeEvent : event
  if (native.isComposing) return true
  if ((native as KeyboardEvent & { keyCode?: number }).keyCode === 229) return true
  return false
}
