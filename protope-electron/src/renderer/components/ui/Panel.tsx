import { motion, AnimatePresence } from 'framer-motion'
import type { ReactNode } from 'react'

interface PanelProps {
  children: ReactNode
  title?: string
  actions?: ReactNode
  className?: string
}

export function Panel({ children, title, actions, className = '' }: PanelProps) {
  return (
    <div className={`flex flex-col h-full bg-surface-elevated ${className}`}>
      {title ? (
        <div className="flex items-center justify-between px-3 h-9 border-b border-border-subtle shrink-0">
          <span className="text-xs font-medium text-foreground-muted uppercase tracking-wider">
            {title}
          </span>
          {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
        </div>
      ) : null}
      <div className="flex-1 overflow-hidden">{children}</div>
    </div>
  )
}

interface CollapsiblePanelProps {
  visible: boolean
  width: number
  children: ReactNode
  side?: 'left' | 'right'
}

export function CollapsiblePanel({ visible, width, children, side = 'left' }: CollapsiblePanelProps) {
  return (
    <AnimatePresence initial={false}>
      {visible ? (
        <motion.div
          initial={{ width: 0, opacity: 0 }}
          animate={{ width, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
          className={`shrink-0 overflow-hidden border-${side === 'left' ? 'r' : 'l'} border-border-subtle`}
          style={{ width }}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
