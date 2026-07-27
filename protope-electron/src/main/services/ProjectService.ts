import { promises as fs } from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import { fileService } from './FileService'
import { getProtopePackageService } from './ProtopePackageService'
import type {
  CreateProjectPayload,
  ExportHtmlProjectResult,
  ProjectMeta,
  ProjectTree,
  SaveDocumentOptions,
  SaveProjectResult
} from '@shared/types/project'
import type { ProtopeExportMode } from '@shared/types/protopePackage'
import {
  ALLOWED_EXTENSIONS,
  IGNORED_NAMES,
  PROTOPE_IMPORTABLE_PACKAGE_EXTENSIONS,
  PROTOPE_PACKAGE_EXTENSION,
  PROTOPE_PACKAGE_EXTENSIONS,
  PROTOPE_PREVIEW_PACKAGE_EXTENSION,
  PROTOPE_TEMPLATE_PACKAGE_EXTENSION
} from '@shared/constants'
import { DEFAULT_PROJECT_FILES } from '@shared/project/defaultProjectFiles'
import { PREVIEW_LOCKED_READONLY_MESSAGE } from '@shared/project/permissions'

const RECENT_PROJECTS_FILE = 'recent-projects.json'
const PROJECT_META_FILE = '.protope.json'

function sanitizeFolderName(name: string): string {
  const sanitized = name
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
  return sanitized || '未命名项目'
}

export class ProjectService {
  private currentProject: ProjectMeta | null = null
  private recentProjectsPath: string
  private workspacesDir: string

  constructor(userDataPath: string) {
    this.recentProjectsPath = path.join(userDataPath, RECENT_PROJECTS_FILE)
    this.workspacesDir = path.join(userDataPath, 'workspaces')
  }

  getCurrentProject(): ProjectMeta | null {
    return this.currentProject
  }

  setCurrentProject(meta: ProjectMeta | null): void {
    this.currentProject = meta
  }

  async createUntitledProject(payload?: CreateProjectPayload): Promise<ProjectMeta> {
    const workspacePath = path.join(this.workspacesDir, randomUUID())
    await fs.mkdir(workspacePath, { recursive: true })

    for (const [filename, content] of Object.entries(DEFAULT_PROJECT_FILES)) {
      await fileService.writeFile(path.join(workspacePath, filename), content)
    }

    const meta: ProjectMeta = {
      id: randomUUID(),
      name: payload?.name ?? '未命名项目',
      path: workspacePath,
      documentPath: null,
      exportMode: 'edit',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    await this.writeWorkspaceMeta(meta)
    this.currentProject = meta
    return meta
  }

  async openDocument(documentPath: string, options?: { asTemplateCopy?: boolean }): Promise<ProjectMeta> {
    const isPreviewDocument = documentPath.toLowerCase().endsWith(PROTOPE_PREVIEW_PACKAGE_EXTENSION)
    const isTemplateDocument = documentPath.toLowerCase().endsWith(PROTOPE_TEMPLATE_PACKAGE_EXTENSION)
    const allowedExtensions = options?.asTemplateCopy
      ? PROTOPE_IMPORTABLE_PACKAGE_EXTENSIONS
      : PROTOPE_PACKAGE_EXTENSIONS
    const isPackageDocument = (allowedExtensions as readonly string[]).some((ext) =>
      documentPath.toLowerCase().endsWith(ext)
    )
    if (!isPackageDocument) {
      throw new Error(options?.asTemplateCopy ? '请选择 .protopet 模板文件' : '请选择 .protope 或 .protopep 文件')
    }

    if (isTemplateDocument && !options?.asTemplateCopy) {
      throw new Error('模板文件请通过模板管理添加')
    }

    if (!(await fileService.exists(documentPath))) {
      throw new Error('文件不存在或已被移动')
    }

    const opened = await getProtopePackageService().openDocument(documentPath, this.workspacesDir)
    const meta: ProjectMeta = {
      ...opened.meta,
      documentPath: options?.asTemplateCopy ? null : documentPath,
      exportMode: isPreviewDocument ? 'preview' : 'edit'
    }

    await this.writeWorkspaceMeta(meta)
    this.currentProject = meta
    if (!options?.asTemplateCopy) {
      await this.addToRecent(meta)
    }
    return meta
  }

  async getProjectTree(): Promise<ProjectTree | null> {
    if (!this.currentProject) return null

    const nodes = await fileService.listTree(this.currentProject.path)
    return {
      root: this.currentProject.path,
      nodes
    }
  }

  async saveDocument(documentPath: string, options?: SaveDocumentOptions): Promise<SaveProjectResult> {
    if (!this.currentProject) {
      throw new Error('没有打开的项目')
    }

    const isPackagingExport = options?.packageMode !== undefined
    if (!isPackagingExport && this.currentProject.exportMode === 'preview') {
      throw new Error(PREVIEW_LOCKED_READONLY_MESSAGE)
    }

    const packageMode = options?.packageMode ?? this.currentProject.exportMode

    this.currentProject.documentPath = documentPath
    if (options?.packageMode && options.packageMode !== 'template') {
      this.currentProject.exportMode = options.packageMode
    }
    this.currentProject.updatedAt = new Date().toISOString()
    await this.writeWorkspaceMeta(this.currentProject)

    await getProtopePackageService().exportPackage(
      this.currentProject.path,
      documentPath,
      packageMode,
      options?.template
    )

    await this.addToRecent(this.currentProject)
    return { documentPath }
  }

  async exportHtmlProject(parentDir: string): Promise<ExportHtmlProjectResult> {
    if (!this.currentProject) {
      throw new Error('没有打开的项目')
    }

    if (this.currentProject.exportMode === 'preview') {
      throw new Error(PREVIEW_LOCKED_READONLY_MESSAGE)
    }

    const exportPath = await this.resolveAvailableExportPath(
      parentDir,
      sanitizeFolderName(this.currentProject.name)
    )
    await this.copyHtmlProjectFiles(
      this.currentProject.path,
      exportPath,
      path.resolve(this.currentProject.path),
      path.resolve(exportPath)
    )
    return { exportPath }
  }

  private async resolveAvailableExportPath(parentDir: string, baseName: string): Promise<string> {
    let candidate = path.join(parentDir, baseName)
    let suffix = 2
    while (await fileService.exists(candidate)) {
      candidate = path.join(parentDir, `${baseName} ${suffix}`)
      suffix += 1
    }
    return candidate
  }

  private async copyHtmlProjectFiles(
    currentDir: string,
    targetDir: string,
    sourceRoot: string,
    exportRoot: string
  ): Promise<void> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true })

    for (const entry of entries) {
      if (IGNORED_NAMES.has(entry.name) || entry.name.startsWith('.')) continue

      const sourcePath = path.join(currentDir, entry.name)
      const resolvedSourcePath = path.resolve(sourcePath)
      if (resolvedSourcePath === exportRoot || fileService.isDescendant(exportRoot, resolvedSourcePath)) {
        continue
      }
      if (!fileService.isDescendant(sourceRoot, resolvedSourcePath) && resolvedSourcePath !== sourceRoot) {
        continue
      }

      const targetPath = path.join(targetDir, entry.name)
      if (entry.isDirectory()) {
        await this.copyHtmlProjectFiles(sourcePath, targetPath, sourceRoot, exportRoot)
      } else {
        const ext = path.extname(entry.name).toLowerCase()
        if ((ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
          await fs.mkdir(path.dirname(targetPath), { recursive: true })
          await fs.copyFile(sourcePath, targetPath)
        }
      }
    }
  }

  private async writeWorkspaceMeta(meta: ProjectMeta): Promise<void> {
    await fileService.writeFile(
      path.join(meta.path, PROJECT_META_FILE),
      JSON.stringify(meta, null, 2)
    )
  }

  async getRecentProjects(): Promise<ProjectMeta[]> {
    try {
      const content = await fs.readFile(this.recentProjectsPath, 'utf-8')
      const projects = JSON.parse(content) as ProjectMeta[]
      const valid: ProjectMeta[] = []

      for (const project of projects) {
        const documentPath = this.resolveRecentDocumentPath(project)
        if (!documentPath || !(await fileService.exists(documentPath))) continue

        valid.push({
          ...project,
          documentPath,
          path: documentPath,
          name: this.resolveRecentDisplayName(documentPath, project.name)
        })
      }

      const trimmed = valid.slice(0, 10)
      if (trimmed.length !== projects.length) {
        await this.persistRecentList(trimmed)
      }

      return trimmed
    } catch {
      return []
    }
  }

  private resolveRecentDocumentPath(project: ProjectMeta): string | null {
    const candidate = project.documentPath ?? project.path
    if (!candidate) return null
    if (!(PROTOPE_PACKAGE_EXTENSIONS as readonly string[]).some((ext) => candidate.toLowerCase().endsWith(ext))) return null
    return candidate
  }

  private resolveRecentDisplayName(documentPath: string, storedName?: string): string {
    const trimmed = storedName?.trim()
    if (trimmed && trimmed !== '未命名项目') return trimmed
    const extension = documentPath.toLowerCase().endsWith(PROTOPE_PREVIEW_PACKAGE_EXTENSION)
      ? PROTOPE_PREVIEW_PACKAGE_EXTENSION
      : documentPath.toLowerCase().endsWith(PROTOPE_TEMPLATE_PACKAGE_EXTENSION)
        ? PROTOPE_TEMPLATE_PACKAGE_EXTENSION
        : PROTOPE_PACKAGE_EXTENSION
    const base = path.basename(documentPath, extension).trim()
    return base || trimmed || '未命名项目'
  }

  private async persistRecentList(projects: ProjectMeta[]): Promise<void> {
    const dir = path.dirname(this.recentProjectsPath)
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(this.recentProjectsPath, JSON.stringify(projects, null, 2))
  }

  private async addToRecent(project: ProjectMeta): Promise<void> {
    if (!project.documentPath) return

    const recent = await this.getRecentProjects()
    const filtered = recent.filter((p) => p.documentPath !== project.documentPath)
    const entry: ProjectMeta = {
      ...project,
      path: project.documentPath,
      name: this.resolveRecentDisplayName(project.documentPath, project.name)
    }
    filtered.unshift(entry)

    await this.persistRecentList(filtered.slice(0, 10))
  }

  setExportMode(mode: ProtopeExportMode): void {
    if (this.currentProject) {
      this.currentProject.exportMode = mode
    }
  }
}

let projectServiceInstance: ProjectService | null = null

export function initProjectService(userDataPath: string): ProjectService {
  projectServiceInstance = new ProjectService(userDataPath)
  return projectServiceInstance
}

export function getProjectService(): ProjectService {
  if (!projectServiceInstance) {
    throw new Error('ProjectService not initialized')
  }
  return projectServiceInstance
}
