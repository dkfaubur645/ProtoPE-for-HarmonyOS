import type { CSSProperties } from 'react'

interface StartupIconProps {
  src: string
  className?: string
}

export function StartupIcon({ src, className }: StartupIconProps) {
  const style = {
    WebkitMask: `url("${src}") center / contain no-repeat`,
    mask: `url("${src}") center / contain no-repeat`
  } satisfies CSSProperties

  return (
    <span
      aria-hidden="true"
      className={`inline-block h-5 w-5 shrink-0 bg-current ${className ?? ''}`}
      style={style}
    />
  )
}
