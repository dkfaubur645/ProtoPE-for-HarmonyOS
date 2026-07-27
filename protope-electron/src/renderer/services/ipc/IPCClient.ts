import type { ProtoPEAPI } from '@shared/types/api'
import type { SettingsSection, SettingsWindowContext } from '@shared/types/settings'
import type {
  DemoPingResult,
  AppInfo,
  IPCResponse
} from '@shared/ipc/types'
import type {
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
import type {
  CreateProjectPayload,
  ExportHtmlProjectResult,
  ProjectMeta,
  SaveProjectResult
} from '@shared/types/project'
import type { ExportProjectPayload, OpenProjectResult } from '@shared/types/protopePackage'
import type {
  WebSearchRequest,
  WebSearchResponse,
  WebSearchTestResult
} from '@shared/types/webSearch'
import type { PersistedExpertConversations } from '@shared/types/expert'
import type { DiagramWindowContext } from '@shared/types/diagram'
import type { ExternalUrlFetchResult } from '@shared/preview/previewAssets'
import type {
  PreviewServerInfo,
  PreviewServerSetOverridePayload
} from '@shared/types/previewServer'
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
  TemplateLibraryItem,
  TemplateStyleSummaryRequest,
  TemplateStyleSummaryResult
} from '@shared/types/template'

/** Renderer-side IPC service */
export class IPCClient {
  constructor(private api: ProtoPEAPI) {}

  ping(message: string): Promise<IPCResponse<DemoPingResult>> {
    return this.api.demoPing(message)
  }

  getAppInfo(): Promise<IPCResponse<AppInfo>> {
    return this.api.getAppInfo()
  }

  openDirectory(): Promise<IPCResponse<string>> {
    return this.api.openDirectory()
  }

  openFiles(): Promise<IPCResponse<string[]>> {
    return this.api.openFiles()
  }

  openUploadFiles(): Promise<IPCResponse<string[]>> {
    return this.api.openUploadFiles()
  }

  openAttachmentFiles(): Promise<IPCResponse<string[]>> {
    return this.api.openAttachmentFiles()
  }

  grantDirectoryAccess(defaultPath: string): Promise<IPCResponse<string>> {
    return this.api.grantDirectoryAccess(defaultPath)
  }

  saveFileAs(payload: {
    sourcePath: string
    defaultName?: string
  }): Promise<IPCResponse<{ path: string }>> {
    return this.api.saveFileAs(payload)
  }

  saveContent(payload: {
    content: string
    defaultName?: string
    extension?: string
  }): Promise<IPCResponse<{ path: string }>> {
    return this.api.saveContent(payload)
  }

  saveBinary(payload: {
    dataBase64: string
    defaultName?: string
    extension?: string
  }): Promise<IPCResponse<{ path: string }>> {
    return this.api.saveBinary(payload)
  }

  saveZipEntries(payload: {
    entries: Array<{ name: string; content: string }>
    defaultName?: string
  }): Promise<IPCResponse<{ path: string }>> {
    return this.api.saveZipEntries(payload)
  }

  createWindow(): Promise<IPCResponse> {
    return this.api.createWindow()
  }

  createExpertChatWindow(): Promise<IPCResponse> {
    return this.api.createExpertChatWindow()
  }

  createHelpManualWindow(): Promise<IPCResponse> {
    return this.api.createHelpManualWindow()
  }

  createSettingsWindow(section?: SettingsSection): Promise<IPCResponse> {
    return this.api.createSettingsWindow(section)
  }

  getSettingsWindowContext(): Promise<IPCResponse<SettingsWindowContext>> {
    return this.api.getSettingsWindowContext()
  }

  createDiagramWindow(): Promise<IPCResponse> {
    return this.api.createDiagramWindow()
  }

  openDiagramFileWindow(filePath: string): Promise<IPCResponse> {
    return this.api.openDiagramFileWindow(filePath)
  }

  getDiagramWindowContext(): Promise<IPCResponse<DiagramWindowContext>> {
    return this.api.getDiagramWindowContext()
  }

  minimize(): void {
    this.api.minimizeWindow()
  }

  maximize(): void {
    this.api.maximizeWindow()
  }

  closeWindow(): void {
    this.api.closeWindow()
  }

  close(): void {
    this.api.closeWindow()
  }

  isMaximized(): Promise<boolean> {
    return this.api.isMaximized()
  }

  onMaximizeChanged(callback: (isMaximized: boolean) => void): () => void {
    return this.api.onMaximizeChanged(callback)
  }

  readFile(path: string): Promise<IPCResponse<FileContent>> {
    return this.api.readFile(path)
  }

  readBinaryFile(path: string): Promise<IPCResponse<BinaryFileContent>> {
    return this.api.readBinaryFile(path)
  }

  writeFile(path: string, content: string): Promise<IPCResponse> {
    return this.api.writeFile({ path, content })
  }

  writeBinaryFile(path: string, base64: string): Promise<IPCResponse> {
    return this.api.writeBinaryFile({ path, base64 })
  }

  deletePath(path: string): Promise<IPCResponse> {
    return this.api.deletePath(path)
  }

  renamePath(payload: RenameFilePayload): Promise<IPCResponse> {
    return this.api.renamePath(payload)
  }

  movePath(payload: MoveFilePayload): Promise<IPCResponse> {
    return this.api.movePath(payload)
  }

  copyPath(payload: CopyFilePayload): Promise<IPCResponse> {
    return this.api.copyPath(payload)
  }

  createFile(payload: CreateFilePayload): Promise<IPCResponse> {
    return this.api.createFile(payload)
  }

  createDirectory(path: string): Promise<IPCResponse> {
    return this.api.createDirectory(path)
  }

  listTree(rootPath: string): Promise<IPCResponse<ProjectTree>> {
    return this.api.listTree(rootPath)
  }

  statPath(path: string): Promise<IPCResponse<{ isDirectory: boolean; isFile: boolean; size: number }>> {
    return this.api.statPath(path)
  }

  openPath(path: string): Promise<IPCResponse> {
    return this.api.openPath(path)
  }

  showItemInFolder(path: string): Promise<IPCResponse> {
    return this.api.showItemInFolder(path)
  }

  fetchExternalUrl(url: string): Promise<IPCResponse<ExternalUrlFetchResult>> {
    return this.api.fetchExternalUrl(url)
  }

  previewServerStart(projectRoot?: string): Promise<IPCResponse<PreviewServerInfo>> {
    return this.api.previewServerStart(projectRoot)
  }

  previewServerStop(): Promise<IPCResponse> {
    return this.api.previewServerStop()
  }

  previewServerGetInfo(): Promise<IPCResponse<PreviewServerInfo | null>> {
    return this.api.previewServerGetInfo()
  }

  previewServerSetOverride(
    payload: PreviewServerSetOverridePayload
  ): Promise<IPCResponse> {
    return this.api.previewServerSetOverride(payload)
  }

  previewServerClearOverrides(): Promise<IPCResponse> {
    return this.api.previewServerClearOverrides()
  }

  applyGeneration(payload: ApplyGenerationPayload): Promise<IPCResponse<ApplyGenerationResult>> {
    return this.api.applyGeneration(payload)
  }

  startFileWatch(rootPath: string): Promise<IPCResponse> {
    return this.api.startFileWatch(rootPath)
  }

  stopFileWatch(): Promise<IPCResponse> {
    return this.api.stopFileWatch()
  }

  onFileChanged(callback: (event: FileChangeEvent) => void): () => void {
    return this.api.onFileChanged(callback)
  }

  onMenuAction(callback: (event: MenuActionEvent) => void): () => void {
    return this.api.onMenuAction(callback)
  }

  syncShortcuts(shortcuts: ShortcutMap): void {
    this.api.syncShortcuts(shortcuts)
  }

  createProject(payload?: CreateProjectPayload): Promise<IPCResponse<ProjectMeta>> {
    return this.api.createProject(payload)
  }

  createProjectInDirectory(): Promise<IPCResponse<ProjectMeta>> {
    return this.api.createProjectInDirectory()
  }

  openProject(documentPath?: string): Promise<IPCResponse<OpenProjectResult>> {
    return this.api.openProject(documentPath)
  }

  createProjectFromTemplate(templatePath: string): Promise<IPCResponse<OpenProjectResult>> {
    return this.api.createProjectFromTemplate(templatePath)
  }

  saveProject(): Promise<IPCResponse<SaveProjectResult>> {
    return this.api.saveProject()
  }

  getRecentProjects(): Promise<IPCResponse<ProjectMeta[]>> {
    return this.api.getRecentProjects()
  }

  exportProject(payload: ExportProjectPayload): Promise<IPCResponse<{ exportPath: string }>> {
    return this.api.exportProject(payload)
  }

  exportHtmlProject(): Promise<IPCResponse<ExportHtmlProjectResult>> {
    return this.api.exportHtmlProject()
  }

  listTemplates(): Promise<IPCResponse<TemplateLibraryItem[]>> {
    return this.api.listTemplates()
  }

  addTemplate(): Promise<IPCResponse<TemplateLibraryItem>> {
    return this.api.addTemplate()
  }

  removeTemplate(id: string): Promise<IPCResponse> {
    return this.api.removeTemplate(id)
  }

  clearCache(): Promise<IPCResponse<{ cleared: boolean }>> {
    return this.api.clearCache()
  }

  getUserPreference(key: string): Promise<IPCResponse<{ value: string | null }>> {
    return this.api.getUserPreference(key)
  }

  setUserPreference(key: string, value: string): Promise<IPCResponse> {
    return this.api.setUserPreference(key, value)
  }

  removeUserPreference(key: string): Promise<IPCResponse> {
    return this.api.removeUserPreference(key)
  }

  onUserPreferenceChanged(
    callback: (payload: { key: string; value: string | null }) => void
  ): () => void {
    return this.api.onUserPreferenceChanged(callback)
  }

  loadExpertConversations(): Promise<IPCResponse<PersistedExpertConversations>> {
    return this.api.loadExpertConversations()
  }

  saveExpertConversations(data: PersistedExpertConversations): Promise<IPCResponse> {
    return this.api.saveExpertConversations(data)
  }

  testConnection(request: ProviderTestRequest): Promise<IPCResponse<ProviderTestResult>> {
    return this.api.testConnection(request)
  }

  detectOllama(origin?: string): Promise<IPCResponse<OllamaDetectResult>> {
    return this.api.detectOllama(origin)
  }

  generateDiagram(request: DiagramGenerateRequest): Promise<IPCResponse<DiagramGenerateResult>> {
    return this.api.generateDiagram(request)
  }

  summarizeTemplateStyle(
    request: TemplateStyleSummaryRequest
  ): Promise<IPCResponse<TemplateStyleSummaryResult>> {
    return this.api.summarizeTemplateStyle(request)
  }

  searchWeb(request: WebSearchRequest): Promise<IPCResponse<WebSearchResponse>> {
    return this.api.searchWeb(request)
  }

  testWebSearchConnection(
    request: WebSearchRequest
  ): Promise<IPCResponse<WebSearchTestResult>> {
    return this.api.testWebSearchConnection(request)
  }
}

export function createIPCClient(api: ProtoPEAPI): IPCClient {
  return new IPCClient(api)
}
