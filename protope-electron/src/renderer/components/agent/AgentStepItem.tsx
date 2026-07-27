import { motion } from 'framer-motion'
import type { AgentStep } from '@shared/types/ai'

interface AgentStepItemProps {
  step: AgentStep
  index: number
}

const statusIcons: Record<AgentStep['status'], string> = {
  pending: '○',
  running: '◉',
  completed: '✓',
  failed: '✕'
}

const statusColors: Record<AgentStep['status'], string> = {
  pending: 'text-foreground-subtle',
  running: 'text-accent',
  completed: 'text-success',
  failed: 'text-danger'
}

export function AgentStepItem({ step, index }: AgentStepItemProps) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.08, duration: 0.25 }}
      className="flex gap-3 p-3 rounded-xl border border-border-subtle bg-surface-elevated"
    >
      <span className={`text-sm font-mono shrink-0 ${statusColors[step.status]}`}>
        {statusIcons[step.status]}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{step.label}</p>
        {step.output ? (
          <p className="text-xs text-foreground-muted mt-1">{step.output}</p>
        ) : null}
        {step.error ? (
          <p className="text-xs text-danger mt-1">{step.error}</p>
        ) : null}
      </div>
    </motion.div>
  )
}
