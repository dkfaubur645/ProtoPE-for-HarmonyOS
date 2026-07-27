import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'

type HelpSectionId = 'tools' | 'view' | 'editor'

type HelpShortcut = {
  action: string
  keys: string[]
}

const HELP_SECTIONS: Array<{ id: HelpSectionId; label: string; icon: string; shortcuts: HelpShortcut[] }> = [
  {
    id: 'tools',
    label: '工具',
    icon: '✦',
    shortcuts: [
      { action: '选择工具', keys: ['V', '1'] },
      { action: '矩形', keys: ['R', '2'] },
      { action: '菱形', keys: ['D', '3'] },
      { action: '椭圆', keys: ['O', '4'] },
      { action: '箭头', keys: ['A', '5'] },
      { action: '线条', keys: ['L', '6'] },
      { action: '自由绘制', keys: ['P', '7'] },
      { action: '文本', keys: ['T', '8'] },
      { action: '橡皮擦', keys: ['E'] },
      { action: '抓手工具', keys: ['H'] }
    ]
  },
  {
    id: 'view',
    label: '视图',
    icon: '◐',
    shortcuts: [
      { action: '放大', keys: ['⌘ + +', 'Ctrl + +'] },
      { action: '缩小', keys: ['⌘ + -', 'Ctrl + -'] },
      { action: '重置缩放', keys: ['⌘ + 0', 'Ctrl + 0'] },
      { action: '适应全部内容', keys: ['Shift + 1'] },
      { action: '适应选中内容', keys: ['Shift + 2'] },
      { action: '搜索画布文字', keys: ['⌘ + F', 'Ctrl + F'] },
      { action: '临时平移画布', keys: ['Space + 拖拽'] }
    ]
  },
  {
    id: 'editor',
    label: '编辑器',
    icon: '⚙',
    shortcuts: [
      { action: '撤销', keys: ['⌘ + Z', 'Ctrl + Z'] },
      { action: '重做', keys: ['⌘ + Shift + Z', 'Ctrl + Shift + Z'] },
      { action: '复制', keys: ['⌘ + C', 'Ctrl + C'] },
      { action: '粘贴', keys: ['⌘ + V', 'Ctrl + V'] },
      { action: '全选', keys: ['⌘ + A', 'Ctrl + A'] },
      { action: '删除选中对象', keys: ['Delete', 'Backspace'] },
      { action: '组合', keys: ['⌘ + G', 'Ctrl + G'] },
      { action: '取消组合', keys: ['⌘ + Shift + G', 'Ctrl + Shift + G'] }
    ]
  }
]

interface DiagramHelpModalProps {
  open: boolean
  onClose: () => void
}

export function DiagramHelpModal({ open, onClose }: DiagramHelpModalProps) {
  const [activeSection, setActiveSection] = useState<HelpSectionId>('tools')
  const modalRef = useRef<HTMLDivElement>(null)
  const active = HELP_SECTIONS.find((section) => section.id === activeSection) ?? HELP_SECTIONS[0]

  const handleDismiss = useCallback(() => {
    onClose()
  }, [onClose])

  useDismissOnOutsideInteract(modalRef, handleDismiss, { enabled: open })

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[260] flex items-center justify-center p-6"
        >
          <button
            type="button"
            aria-label="关闭快捷键帮助"
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative flex h-[min(640px,85vh)] w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-panel"
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onWheel={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <aside className="flex w-52 shrink-0 flex-col overflow-hidden rounded-l-2xl border-r border-border-subtle bg-surface">
              <div className="border-b border-border-subtle px-4 py-4">
                <h1 className="text-sm font-semibold text-foreground">图表快捷键</h1>
              </div>
              <nav className="flex-1 space-y-0.5 p-2">
                {HELP_SECTIONS.map((section) => {
                  const isActive = activeSection === section.id
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => setActiveSection(section.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${isActive ? 'bg-accent-muted font-medium text-foreground' : 'text-foreground-muted hover:bg-border-subtle hover:text-foreground'}`}
                    >
                      <span className="text-xs opacity-70">{section.icon}</span>
                      {section.label}
                    </button>
                  )
                })}
              </nav>
            </aside>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-end border-b border-border-subtle px-4 py-3">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-lg leading-none text-foreground-muted transition-colors hover:bg-border-subtle hover:text-foreground"
                >
                  ×
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={active.id}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.15 }}
                    className="grid gap-2"
                  >
                    {active.shortcuts.map((shortcut) => (
                      <div
                        key={`${active.id}-${shortcut.action}`}
                        className="flex items-center justify-between gap-4 rounded-xl border border-border-subtle bg-surface px-3 py-2.5"
                      >
                        <span className="text-xs font-medium text-foreground">{shortcut.action}</span>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {shortcut.keys.map((key) => (
                            <kbd
                              key={key}
                              className="rounded-md border border-border bg-border-subtle px-1.5 py-0.5 text-[10px] font-medium text-foreground-muted"
                            >
                              {key}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
