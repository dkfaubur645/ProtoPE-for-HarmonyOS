import type { DemoPingResult, AppInfo, IPCResponse } from '@shared/ipc/types'
import type {
  FileContent,
  BinaryFileContent,
  ProjectTree,
  CreateFilePayload,
  RenameFilePayload,
  MoveFilePayload,
  CopyFilePayload
} from '@shared/types/file-tree'
import type {
  ChatStreamRequest,
  StreamChunkEvent,
  StreamEndEvent,
  StreamErrorEvent,
  ApplyGenerationPayload,
  ApplyGenerationResult,
  FileChangeEvent,
  ProviderTestRequest,
  ProviderTestResult,
  OllamaDetectResult,
  DiagramGenerateRequest,
  DiagramGenerateResult
} from '@shared/types/ai'
import type { MenuActionEvent } from '@shared/types/menu'
import type { ShortcutMap } from '@shared/shortcuts/defaults'
import type { CreateProjectPayload, ExportHtmlProjectResult, ProjectMeta, ProjectPrepareSwitchResult, ProjectSaveAllResult, SaveProjectResult } from '@shared/types/project'
import type { ExportProjectPayload, OpenProjectResult } from '@shared/types/protopePackage'
import type { PersistedExpertConversations } from '@shared/types/expert'
import type { NotificationPayload } from '@shared/types/notification'
import type { DiagramWindowContext } from '@shared/types/diagram'
import type { SettingsSection, SettingsWindowContext } from '@shared/types/settings'
import type {
  WebSearchRequest,
  WebSearchResponse,
  WebSearchTestResult
} from '@shared/types/webSearch'
import type { ExternalUrlFetchResult } from '@shared/preview/previewAssets'
import type {
  PreviewServerInfo,
  PreviewServerSetOverridePayload
} from '@shared/types/previewServer'
import type {
  TemplateLibraryItem,
  TemplateStyleSummaryRequest,
  TemplateStyleSummaryResult
} from '@shared/types/template'

export interface ProtoPEAPI {
  // Demo IPC
  demoPing: (message: string) => Promise<IPCResponse<DemoPingResult>>
  getAppInfo: () => Promise<IPCResponse<AppInfo>>

  // Window
  minimizeWindow: () => void
  maximizeWindow: () => void
  closeWindow: () => void
  createWindow: () => Promise<IPCResponse>
  createExpertChatWindow: () => Promise<IPCResponse>
  createHelpManualWindow: () => Promise<IPCResponse>
  createSettingsWindow: (section?: SettingsSection) => Promise<IPCResponse>
  getSettingsWindowContext: () => Promise<IPCResponse<SettingsWindowContext>>
  createDiagramWindow: () => Promise<IPCResponse>
  openDiagramFileWindow: (filePath: string) => Promise<IPCResponse>
  getDiagramWindowContext: () => Promise<IPCResponse<DiagramWindowContext>>
  isMaximized: () => Promise<boolean>
  onMaximizeChanged: (callback: (isMaximized: boolean) => void) => () => void

  // File system
  readFile: (path: string) => Promise<IPCResponse<FileContent>>
  readBinaryFile: (path: string) => Promise<IPCResponse<BinaryFileContent>>
  writeFile: (payload: { path: string; content: string }) => Promise<IPCResponse>
  writeBinaryFile: (payload: { path: string; base64: string }) => Promise<IPCResponse>
  deletePath: (path: string) => Promise<IPCResponse>
  renamePath: (payload: RenameFilePayload) => Promise<IPCResponse>
  movePath: (payload: MoveFilePayload) => Promise<IPCResponse>
  copyPath: (payload: CopyFilePayload) => Promise<IPCResponse>
  createFile: (payload: CreateFilePayload) => Promise<IPCResponse>
  createDirectory: (path: string) => Promise<IPCResponse>
  listTree: (rootPath: string) => Promise<IPCResponse<ProjectTree>>
  statPath: (path: string) => Promise<IPCResponse<{ isDirectory: boolean; isFile: boolean; size: number }>>
  openPath: (path: string) => Promise<IPCResponse>
  showItemInFolder: (path: string) => Promise<IPCResponse>
  fetchExternalUrl: (url: string) => Promise<IPCResponse<ExternalUrlFetchResult>>

  previewServerStart: (projectRoot?: string) => Promise<IPCResponse<PreviewServerInfo>>
  previewServerStop: () => Promise<IPCResponse>
  previewServerGetInfo: () => Promise<IPCResponse<PreviewServerInfo | null>>
  previewServerSetOverride: (
    payload: PreviewServerSetOverridePayload
  ) => Promise<IPCResponse>
  previewServerClearOverrides: () => Promise<IPCResponse>

  // Dialog
  openDirectory: () => Promise<IPCResponse<string>>
  openFiles: () => Promise<IPCResponse<string[]>>
  openUploadFiles: () => Promise<IPCResponse<string[]>>
  openAttachmentFiles: () => Promise<IPCResponse<string[]>>
  grantDirectoryAccess: (defaultPath: string) => Promise<IPCResponse<string>>
  saveFileAs: (payload: {
    sourcePath: string
    defaultName?: string
  }) => Promise<IPCResponse<{ path: string }>>
  saveContent: (payload: {
    content: string
    defaultName?: string
    extension?: string
  }) => Promise<IPCResponse<{ path: string }>>
  saveBinary: (payload: {
    dataBase64: string
    defaultName?: string
    extension?: string
  }) => Promise<IPCResponse<{ path: string }>>
  saveZipEntries: (payload: {
    entries: Array<{ name: string; content: string }>
    defaultName?: string
  }) => Promise<IPCResponse<{ path: string }>>

  // AI streaming
  startChat: (request: ChatStreamRequest) => Promise<void>
  abortChat: (requestId: string) => void
  onStreamChunk: (callback: (event: StreamChunkEvent) => void) => () => void
  onStreamEnd: (callback: (event: StreamEndEvent) => void) => () => void
  onStreamError: (callback: (event: StreamErrorEvent) => void) => () => void
  testConnection: (request: ProviderTestRequest) => Promise<IPCResponse<ProviderTestResult>>
  detectOllama: (origin?: string) => Promise<IPCResponse<OllamaDetectResult>>
  generateDiagram: (request: DiagramGenerateRequest) => Promise<IPCResponse<DiagramGenerateResult>>
  summarizeTemplateStyle: (
    request: TemplateStyleSummaryRequest
  ) => Promise<IPCResponse<TemplateStyleSummaryResult>>

  searchWeb: (request: WebSearchRequest) => Promise<IPCResponse<WebSearchResponse>>
  testWebSearchConnection: (request: WebSearchRequest) => Promise<IPCResponse<WebSearchTestResult>>

  // AI file generation engine
  applyGeneration: (payload: ApplyGenerationPayload) => Promise<IPCResponse<ApplyGenerationResult>>

  // File watcher
  startFileWatch: (rootPath: string) => Promise<IPCResponse>
  stopFileWatch: () => Promise<IPCResponse>
  onFileChanged: (callback: (event: FileChangeEvent) => void) => () => void

  // Menu
  onMenuAction: (callback: (event: MenuActionEvent) => void) => () => void
  syncShortcuts: (shortcuts: ShortcutMap) => void

  // Project
  createProject: (payload?: CreateProjectPayload) => Promise<IPCResponse<ProjectMeta>>
  createProjectInDirectory: () => Promise<IPCResponse<ProjectMeta>>
  openProject: (documentPath?: string) => Promise<IPCResponse<OpenProjectResult>>
  createProjectFromTemplate: (templatePath: string) => Promise<IPCResponse<OpenProjectResult>>
  saveProject: () => Promise<IPCResponse<SaveProjectResult>>
  getRecentProjects: () => Promise<IPCResponse<ProjectMeta[]>>
  exportProject: (payload: ExportProjectPayload) => Promise<IPCResponse<{ exportPath: string }>>
  exportHtmlProject: () => Promise<IPCResponse<ExportHtmlProjectResult>>
  prepareProjectSwitch: () => Promise<IPCResponse<ProjectPrepareSwitchResult>>
  saveAllProject: () => Promise<IPCResponse<ProjectSaveAllResult>>
  showNotification: (payload: NotificationPayload) => Promise<IPCResponse>

  listTemplates: () => Promise<IPCResponse<TemplateLibraryItem[]>>
  addTemplate: () => Promise<IPCResponse<TemplateLibraryItem>>
  removeTemplate: (id: string) => Promise<IPCResponse>

  clearCache: () => Promise<IPCResponse<{ cleared: boolean }>>

  getUserPreference: (key: string) => Promise<IPCResponse<{ value: string | null }>>
  setUserPreference: (key: string, value: string) => Promise<IPCResponse>
  removeUserPreference: (key: string) => Promise<IPCResponse>
  onUserPreferenceChanged: (
    callback: (payload: { key: string; value: string | null }) => void
  ) => () => void

  loadExpertConversations: () => Promise<IPCResponse<PersistedExpertConversations>>
  saveExpertConversations: (data: PersistedExpertConversations) => Promise<IPCResponse>
}

declare global {
  interface Window {
    protope: ProtoPEAPI
  }
}

export {}
