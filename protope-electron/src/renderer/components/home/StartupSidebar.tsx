import openPrototypeIcon from '@icon/icon_start_folder.svg?url'
import createPrototypeIcon from '@icon/icon_start_creatproto.svg?url'
import recentIcon from '@icon/icon_start_zj 2.svg?url'
import expertIcon from '@icon/icon_start_zj.svg?url'
import chartIcon from '@icon/icon_start_chart.svg?url'
import helpIcon from '@icon/icon_start_book.svg?url'
import settingsIcon from '@icon/icon_start_setting.svg?url'
import { APP_VERSION } from '@shared/constants'
import { StartupIcon } from './StartupIcon'
import type { StartupActionId, StartupMenuItem, StartupSection } from './startupTypes'

const PRIMARY_ITEMS: StartupMenuItem[] = [
  { id: 'open', label: '打开原型', iconUrl: openPrototypeIcon },
  { id: 'create', label: '创建原型', iconUrl: createPrototypeIcon },
  { id: 'recent', label: '最近的文件', iconUrl: recentIcon },
  { id: 'expert', label: '与专家沟通', iconUrl: expertIcon },
  { id: 'diagram', label: '创建图表', iconUrl: chartIcon }
]

const FOOTER_ITEMS: StartupMenuItem[] = [
  { id: 'help', label: '帮助手册', iconUrl: helpIcon },
  { id: 'settings', label: '偏好设置', iconUrl: settingsIcon }
]

interface StartupSidebarProps {
  activeSection: StartupSection
  onSelect: (id: StartupActionId) => void
}

function StartupMenuButton({
  item,
  active,
  onSelect
}: {
  item: StartupMenuItem
  active: boolean
  onSelect: (id: StartupActionId) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      className={`
        flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm transition-colors
        ${active
          ? 'bg-accent-muted text-foreground font-medium'
          : 'text-foreground-muted hover:bg-border-subtle hover:text-foreground'}
      `}
      aria-current={active ? 'page' : undefined}
    >
      <StartupIcon src={item.iconUrl} />
      <span className="truncate">{item.label}</span>
    </button>
  )
}

export function StartupSidebar({ activeSection, onSelect }: StartupSidebarProps) {
  return (
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-border-subtle bg-surface px-3 pb-4 pt-12">
      <div className="mb-5 px-2">
        <p className="text-lg font-semibold tracking-tight text-foreground">ProtoPE</p>
        <p className="mt-1 text-xs text-foreground-subtle">v{APP_VERSION}</p>
      </div>

      <nav className="flex flex-1 flex-col gap-1" aria-label="启动页主菜单">
        {PRIMARY_ITEMS.map((item) => (
          <StartupMenuButton
            key={item.id}
            item={item}
            active={item.id === activeSection}
            onSelect={onSelect}
          />
        ))}
      </nav>

      <nav className="flex flex-col gap-1" aria-label="启动页辅助菜单">
        {FOOTER_ITEMS.map((item) => (
          <StartupMenuButton
            key={item.id}
            item={item}
            active={false}
            onSelect={onSelect}
          />
        ))}
      </nav>
    </aside>
  )
}
