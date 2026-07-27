import { dialog } from 'electron'
import { randomUUID } from 'crypto'
import { promises as fs } from 'fs'
import path from 'path'
import {
  DIAGRAM_SOURCE_EXTENSION,
  PROTOPE_PACKAGE_EXTENSIONS,
  PROTOPE_TEMPLATE_PACKAGE_EXTENSION
} from '@shared/constants'
import { getProjectService } from './ProjectService'
import { startPreviewServerForProject } from './PreviewServerService'
import { notifyProjectOpened, notifyTemplateAdded } from '../menu/ApplicationMenu'
import { templateLibraryService } from './TemplateLibraryService'
import { windowManager } from '../windows/WindowManager'

const pendingFiles: string[] = []
let userDataPath = ''
let ready = false

function normalizeFilePath(filePath: string): string {
  return filePath.replace(/^file:\/\//, '')
}

function isSupportedProtopePath(filePath: string): boolean {
  const lower = filePath.toLowerCase()
  return (PROTOPE_PACKAGE_EXTENSIONS as readonly string[]).some((ext) => lower.endsWith(ext))
}

function isTemplatePath(filePath: string): boolean {
  return filePath.toLowerCase().endsWith(PROTOPE_TEMPLATE_PACKAGE_EXTENSION)
}

function isDiagramSourcePath(filePath: string): boolean {
  return filePath.toLowerCase().endsWith(DIAGRAM_SOURCE_EXTENSION)
}

async function showOpenError(filePath: string, error: unknown): Promise<void> {
  await dialog.showMessageBox({
    type: 'error',
    title: '打开文件失败',
    message: path.basename(filePath),
    detail: error instanceof Error ? error.message : String(error),
    buttons: ['知道了']
  })
}

async function openProtopeDocument(filePath: string): Promise<void> {
  const meta = await getProjectService().openDocument(filePath)
  getProjectService().setCurrentProject(meta)
  await startPreviewServerForProject(meta.path)
  const target = windowManager.createWindow()
  await notifyProjectOpened(meta, target)
}

async function addTemplateFile(filePath: string): Promise<void> {
  const target = windowManager.createWindow()
  const item = await templateLibraryService.add(filePath)
  await notifyTemplateAdded(item.name, target)
}

async function openDiagramSource(filePath: string): Promise<void> {
  const workspaceRoot = path.join(userDataPath, 'diagram-workspaces', randomUUID())
  await fs.mkdir(path.join(workspaceRoot, '图表'), { recursive: true })
  windowManager.createDiagramWindow({
    mode: 'standalone',
    projectRoot: workspaceRoot,
    projectName: path.basename(filePath, DIAGRAM_SOURCE_EXTENSION),
    documentPath: null,
    defaultDiagramPath: filePath
  })
}

async function openFileNow(rawPath: string): Promise<void> {
  const filePath = normalizeFilePath(rawPath)
  if (isSupportedProtopePath(filePath)) {
    await openProtopeDocument(filePath)
    return
  }
  if (isTemplatePath(filePath)) {
    await addTemplateFile(filePath)
    return
  }
  if (isDiagramSourcePath(filePath)) {
    await openDiagramSource(filePath)
  }
}

export function queueFileOpen(filePath: string): void {
  if (!filePath) return
  if (!ready) {
    pendingFiles.push(filePath)
    return
  }
  void openFileNow(filePath).catch((err) => void showOpenError(filePath, err))
}

export function hasQueuedFileOpens(): boolean {
  return pendingFiles.length > 0
}

export async function flushQueuedFileOpens(): Promise<void> {
  ready = true
  const files = pendingFiles.splice(0)
  for (const filePath of files) {
    await openFileNow(filePath).catch((err) => showOpenError(filePath, err))
  }
}

export function initFileOpenService(pathToUserData: string): void {
  userDataPath = pathToUserData
}

export function collectInitialFileOpenArgs(argv: string[]): void {
  for (const arg of argv) {
    if (isSupportedProtopePath(arg) || isTemplatePath(arg) || isDiagramSourcePath(arg)) {
      queueFileOpen(arg)
    }
  }
}
