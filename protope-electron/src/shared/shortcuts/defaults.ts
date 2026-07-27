export const SHORTCUT_IDS = [
  'toggle-sidebar',
  'toggle-chat',
  'ai-send',
  'open-settings',
  'view-create',
  'view-requirements',
  'view-preview'
] as const

export type ShortcutId = (typeof SHORTCUT_IDS)[number]

export type ShortcutMap = Record<ShortcutId, string>

export const SHORTCUT_DEFINITIONS: Record<
  ShortcutId,
  { label: string; description: string }
> = {
  'toggle-sidebar': { label: '折叠侧边栏', description: '显示或隐藏左侧资源管理器' },
  'toggle-chat': { label: '折叠 AI 对话', description: '显示或隐藏右侧 AI 对话面板' },
  'ai-send': { label: 'AI 发送', description: '在 AI 输入框中发送消息' },
  'open-settings': { label: '设置', description: '打开应用设置' },
  'view-create': { label: '创建', description: '切换到「创建」视图' },
  'view-requirements': { label: '需求', description: '切换到「需求」视图' },
  'view-preview': { label: '预览', description: '切换到「预览」视图' }
}

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  'toggle-sidebar': 'CmdOrCtrl+B',
  'toggle-chat': 'CmdOrCtrl+Shift+C',
  'ai-send': 'Enter',
  'open-settings': 'CmdOrCtrl+,',
  'view-create': 'CmdOrCtrl+1',
  'view-requirements': 'CmdOrCtrl+2',
  'view-preview': 'CmdOrCtrl+3'
}

export const MENU_SHORTCUT_IDS: ShortcutId[] = [
  'toggle-sidebar',
  'toggle-chat',
  'open-settings'
]
