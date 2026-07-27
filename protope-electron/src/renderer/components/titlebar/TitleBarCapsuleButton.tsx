import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { titleBarIconSpring } from '@renderer/lib/motion'

interface TitleBarCapsuleButtonProps {
  label: string
  icon?: ReactNode
  onClick?: () => void
}

export function TitleBarCapsuleButton({ label, icon, onClick }: TitleBarCapsuleButtonProps) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      initial={false}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      transition={titleBarIconSpring}
      className="no-drag flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium leading-none
                 text-foreground-muted border border-border/50 bg-border-subtle/80
                 hover:text-foreground hover:bg-surface-elevated transition-colors duration-200
                 select-none shrink-0"
    >
      {icon ? <span className="flex items-center justify-center shrink-0">{icon}</span> : null}
      <span>{label}</span>
    </motion.button>
  )
}
