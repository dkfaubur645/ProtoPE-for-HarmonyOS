import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { ProtoPEAPI } from '@shared/types/api'

const api: ProtoPEAPI = {
  demoPing: (message) => ipcRenderer.invoke(IPC_CHANNELS.DEMO_PING, message),
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.DEMO_GET_APP_INFO),

  minimizeWindow: () => ipcRenderer.send(IPC_CHANNELS.WINDOW_MINIMIZE),
  maximizeWindow: () => ipcRenderer.send(IPC_CHANNELS.WINDOW_MAXIMIZE),
  closeWindow: () => ipcRenderer.send(IPC_CHANNELS.WINDOW_CLOSE),
  createWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CREATE),
  createExpertChatWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CREATE_EXPERT),
  createHelpManualWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CREATE_HELP_MANUAL),
  createSettingsWindow: (section) => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CREATE_SETTINGS, section),
  getSettingsWindowContext: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_GET_SETTINGS_CONTEXT),
  createDiagramWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CREATE_DIAGRAM),
  openDiagramFileWindow: (filePath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOW_OPEN_DIAGRAM_FILE, filePath),
  getDiagramWindowContext: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_GET_DIAGRAM_CONTEXT),
  isMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_IS_MAXIMIZED),

  onMaximizeChanged: (callback) => {
    const handler = (_: Electron.IpcRendererEvent, isMaximized: boolean) => callback(isMaximized)
    ipcRenderer.on(IPC_CHANNELS.WINDOW_MAXIMIZE_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.WINDOW_MAXIMIZE_CHANGED, handler)
  },

  readFile: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_READ, path),
  readBinaryFile: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_READ_BINARY, path),
  writeFile: (payload) => ipcRenderer.invoke(IPC_CHANNELS.FILE_WRITE, payload),
  writeBinaryFile: (payload) => ipcRenderer.invoke(IPC_CHANNELS.FILE_WRITE_BINARY, payload),
  deletePath: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_DELETE, path),
  renamePath: (payload) => ipcRenderer.invoke(IPC_CHANNELS.FILE_RENAME, payload),
  movePath: (payload) => ipcRenderer.invoke(IPC_CHANNELS.FILE_MOVE, payload),
  copyPath: (payload) => ipcRenderer.invoke(IPC_CHANNELS.FILE_COPY, payload),
  createFile: (payload) => ipcRenderer.invoke(IPC_CHANNELS.FILE_CREATE, payload),
  createDirectory: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_CREATE_DIR, path),
  listTree: (rootPath) => ipcRenderer.invoke(IPC_CHANNELS.FILE_LIST_TREE, rootPath),
  statPath: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_STAT, path),
  openPath: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_OPEN_PATH, path),
  showItemInFolder: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_SHOW_IN_FOLDER, path),
  fetchExternalUrl: (url) => ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_FETCH_EXTERNAL, url),

  previewServerStart: (projectRoot) =>
    ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_SERVER_START, projectRoot),
  previewServerStop: () => ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_SERVER_STOP),
  previewServerGetInfo: () => ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_SERVER_GET_INFO),
  previewServerSetOverride: (payload) =>
    ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_SERVER_SET_OVERRIDE, payload),
  previewServerClearOverrides: () =>
    ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_SERVER_CLEAR_OVERRIDES),

  openDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_DIRECTORY),
  openFiles: () => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_FILES),
  openUploadFiles: () => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_UPLOAD_FILES),
  openAttachmentFiles: () => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_ATTACHMENT_FILES),
  grantDirectoryAccess: (defaultPath) =>
    ipcRenderer.invoke(IPC_CHANNELS.DIALOG_GRANT_DIRECTORY_ACCESS, defaultPath),
  saveFileAs: (payload) => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_FILE_AS, payload),
  saveContent: (payload) => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_CONTENT, payload),
  saveBinary: (payload) => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_BINARY, payload),
  saveZipEntries: (payload) => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_ZIP_ENTRIES, payload),

  startChat: (request) => ipcRenderer.invoke(IPC_CHANNELS.AI_CHAT_START, request),
  abortChat: (requestId) => ipcRenderer.send(IPC_CHANNELS.AI_CHAT_ABORT, requestId),
  testConnection: (request) => ipcRenderer.invoke(IPC_CHANNELS.AI_TEST_CONNECTION, request),
  detectOllama: (origin) => ipcRenderer.invoke(IPC_CHANNELS.AI_DETECT_OLLAMA, origin),

  searchWeb: (request) => ipcRenderer.invoke(IPC_CHANNELS.WEB_SEARCH, request),
  testWebSearchConnection: (request) =>
    ipcRenderer.invoke(IPC_CHANNELS.WEB_SEARCH_TEST, request),

  onStreamChunk: (callback) => {
    const handler = (_: Electron.IpcRendererEvent, event: Parameters<typeof callback>[0]) =>
      callback(event)
    ipcRenderer.on(IPC_CHANNELS.AI_STREAM_CHUNK, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_STREAM_CHUNK, handler)
  },

  onStreamEnd: (callback) => {
    const handler = (_: Electron.IpcRendererEvent, event: Parameters<typeof callback>[0]) =>
      callback(event)
    ipcRenderer.on(IPC_CHANNELS.AI_STREAM_END, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_STREAM_END, handler)
  },

  onStreamError: (callback) => {
    const handler = (_: Electron.IpcRendererEvent, event: Parameters<typeof callback>[0]) =>
      callback(event)
    ipcRenderer.on(IPC_CHANNELS.AI_STREAM_ERROR, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_STREAM_ERROR, handler)
  },

  applyGeneration: (payload) => ipcRenderer.invoke(IPC_CHANNELS.GENERATION_APPLY, payload),

  generateDiagram: (request) => ipcRenderer.invoke(IPC_CHANNELS.AI_GENERATE_DIAGRAM, request),
  summarizeTemplateStyle: (request) =>
    ipcRenderer.invoke(IPC_CHANNELS.AI_SUMMARIZE_TEMPLATE_STYLE, request),

  startFileWatch: (rootPath) => ipcRenderer.invoke(IPC_CHANNELS.FILE_WATCH_START, rootPath),
  stopFileWatch: () => ipcRenderer.invoke(IPC_CHANNELS.FILE_WATCH_STOP),

  onFileChanged: (callback) => {
    const handler = (_: Electron.IpcRendererEvent, event: Parameters<typeof callback>[0]) =>
      callback(event)
    ipcRenderer.on(IPC_CHANNELS.FILE_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.FILE_CHANGED, handler)
  },

  onMenuAction: (callback) => {
    const handler = (_: Electron.IpcRendererEvent, event: Parameters<typeof callback>[0]) =>
      callback(event)
    ipcRenderer.on(IPC_CHANNELS.MENU_ACTION, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.MENU_ACTION, handler)
  },

  syncShortcuts: (shortcuts) => {
    ipcRenderer.send(IPC_CHANNELS.SHORTCUTS_SYNC, shortcuts)
  },

  createProject: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CREATE, payload),
  createProjectInDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CREATE_IN_DIRECTORY),
  openProject: (documentPath) => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_OPEN, documentPath),
  createProjectFromTemplate: (templatePath) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CREATE_FROM_TEMPLATE, templatePath),
  saveProject: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE),
  getRecentProjects: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_GET_RECENT),
  exportProject: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_EXPORT, payload),
  exportHtmlProject: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_EXPORT_HTML),
  prepareProjectSwitch: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_PREPARE_SWITCH),
  saveAllProject: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE_ALL),
  showNotification: (payload) => ipcRenderer.invoke(IPC_CHANNELS.NOTIFICATION_SHOW, payload),

  listTemplates: () => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATE_LIST),
  addTemplate: () => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATE_ADD),
  removeTemplate: (id) => ipcRenderer.invoke(IPC_CHANNELS.TEMPLATE_REMOVE, id),

  clearCache: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_CLEAR_CACHE),

  getUserPreference: (key) => ipcRenderer.invoke(IPC_CHANNELS.PREFERENCES_GET, key),
  setUserPreference: (key, value) => ipcRenderer.invoke(IPC_CHANNELS.PREFERENCES_SET, key, value),
  removeUserPreference: (key) => ipcRenderer.invoke(IPC_CHANNELS.PREFERENCES_REMOVE, key),
  onUserPreferenceChanged: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: { key: string; value: string | null }) => {
      callback(payload)
    }
    ipcRenderer.on(IPC_CHANNELS.PREFERENCES_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PREFERENCES_CHANGED, handler)
  },

  loadExpertConversations: () => ipcRenderer.invoke(IPC_CHANNELS.EXPERT_LOAD_CONVERSATIONS),
  saveExpertConversations: (data) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPERT_SAVE_CONVERSATIONS, data)
}

contextBridge.exposeInMainWorld('protope', api)
