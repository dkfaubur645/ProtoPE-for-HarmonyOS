import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

interface IconButtonProps {
  icon: ReactNode
  label: string
  onClick?: () => void
  active?: boolean
  className?: string
}

export function IconButton({ icon, label, onClick, active, className = '' }: IconButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      transition={{ duration: 0.12 }}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`
        no-drag flex items-center justify-center
        w-7 h-7 rounded-lg
        text-foreground-muted hover:text-foreground
        transition-colors duration-200
        ${active ? 'bg-accent-muted text-accent' : 'hover:bg-border-subtle'}
        ${className}
      `}
    >
      {icon}
    </motion.button>
  )
}
