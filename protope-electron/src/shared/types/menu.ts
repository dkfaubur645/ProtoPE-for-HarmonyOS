/** Menu actions pushed from main process to renderer */
export type MenuActionEvent =
  | { action: 'save' }
  | { action: 'save-all' }
  | { action: 'export' }
  | { action: 'toggle-sidebar' }
  | { action: 'toggle-chat' }
  | { action: 'toggle-editor' }
  | { action: 'refresh-preview' }
  | { action: 'open-settings'; section?: 'general' | 'model' | 'templates' | 'system' | 'about' }
  | { action: 'project-opened'; path: string; name: string; exportMode?: 'preview' | 'edit' | 'template'; documentPath?: string | null }
  | { action: 'template-added'; name: string }
  | { action: 'quit-shortcut-hint' }
