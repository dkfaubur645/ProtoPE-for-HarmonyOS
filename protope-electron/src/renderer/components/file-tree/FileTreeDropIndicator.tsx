import { motion } from 'framer-motion'
import type { DropPosition } from '@shared/types/file-tree'

interface FileTreeDropIndicatorProps {
  position: DropPosition
  isFolder: boolean
}

export function FileTreeDropIndicator({ position, isFolder }: FileTreeDropIndicatorProps) {
  if (position === 'inside' && isFolder) {
    return (
      <motion.div
        layoutId="drop-inside"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 rounded-md bg-accent/12 border border-accent/40 pointer-events-none"
      />
    )
  }

  return (
    <motion.div
      layoutId={`drop-${position}`}
      initial={{ scaleX: 0, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      exit={{ scaleX: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
      className={`
        absolute left-2 right-2 h-0.5 bg-accent rounded-full pointer-events-none
        ${position === 'before' ? 'top-0' : 'bottom-0'}
      `}
    />
  )
}
