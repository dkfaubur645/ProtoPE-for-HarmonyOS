import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { useIPC } from '@renderer/hooks/useIPC'
import { usePlatform } from '@renderer/hooks/usePlatform'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'
import { TitleBarTabs } from './TitleBarTabs'
import { TitleBarIconButton } from './TitleBarIconButton'
import { TitleBarCapsuleButton } from './TitleBarCapsuleButton'
import {
  SidebarIcon,
  ChatPanelIcon,
  RequirementsListIcon,
  ExportIcon,
  SettingsIcon,
  ExternalArrowIcon
} from './TitleBarIcons'
import { APP_NAME, PROTOPE_PACKAGE_EXTENSION } from '@shared/constants'

interface TitleBarProps {
  hasProject: boolean
  onExport?: () => void
}

interface ProjectTitleMenuState {
  x: number
  y: number
}

const PROJECT_TITLE_MENU_WIDTH = 168
const PROJECT_TITLE_MENU_ESTIMATED_HEIGHT = 88
const PROJECT_TITLE_MENU_MARGIN = 8
const PROJECT_TITLE_MENU_TOP_OFFSET = 44

function getViewportClampedMenuPosition(anchorX: number, anchorY: number): ProjectTitleMenuState {
  const maxX = Math.max(PROJECT_TITLE_MENU_MARGIN, window.innerWidth - PROJECT_TITLE_MENU_WIDTH - PROJECT_TITLE_MENU_MARGIN)
  const maxY = Math.max(PROJECT_TITLE_MENU_TOP_OFFSET, window.innerHeight - PROJECT_TITLE_MENU_ESTIMATED_HEIGHT - PROJECT_TITLE_MENU_MARGIN)

  return {
    x: Math.min(Math.max(anchorX, PROJECT_TITLE_MENU_MARGIN), maxX),
    y: Math.min(Math.max(anchorY, PROJECT_TITLE_MENU_TOP_OFFSET), maxY)
  }
}

function getProjectNameFromDocumentPath(documentPath: string | null, fallback: string): string {
  if (!documentPath) return fallback || '未命名项目'
  const fileName = documentPath.split(/[/\\]/).pop() ?? documentPath
  if (fileName.toLowerCase().endsWith(PROTOPE_PACKAGE_EXTENSION)) {
    return fileName.slice(0, -PROTOPE_PACKAGE_EXTENSION.length) || '未命名项目'
  }
  return fileName || fallback || '未命名项目'
}

function getRenamedDocumentPath(documentPath: string, nextName: string): string {
  const separatorIndex = Math.max(documentPath.lastIndexOf('/'), documentPath.lastIndexOf('\\'))
  const dir = separatorIndex >= 0 ? documentPath.slice(0, separatorIndex + 1) : ''
  const normalizedName = nextName.toLowerCase().endsWith(PROTOPE_PACKAGE_EXTENSION)
    ? nextName
    : `${nextName}${PROTOPE_PACKAGE_EXTENSION}`
  return `${dir}${normalizedName}`
}

export function TitleBar({ hasProject, onExport }: TitleBarProps) {
  const ipc = useIPC()
  const projectName = useAppStore((s) => s.projectName)
  const documentPath = useAppStore((s) => s.documentPath)
  const sidebarVisible = useAppStore((s) => s.sidebarVisible)
  const chatPanelVisible = useAppStore((s) => s.chatPanelVisible)
  const requirementsPanelVisible = useAppStore((s) => s.requirementsPanelVisible)
  const toggleSidebar = useAppStore((s) => s.toggleSidebar)
  const toggleChatPanel = useAppStore((s) => s.toggleChatPanel)
  const toggleRequirementsPanel = useAppStore((s) => s.toggleRequirementsPanel)
  const dirtyTabs = useEditorStore((s) => s.tabs.some((tab) => tab.isDirty))
  const { isPreviewLocked } = useProjectPermissions()
  const { isMac, isWindows } = usePlatform()
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuState, setMenuState] = useState<ProjectTitleMenuState | null>(null)

  const displayName = useMemo(
    () => getProjectNameFromDocumentPath(documentPath, projectName),
    [documentPath, projectName]
  )
  const hasUnsaved = hasProject && (!documentPath || dirtyTabs)
  const statusLabel = hasUnsaved ? '未保存' : '已保存'
  const leadingControlsClass = isWindows ? 'pl-2' : 'pl-[74px]'
  const trailingControlsClass = isWindows ? 'pr-[138px]' : 'pr-1'

  useDismissOnOutsideInteract(menuRef, () => setMenuState(null), {
    enabled: Boolean(menuState)
  })

  const handleExport = () => {
    onExport?.()
  }

  const handleExpertChat = () => {
    void ipc.createExpertChatWindow()
  }

  const handleRenameProject = async () => {
    setMenuState(null)
    if (!documentPath) {
      useAppStore.getState().setDemoToast({
        id: String(Date.now()),
        title: '请先保存项目',
        message: '保存到本地后才能重命名项目文件'
      })
      window.setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    const nextName = window.prompt('重命名项目', displayName)?.trim()
    if (!nextName || nextName === displayName) return

    const nextPath = getRenamedDocumentPath(documentPath, nextName)
    const result = await ipc.renamePath({ oldPath: documentPath, newPath: nextPath })
    if (!result.success) {
      useAppStore.getState().setDemoToast({
        id: String(Date.now()),
        title: '重命名失败',
        message: result.error ?? '无法重命名项目文件'
      })
      window.setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    useAppStore.getState().setProjectDocument(nextPath)
    useAppStore.getState().setProjectName(getProjectNameFromDocumentPath(nextPath, nextName))
    useAppStore.getState().setDemoToast({
      id: String(Date.now()),
      title: '已重命名',
      message: nextPath
    })
    window.setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
  }

  const handleShowInFolder = () => {
    setMenuState(null)
    if (!documentPath) return
    void ipc.showItemInFolder(documentPath)
  }

  return (
    <header
      className="drag-region relative z-[240] flex items-center h-[var(--titlebar-height)] shrink-0
                 bg-surface/75 glass border-b border-border-subtle select-none"
    >
      {hasProject ? (
        <div className={`no-drag flex items-center gap-2 shrink-0 ${leadingControlsClass}`}>
          <TitleBarIconButton
            icon={<SidebarIcon collapsed={!sidebarVisible} />}
            label={sidebarVisible ? '折叠资源管理器' : '展开资源管理器'}
            active={sidebarVisible}
            onClick={toggleSidebar}
            rotateOnHover={-8}
          />
          <TitleBarCapsuleButton
            label="与专家沟通"
            icon={<ExternalArrowIcon />}
            onClick={handleExpertChat}
          />
        </div>
      ) : (
        <div className="w-2 shrink-0" />
      )}

      <div className="flex-1 flex items-center justify-center min-w-0 px-3 relative">
        <motion.div
          key={hasProject ? `${displayName}-${statusLabel}` : APP_NAME}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="no-drag flex items-center gap-1.5 min-w-0 max-w-[280px] rounded-md px-2 py-1
                     text-[11px] font-medium text-foreground-muted hover:bg-border-subtle/70"
          onContextMenu={(event) => {
            if (!hasProject) return
            event.preventDefault()
            event.stopPropagation()
            setMenuState(getViewportClampedMenuPosition(event.clientX, event.clientY))
          }}
        >
          <span className="truncate">{hasProject ? displayName : APP_NAME}</span>
          {hasProject ? (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${hasUnsaved ? 'bg-red-500' : 'bg-green-500'}`}
              title={statusLabel}
              aria-label={statusLabel}
            />
          ) : null}
        </motion.div>

        {createPortal(
          <AnimatePresence>
            {menuState ? (
              <motion.div
                ref={menuRef}
                initial={{ opacity: 0, scale: 0.96, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                style={{ left: menuState.x, top: menuState.y, zIndex: 2147483647 }}
                className="no-drag fixed min-w-[168px] py-1 rounded-lg bg-surface-elevated
                           border border-border shadow-panel backdrop-blur-xl"
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left text-xs text-foreground hover:bg-border-subtle transition-colors"
                  onClick={handleRenameProject}
                >
                  重命名
                </button>
                <button
                  type="button"
                  disabled={!documentPath}
                  className="w-full px-3 py-2 text-left text-xs text-foreground hover:bg-border-subtle
                             transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={handleShowInFolder}
                >
                  {isMac ? '在访达中显示' : '打开文件所在位置'}
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>,
          document.body
        )}
      </div>

      <div className={`no-drag flex items-center gap-2 ${trailingControlsClass} shrink-0`}>
        {hasProject ? (
          <>
            <TitleBarTabs />
            {!isPreviewLocked ? (
              <>
                <div className="w-px h-4 bg-border/60 mx-0.5" />
                <TitleBarIconButton
                  icon={<ChatPanelIcon />}
                  label={chatPanelVisible ? '折叠 AI 对话' : '展开 AI 对话'}
                  active={chatPanelVisible}
                  activeStyle="subtle"
                  onClick={toggleChatPanel}
                  rotateOnHover={-6}
                />
                <TitleBarIconButton
                  icon={<ExportIcon />}
                  label="导出"
                  onClick={handleExport}
                  rotateOnHover={15}
                />
              </>
            ) : (
              <>
                <div className="w-px h-4 bg-border/60 mx-0.5" />
                <TitleBarIconButton
                  icon={<RequirementsListIcon collapsed={!requirementsPanelVisible} />}
                  label={requirementsPanelVisible ? '折叠需求列表' : '展开需求列表'}
                  active={requirementsPanelVisible}
                  onClick={toggleRequirementsPanel}
                  rotateOnHover={6}
                />
              </>
            )}
          </>
        ) : null}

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
