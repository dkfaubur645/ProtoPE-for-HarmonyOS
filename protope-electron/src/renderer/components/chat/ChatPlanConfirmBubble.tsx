import { useCallback, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ChatMessage } from '@shared/types/ai'
import { useChatStore } from '@renderer/stores/useChatStore'

interface ChatPlanConfirmBubbleProps {
  message: ChatMessage
  /** 用户点击"确认开始生成"后触发，由父组件发起第二轮请求 */
  onConfirm?: (message: ChatMessage) => void
}

export function ChatPlanConfirmBubble({ message, onConfirm }: ChatPlanConfirmBubbleProps) {
  const planConfirm = message.planConfirm
  const updatePlanConfirmStatus = useChatStore((s) => s.updatePlanConfirmStatus)
  const setInput = useChatStore((s) => s.setInput)
  const isStreaming = useChatStore((s) => s.isStreaming)

  const status = planConfirm?.status ?? 'pending'
  const requirements = useMemo(() => planConfirm?.requirements ?? [], [planConfirm?.requirements])
  const plan = useMemo(() => planConfirm?.plan ?? [], [planConfirm?.plan])

  const isPending = status === 'pending'
  const isCancelled = status === 'cancelled'
  const isConfirmed = status === 'confirmed'

  // Pending shows the full bubble with action buttons; confirmed/cancelled
  // collapse into a single compact line by default and can be expanded.
  const [expanded, setExpanded] = useState(false)
  const showFullDetail = isPending || expanded

  const handleConfirm = useCallback(() => {
    if (!planConfirm) return
    if (status !== 'pending') return
    if (isStreaming) return
    onConfirm?.(message)
  }, [planConfirm, status, isStreaming, onConfirm, message])

  const handleEdit = useCallback(() => {
    if (status !== 'pending') return
    updatePlanConfirmStatus(message.id, 'cancelled')
    if (planConfirm?.originalUserMessage) {
      setInput(planConfirm.originalUserMessage)
    }
  }, [status, updatePlanConfirmStatus, message.id, planConfirm, setInput])

  if (!planConfirm) return null

  if (!isPending) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex justify-start"
      >
        <div
          className={`
            max-w-[92%] rounded-2xl rounded-bl-md border bg-surface-elevated/80 text-[12px]
            ${isCancelled ? 'opacity-70 border-border-subtle' : 'border-accent/30'}
          `}
        >
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="w-full flex items-center gap-2 px-3 py-2 text-left
                       hover:bg-border-subtle/40 rounded-2xl rounded-bl-md transition-colors"
            aria-expanded={expanded}
          >
            <span
              className={`
                shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-medium
                ${isConfirmed
                  ? 'bg-accent-muted text-accent'
                  : 'bg-foreground-subtle/15 text-foreground-muted'}
              `}
            >
              {isConfirmed ? '计划已确认' : '计划已取消'}
            </span>
            <span className="flex-1 min-w-0 truncate text-foreground-muted">
              {requirements.length} 项需求 · {plan.length} 个任务
            </span>
            <span
              className={`
                shrink-0 text-foreground-subtle text-[10px] transition-transform duration-200
                ${expanded ? 'rotate-180' : ''}
              `}
              aria-hidden
            >
              ▾
            </span>
          </button>

          <AnimatePresence initial={false}>
            {showFullDetail ? (
              <motion.div
                key="detail"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden border-t border-border-subtle/60"
              >
                <PlanDetailSections requirements={requirements} plan={plan} />
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </motion.div>
    )
  }

  const disabled = !isPending || isStreaming

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="flex justify-start"
    >
      <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-accent/40 bg-surface-elevated/80 text-[12px]">
        <div className="px-3 py-2.5 border-b border-border-subtle/60">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-mono shrink-0 text-accent">📋</span>
            <span className="flex-1 min-w-0 text-foreground font-medium">
              需求梳理与执行计划
            </span>
            <span className="text-[10px] shrink-0 text-accent">待确认</span>
          </div>
          <p className="text-[11px] text-foreground-muted leading-relaxed">
            模型已梳理你的需求并生成执行计划，请确认后再开始生成代码。
          </p>
        </div>

        <PlanDetailSections requirements={requirements} plan={plan} />

        <div className="px-3 py-2 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={handleEdit}
            className="px-2.5 py-1 rounded-md text-[11px] text-foreground-muted
                       border border-border-subtle hover:border-border hover:text-foreground
                       transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            修改需求
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={handleConfirm}
            className="px-3 py-1 rounded-md text-[11px] text-accent-foreground bg-accent
                       hover:bg-accent/90 transition-colors
                       disabled:opacity-40 disabled:cursor-not-allowed"
          >
            确认开始生成
          </button>
        </div>
      </div>
    </motion.div>
  )
}

interface PlanDetailSectionsProps {
  requirements: string[]
  plan: Array<{ label: string; files?: string[] }>
}

function PlanDetailSections({ requirements, plan }: PlanDetailSectionsProps) {
  return (
    <>
      {requirements.length > 0 ? (
        <div className="px-3 py-2 border-b border-border-subtle/40">
          <div className="text-[10px] uppercase tracking-wide text-foreground-subtle mb-1.5">
            理解的需求
          </div>
          <ul className="space-y-1">
            {requirements.map((req, idx) => (
              <li key={`req-${idx}`} className="flex items-start gap-2">
                <span className="text-[10px] font-mono shrink-0 mt-0.5 text-foreground-subtle">
                  {idx + 1}.
                </span>
                <span className="flex-1 min-w-0 text-foreground leading-relaxed">{req}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {plan.length > 0 ? (
        <div className="px-3 py-2">
          <div className="text-[10px] uppercase tracking-wide text-foreground-subtle mb-1.5">
            执行计划（{plan.length}）
          </div>
          <ul className="space-y-1">
            {plan.map((task, idx) => (
              <li key={`task-${idx}`} className="flex items-start gap-2">
                <span className="text-[10px] font-mono shrink-0 mt-0.5 text-accent">
                  {idx + 1}.
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-foreground leading-relaxed">{task.label}</div>
                  {task.files && task.files.length > 0 ? (
                    <div className="text-[10px] text-foreground-subtle mt-0.5">
                      {task.files.join(' · ')}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  )
}
