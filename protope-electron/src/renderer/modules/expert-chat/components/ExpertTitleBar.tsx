import { motion } from 'framer-motion'
import { useIPC } from '@renderer/hooks/useIPC'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { TitleBarIconButton } from '@renderer/components/titlebar/TitleBarIconButton'
import { NewConversationIcon, SettingsIcon, SidebarIcon } from '@renderer/components/titlebar/TitleBarIcons'
import { APP_NAME } from '@shared/constants'
import { useExpertChatLayoutContext } from '../ExpertChatLayoutContext'

export function ExpertTitleBar() {
  const ipc = useIPC()
  const setActiveConversationId = useExpertChatStore((s) => s.setActiveConversationId)
  const { sidebarVisible, toggleSidebar } = useExpertChatLayoutContext()

  const showNewConversation = !sidebarVisible

  return (
    <header
      className="drag-region flex items-center h-[var(--titlebar-height)] shrink-0
                 bg-surface/75 glass border-b border-border-subtle select-none"
    >
      <div className="no-drag flex items-center gap-2 shrink-0 pl-[74px]">
        <TitleBarIconButton
          icon={<SidebarIcon collapsed={!sidebarVisible} />}
          label={sidebarVisible ? '收起对话列表' : '展开对话列表'}
          active={sidebarVisible}
          onClick={toggleSidebar}
          rotateOnHover={-8}
        />
        {showNewConversation ? (
          <TitleBarIconButton
            icon={<NewConversationIcon />}
            label="新建对话"
            onClick={() => setActiveConversationId(null)}
            rotateOnHover={90}
          />
        ) : null}
      </div>

      <div className="flex-1 flex items-center justify-center min-w-0 px-3">
        <motion.span
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="text-[11px] font-medium text-foreground-muted truncate max-w-[240px]"
        >
          {APP_NAME}
        </motion.span>
      </div>

      <div className="no-drag flex items-center gap-2 pr-1 shrink-0">
        <TitleBarIconButton
          icon={<SettingsIcon />}
          label="设置"
          onClick={() => void ipc.createSettingsWindow('general')}
          rotateOnHover={12}
        />
      </div>
    </header>
  )
}
