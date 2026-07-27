import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cardHoverVariants } from '@renderer/lib/motion'

interface ActionCardProps {
  icon: ReactNode
  title: string
  description: string
  onClick: () => void
  delay?: number
}

export function ActionCard({ icon, title, description, onClick, delay = 0 }: ActionCardProps) {
  return (
    <motion.button
      type="button"
      variants={cardHoverVariants}
      initial="rest"
      whileHover="hover"
      whileTap="tap"
      onClick={onClick}
      custom={delay}
      className="group w-full text-left p-5 rounded-2xl
                 glass border border-border/60
                 shadow-soft hover:shadow-medium
                 hover:border-accent/30
                 transition-colors duration-300
                 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <div className="flex flex-col items-start gap-4">
        <motion.div
          className="flex items-center justify-center w-11 h-11 rounded-xl
                     bg-accent-muted border border-accent/20
                     group-hover:bg-accent/20 transition-colors duration-300"
          whileHover={{ scale: 1.08 }}
          transition={{ type: 'spring', stiffness: 400, damping: 22 }}
        >
          {icon}
        </motion.div>
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-1">{title}</h3>
          <p className="text-xs text-foreground-muted leading-relaxed">{description}</p>
        </div>
      </div>
    </motion.button>
  )
}
