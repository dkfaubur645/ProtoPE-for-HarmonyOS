import { useEffect } from 'react'
import { SHORTCUT_IDS, SHORTCUT_DEFINITIONS } from '@shared/shortcuts/defaults'
import { eventToAccelerator, formatAcceleratorDisplay } from '@shared/shortcuts/utils'
import { useShortcutStore } from '@renderer/stores/useShortcutStore'
import { usePlatform } from '@renderer/hooks/usePlatform'
import { useAppStore } from '@renderer/stores/useAppStore'

export function ShortcutSettings() {
  const shortcuts = useShortcutStore((s) => s.shortcuts)
  const recordingId = useShortcutStore((s) => s.recordingId)
  const setShortcut = useShortcutStore((s) => s.setShortcut)
  const resetShortcut = useShortcutStore((s) => s.resetShortcut)
  const resetAllShortcuts = useShortcutStore((s) => s.resetAllShortcuts)
  const startRecording = useShortcutStore((s) => s.startRecording)
  const stopRecording = useShortcutStore((s) => s.stopRecording)
  const findConflict = useShortcutStore((s) => s.findConflict)
  const setDemoToast = useAppStore((s) => s.setDemoToast)
  const { isMac } = usePlatform()

  useEffect(() => {
    if (!recordingId) return

    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopPropagation()

      if (event.key === 'Escape') {
        stopRecording()
        return
      }

      if (event.key === 'Backspace' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        setShortcut(recordingId, '')
        stopRecording()
        return
      }

      const accelerator = eventToAccelerator(event)
      const conflict = findConflict(accelerator, recordingId)
      if (conflict) {
        setDemoToast({
          id: String(Date.now()),
          title: '快捷键冲突',
          message: `「${SHORTCUT_DEFINITIONS[conflict].label}」已使用相同快捷键`
        })
        setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
        return
      }

      setShortcut(recordingId, accelerator)
      stopRecording()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [recordingId, setShortcut, stopRecording, findConflict, setDemoToast])

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-foreground">快捷键</h3>
        <button
          type="button"
          onClick={resetAllShortcuts}
          className="text-[11px] text-foreground-muted hover:text-foreground transition-colors"
        >
          恢复默认
        </button>
      </div>

      <div className="rounded-xl border border-border-subtle overflow-hidden divide-y divide-border-subtle">
        {SHORTCUT_IDS.map((id) => {
          const { label, description } = SHORTCUT_DEFINITIONS[id]
          const accelerator = shortcuts[id]
          const isRecording = recordingId === id

          return (
            <div key={id} className="flex items-center gap-3 px-3 py-2.5 bg-surface-elevated/40">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground">{label}</p>
                <p className="text-[11px] text-foreground-subtle mt-0.5">{description}</p>
              </div>

              <button
                type="button"
                onClick={() => startRecording(id)}
                className={`
                  min-w-[112px] px-2.5 py-1.5 rounded-lg border text-xs font-mono text-center
                  transition-colors
                  ${isRecording
                    ? 'border-accent bg-accent-muted text-foreground'
                    : 'border-border bg-surface hover:bg-surface-elevated text-foreground-muted'}
                `}
              >
                {isRecording ? '按下快捷键…' : formatAcceleratorDisplay(accelerator, isMac)}
              </button>

              <button
                type="button"
                onClick={() => resetShortcut(id)}
                className="text-[11px] text-foreground-subtle hover:text-foreground transition-colors shrink-0"
                title="恢复默认"
              >
                重置
              </button>
            </div>
          )
        })}
      </div>

      <p className="text-[11px] text-foreground-subtle mt-2 leading-relaxed">
        点击快捷键栏后按下组合键即可修改；按 Esc 取消，按 Backspace 可清除。
      </p>
    </section>
  )
}
