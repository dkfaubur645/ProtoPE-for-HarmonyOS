/** IPC channel names — single source of truth */
export const IPC_CHANNELS = {
  // Demo
  DEMO_PING: 'demo:ping',
  DEMO_GET_APP_INFO: 'demo:get-app-info',

  // Window
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_CREATE: 'window:create',
  WINDOW_CREATE_EXPERT: 'window:create-expert',
  WINDOW_CREATE_HELP_MANUAL: 'window:create-help-manual',
  WINDOW_CREATE_SETTINGS: 'window:create-settings',
  WINDOW_GET_SETTINGS_CONTEXT: 'window:get-settings-context',
  WINDOW_CREATE_DIAGRAM: 'window:create-diagram',
  WINDOW_OPEN_DIAGRAM_FILE: 'window:open-diagram-file',
  WINDOW_GET_DIAGRAM_CONTEXT: 'window:get-diagram-context',
  WINDOW_IS_MAXIMIZED: 'window:is-maximized',
  WINDOW_MAXIMIZE_CHANGED: 'window:maximize-changed',

  // File system
  FILE_READ: 'file:read',
  FILE_READ_BINARY: 'file:read-binary',
  FILE_WRITE: 'file:write',
  FILE_WRITE_BINARY: 'file:write-binary',
  FILE_DELETE: 'file:delete',
  FILE_RENAME: 'file:rename',
  FILE_MOVE: 'file:move',
  FILE_COPY: 'file:copy',
  FILE_CREATE: 'file:create',
  FILE_CREATE_DIR: 'file:create-dir',
  FILE_LIST_TREE: 'file:list-tree',
  FILE_STAT: 'file:stat',
  FILE_SHOW_IN_FOLDER: 'file:show-in-folder',

  // Dialog
  DIALOG_OPEN_DIRECTORY: 'dialog:open-directory',
  DIALOG_OPEN_FILES: 'dialog:open-files',
  DIALOG_OPEN_UPLOAD_FILES: 'dialog:open-upload-files',
  DIALOG_OPEN_ATTACHMENT_FILES: 'dialog:open-attachment-files',
  DIALOG_GRANT_DIRECTORY_ACCESS: 'dialog:grant-directory-access',
  DIALOG_SAVE_FILE_AS: 'dialog:save-file-as',
  DIALOG_SAVE_CONTENT: 'dialog:save-content',
  DIALOG_SAVE_BINARY: 'dialog:save-binary',
  DIALOG_SAVE_ZIP_ENTRIES: 'dialog:save-zip-entries',

  // AI
  AI_CHAT_START: 'ai:chat-start',
  AI_CHAT_ABORT: 'ai:chat-abort',
  AI_STREAM_CHUNK: 'ai:stream-chunk',
  AI_STREAM_END: 'ai:stream-end',
  AI_STREAM_ERROR: 'ai:stream-error',
  AI_TEST_CONNECTION: 'ai:test-connection',
  AI_DETECT_OLLAMA: 'ai:detect-ollama',
  AI_GENERATE_DIAGRAM: 'ai:generate-diagram',
  AI_SUMMARIZE_TEMPLATE_STYLE: 'ai:summarize-template-style',

  // AI file generation engine
  GENERATION_APPLY: 'generation:apply',
  GENERATION_APPLY_FROM_AI: 'generation:apply-from-ai',

  // File watcher (chokidar)
  FILE_WATCH_START: 'file:watch-start',
  FILE_WATCH_STOP: 'file:watch-stop',
  FILE_CHANGED: 'file:changed',

  // Menu
  MENU_ACTION: 'menu:action',

  // Shortcuts
  SHORTCUTS_SYNC: 'shortcuts:sync',

  // Project
  PROJECT_CREATE: 'project:create',
  PROJECT_OPEN: 'project:open',
  PROJECT_CREATE_FROM_TEMPLATE: 'project:create-from-template',
  PROJECT_SAVE: 'project:save',
  PROJECT_GET_RECENT: 'project:get-recent',
  PROJECT_EXPORT: 'project:export',
  PROJECT_EXPORT_HTML: 'project:export-html',
  PROJECT_CREATE_IN_DIRECTORY: 'project:create-in-directory',
  PROJECT_PREPARE_SWITCH: 'project:prepare-switch',
  PROJECT_SAVE_ALL: 'project:save-all',

  // Templates
  TEMPLATE_LIST: 'template:list',
  TEMPLATE_ADD: 'template:add',
  TEMPLATE_REMOVE: 'template:remove',

  // Notifications
  NOTIFICATION_SHOW: 'notification:show',

  // System
  SYSTEM_CLEAR_CACHE: 'system:clear-cache',

  // User preferences (settings persisted outside renderer localStorage)
  PREFERENCES_GET: 'preferences:get',
  PREFERENCES_SET: 'preferences:set',
  PREFERENCES_REMOVE: 'preferences:remove',
  PREFERENCES_CHANGED: 'preferences:changed',

  // Shell
  FILE_OPEN_PATH: 'file:open-path',

  // Preview
  PREVIEW_FETCH_EXTERNAL: 'preview:fetch-external',
  PREVIEW_SERVER_START: 'preview:server-start',
  PREVIEW_SERVER_STOP: 'preview:server-stop',
  PREVIEW_SERVER_GET_INFO: 'preview:server-get-info',
  PREVIEW_SERVER_SET_OVERRIDE: 'preview:server-set-override',
  PREVIEW_SERVER_CLEAR_OVERRIDES: 'preview:server-clear-overrides',

  // Expert chat
  EXPERT_LOAD_CONVERSATIONS: 'expert:load-conversations',
  EXPERT_SAVE_CONVERSATIONS: 'expert:save-conversations',

  // Web search
  WEB_SEARCH: 'web:search',
  WEB_SEARCH_TEST: 'web:search-test'
} as const

export type IPCChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
