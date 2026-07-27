import { useRef } from 'react'
import { motion } from 'framer-motion'
import { useAgentStore } from '@renderer/stores/useAgentStore'
import { useAI } from '@renderer/hooks/useAI'
import { AgentStepItem } from './AgentStepItem'
import { Button } from '@renderer/components/ui/Button'

export function AgentPanel() {
  const { steps, isRunning, prompt, setPrompt, resultMessage } = useAgentStore()
  const { runAgent } = useAI()
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const handleRun = async () => {
    if (!prompt.trim() || isRunning) return
    await runAgent(prompt.trim())
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {steps.length === 0 && !isRunning ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center h-full text-center px-4"
          >
            <div className="text-3xl mb-3 opacity-40">🤖</div>
            <h3 className="text-sm font-medium text-foreground-muted mb-1">Agent Workflow</h3>
            <p className="text-xs text-foreground-subtle">
              Multi-step AI pipeline: analyze → plan → generate → validate → apply
            </p>
          </motion.div>
        ) : (
          <>
            {steps.map((step, i) => (
              <AgentStepItem key={step.id} step={step} index={i} />
            ))}
            {isRunning ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-2 text-xs text-foreground-subtle px-2 py-2"
              >
                <span className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                Running agent pipeline...
              </motion.div>
            ) : null}
            {resultMessage ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 rounded-xl bg-accent-muted text-accent text-xs"
              >
                {resultMessage}
              </motion.div>
            ) : null}
          </>
        )}
      </div>

      <div className="p-3 border-t border-border-subtle space-y-2">
        <textarea
          ref={inputRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe what to build..."
          rows={2}
          className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-xl
                     text-foreground placeholder:text-foreground-subtle
                     outline-none focus:border-accent transition-colors resize-none"
        />
        <Button
          variant="primary"
          size="sm"
          onClick={handleRun}
          isLoading={isRunning}
          className="w-full"
        >
          Run Agent
        </Button>
      </div>
    </div>
  )
}
