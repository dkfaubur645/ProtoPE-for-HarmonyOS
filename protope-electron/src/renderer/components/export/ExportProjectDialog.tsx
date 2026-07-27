import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { ProtopeExportMode } from '@shared/types/protopePackage'

export interface ExportProjectConfirmPayload {
  mode: ProtopeExportMode
  templateName?: string
  templateDescription?: string
}

interface ExportProjectDialogProps {
  open: boolean
  exporting?: boolean
  progress?: number
  progressLabel?: string
  onConfirm: (payload: ExportProjectConfirmPayload) => void
  onCancel: () => void
}

const OPTIONS: Array<{
  mode: ProtopeExportMode
  title: string
  description: string
}> = [
  {
    mode: 'preview',
    title: '预览模式导出',
    description: '用于分享与验收。打开后直接进入预览模式，包含原型与需求明细，不含 AI 对话记录。'
  },
  {
    mode: 'edit',
    title: '编辑模式导出',
    description: '完整项目快照。可在 ProtoPE 中继续编辑原型、管理需求并使用 AI 对话。'
  },
  {
    mode: 'template',
    title: '导出为模板',
    description: '清空 AI 对话记录，并通过 AI 生成设计风格摘要，供后续基于模板继续生成原型。'
  }
]

export function ExportProjectDialog({
  open,
  exporting = false,
  progress = 0,
  progressLabel,
  onConfirm,
  onCancel
}: ExportProjectDialogProps) {
  const [mode, setMode] = useState<ProtopeExportMode>('preview')
  const [templateName, setTemplateName] = useState('')
  const [templateDescription, setTemplateDescription] = useState('')
  const [nameTouched, setNameTouched] = useState(false)

  const normalizedProgress = Math.max(0, Math.min(100, Math.round(progress)))
  const nameInvalid = mode === 'template' && nameTouched && templateName.trim().length === 0

  const handleConfirm = () => {
    if (exporting) return
    if (mode === 'template' && templateName.trim().length === 0) {
      setNameTouched(true)
      return
    }
    onConfirm({
      mode,
      templateName: templateName.trim() || undefined,
      templateDescription: templateDescription.trim() || undefined
    })
  }

  const handleCancel = () => {
    if (exporting) return
    onCancel()
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40"
          onMouseDown={handleCancel}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-[440px] rounded-xl border border-border bg-surface-elevated shadow-panel p-4"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-foreground mb-1">导出项目</h3>
            <p className="text-xs text-foreground-muted leading-relaxed mb-3">
              选择导出模式，将项目保存为 .protope 文件。
            </p>

            <div className="flex flex-col gap-2 mb-4">
              {OPTIONS.map((option) => {
                const selected = mode === option.mode
                return (
                  <button
                    key={option.mode}
                    type="button"
                    disabled={exporting}
                    onClick={() => setMode(option.mode)}
                    className={`text-left rounded-lg border px-3 py-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                      selected
                        ? 'border-accent bg-accent/10'
                        : 'border-border hover:border-border-strong hover:bg-surface'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-0.5">
                      <span
                        className={`w-3 h-3 rounded-full border-2 shrink-0 ${
                          selected ? 'border-accent bg-accent' : 'border-border'
                        }`}
                      />
                      <span className="text-xs font-medium text-foreground">{option.title}</span>
                    </div>
                    <p className="text-[11px] text-foreground-muted leading-relaxed pl-5">
                      {option.description}
                    </p>
                  </button>
                )
              })}
            </div>

            {mode === 'template' ? (
              <div className="mb-4 rounded-lg border border-border bg-surface p-3">
                <label className="block text-xs font-medium text-foreground mb-1">
                  模板名称 <span className="text-danger">*</span>
                </label>
                <input
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  onBlur={() => setNameTouched(true)}
                  disabled={exporting}
                  placeholder="请输入模板名称"
                  className={`w-full rounded-lg border bg-surface-elevated px-3 py-2 text-xs text-foreground outline-none transition-colors placeholder:text-foreground-subtle disabled:cursor-not-allowed disabled:opacity-70 ${
                    nameInvalid ? 'border-danger' : 'border-border focus:border-accent'
                  }`}
                />
                {nameInvalid ? (
                  <p className="mt-1 text-[11px] text-danger">模板名称不能为空</p>
                ) : null}

                <label className="block text-xs font-medium text-foreground mt-3 mb-1">
                  模板描述
                </label>
                <textarea
                  value={templateDescription}
                  onChange={(e) => setTemplateDescription(e.target.value)}
                  disabled={exporting}
                  placeholder="可选：说明模板适用场景、业务类型或设计特点"
                  rows={3}
                  className="w-full resize-none rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground outline-none transition-colors placeholder:text-foreground-subtle focus:border-accent disabled:cursor-not-allowed disabled:opacity-70"
                />
                <p className="mt-2 text-[11px] leading-relaxed text-foreground-muted">
                  导出时会先调用当前 AI 模型生成设计风格摘要，生成失败时不会继续导出模板。
                </p>
              </div>
            ) : null}

            {exporting ? (
              <div className="mb-4 rounded-lg border border-accent/25 bg-accent/10 p-3">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    {progressLabel || '正在导出模板…'}
                  </span>
                  <span className="tabular-nums text-accent">{normalizedProgress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-elevated">
                  <motion.div
                    className="h-full rounded-full bg-accent"
                    initial={false}
                    animate={{ width: `${normalizedProgress}%` }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                  />
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-foreground-muted">
                  进度完成后会自动弹出模板保存路径选择窗口。
                </p>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCancel}
                disabled={exporting}
                className="px-3 py-1.5 text-xs rounded-lg border border-border text-foreground-muted
                           hover:bg-surface hover:text-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={exporting}
                className="px-3 py-1.5 text-xs rounded-lg font-medium transition-colors shadow-soft
                           bg-accent text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {exporting ? '导出中…' : '导出'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
