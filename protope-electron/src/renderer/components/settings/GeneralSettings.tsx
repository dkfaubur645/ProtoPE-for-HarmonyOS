import { useThemeStore } from '@renderer/stores/useThemeStore'
import { useAppPreferencesStore, type FileExplorerDisplayMode } from '@renderer/stores/useAppPreferencesStore'
import { ShortcutSettings } from './ShortcutSettings'
import type { ThemePreference } from '@shared/types/settings'

const OPTIONS: Array<{ value: ThemePreference; label: string; desc: string }> = [
  { value: 'light', label: '浅色模式', desc: '明亮界面，适合日间使用' },
  { value: 'dark', label: '深色模式', desc: '暗色界面，减少视觉疲劳' },
  { value: 'system', label: '跟随系统', desc: '自动匹配操作系统外观' }
]

const FILE_EXPLORER_OPTIONS: Array<{ value: FileExplorerDisplayMode; label: string; desc: string }> = [
  { value: 'html-only', label: '仅显示 HTML 页面', desc: '资源管理器只展示原型 HTML 文件，隐藏样式 / 脚本 / 资源等支撑性文件' },
  { value: 'all', label: '显示全部文件', desc: '展示项目内所有文件，包括 CSS、JS、SVG、JSON、图片等' }
]

export function GeneralSettings() {
  const preference = useThemeStore((s) => s.preference)
  const setPreference = useThemeStore((s) => s.setPreference)
  const fileExplorerDisplayMode = useAppPreferencesStore((s) => s.fileExplorerDisplayMode)
  const setFileExplorerDisplayMode = useAppPreferencesStore((s) => s.setFileExplorerDisplayMode)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground mb-1">通用设置</h2>
        <p className="text-xs text-foreground-muted">外观与窗口显示偏好</p>
      </div>

      <section>
        <h3 className="text-sm font-medium text-foreground mb-3">窗口模式</h3>
        <div className="grid gap-2">
          {OPTIONS.map((option) => {
            const active = preference === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setPreference(option.value)}
                className={`
                  flex items-start gap-3 w-full px-4 py-3 rounded-xl border text-left transition-colors
                  ${active
                    ? 'border-accent bg-accent-muted'
                    : 'border-border-subtle hover:border-border hover:bg-surface-elevated'}
                `}
              >
                <span
                  className={`
                    mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center
                    ${active ? 'border-accent' : 'border-foreground-subtle'}
                  `}
                >
                  {active ? <span className="w-2 h-2 rounded-full bg-accent" /> : null}
                </span>
                <span>
                  <span className="block text-sm font-medium text-foreground">{option.label}</span>
                  <span className="block text-xs text-foreground-muted mt-0.5">{option.desc}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-medium text-foreground mb-3">资源管理器显示</h3>
        <div className="grid gap-2">
          {FILE_EXPLORER_OPTIONS.map((option) => {
            const active = fileExplorerDisplayMode === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setFileExplorerDisplayMode(option.value)}
                className={`
                  flex items-start gap-3 w-full px-4 py-3 rounded-xl border text-left transition-colors
                  ${active
                    ? 'border-accent bg-accent-muted'
                    : 'border-border-subtle hover:border-border hover:bg-surface-elevated'}
                `}
              >
                <span
                  className={`
                    mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center
                    ${active ? 'border-accent' : 'border-foreground-subtle'}
                  `}
                >
                  {active ? <span className="w-2 h-2 rounded-full bg-accent" /> : null}
                </span>
                <span>
                  <span className="block text-sm font-medium text-foreground">{option.label}</span>
                  <span className="block text-xs text-foreground-muted mt-0.5">{option.desc}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <ShortcutSettings />
    </div>
  )
}
