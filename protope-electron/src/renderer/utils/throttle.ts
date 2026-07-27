/** Throttle — at most once per `ms`, trailing edge fires the last call. */
export function throttle<T extends (...args: unknown[]) => void>(
  fn: T,
  ms: number
): T & { cancel: () => void } {
  let lastRun = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  const invoke = (args: Parameters<T>) => {
    lastRun = Date.now()
    fn(...args)
  }

  const throttled = ((...args: Parameters<T>) => {
    const now = Date.now()
    const remaining = ms - (now - lastRun)

    if (remaining <= 0) {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      invoke(args)
      return
    }

    if (!timer) {
      timer = setTimeout(() => {
        timer = null
        invoke(args)
      }, remaining)
    }
  }) as T & { cancel: () => void }

  throttled.cancel = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  return throttled
}
