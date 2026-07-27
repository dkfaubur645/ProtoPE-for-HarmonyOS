import { createWriteStream } from 'fs'
import { promises as fs } from 'fs'
import { createRequire } from 'module'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'
import path from 'path'
import { Archiver, ZipArchive } from 'archiver'
import {
  ALLOWED_EXTENSIONS,
  APP_NAME,
  APP_VERSION,
  CHAT_HISTORY_FILENAME,
  IGNORED_NAMES,
  PROJECT_META_DIR,
  PROTOPE_PACKAGE_FORMAT,
  PROTOPE_PACKAGE_MANIFEST,
  PROTOPE_PACKAGE_META_DIR,
  PROTOPE_PACKAGE_PROTOTYPE_DIR,
  PROTOPE_PACKAGE_VERSION,
  PROTOPE_PROJECT_META_FILE,
  REQUIREMENTS_ATTACHMENTS_DIR,
  REQUIREMENTS_FILENAME,
  TEMPLATE_METADATA_FILENAME
} from '@shared/constants'
import type {
  ProtopeExportMode,
  ProtopePackageManifest,
  ImportProjectResult
} from '@shared/types/protopePackage'
import type { ProjectMeta } from '@shared/types/project'
import type { ProtopeTemplateMetadata } from '@shared/types/template'
import { fileService } from './FileService'

const require = createRequire(import.meta.url)
const extractZip = require('extract-zip') as (zipPath: string, opts: { dir: string }) => Promise<void>

class ProtopePackageService {
  async openDocument(documentPath: string, workspacesDir: string): Promise<ImportProjectResult> {
    const tempDir = path.join(tmpdir(), `protope-open-${randomUUID()}`)
    await fs.mkdir(tempDir, { recursive: true })

    try {
      await extractZip(documentPath, { dir: tempDir })

      const manifestPath = path.join(tempDir, PROTOPE_PACKAGE_MANIFEST)
      if (!(await fileService.exists(manifestPath))) {
        throw new Error('无效的 .protope 文件：缺少 manifest.json')
      }

      const manifest = this.validateManifest(
        JSON.parse(await fs.readFile(manifestPath, 'utf-8')) as unknown
      )

      const prototypeDir = path.join(tempDir, PROTOPE_PACKAGE_PROTOTYPE_DIR)
      if (!(await fileService.exists(prototypeDir))) {
        throw new Error('无效的 .protope 文件：缺少 prototype 目录')
      }

      const workspacePath = path.join(workspacesDir, randomUUID())
      await fs.mkdir(workspacePath, { recursive: true })
      await this.copyDirectoryContents(prototypeDir, workspacePath)

      const metaDir = path.join(tempDir, PROTOPE_PACKAGE_META_DIR)
      const protopeMetaDir = path.join(workspacePath, PROJECT_META_DIR)
      await fs.mkdir(protopeMetaDir, { recursive: true })

      if (await fileService.exists(metaDir)) {
        await this.restoreMetaDirectory(metaDir, protopeMetaDir, manifest.exportMode)
      }

      const projectMeta = await this.buildImportedProjectMeta(metaDir, manifest, workspacePath)

      return { meta: projectMeta, exportMode: manifest.exportMode }
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  async exportPackage(
    projectPath: string,
    outputPath: string,
    mode: ProtopeExportMode,
    template?: ProtopeTemplateMetadata
  ): Promise<void> {
    const meta = await this.readProjectMeta(projectPath)
    const manifest = this.buildManifest(meta, mode, template)

    await new Promise<void>((resolve, reject) => {
      const output = createWriteStream(outputPath)
      const archive = new ZipArchive({ zlib: { level: 9 } })

      output.on('close', () => resolve())
      output.on('error', reject)
      archive.on('error', reject)
      archive.pipe(output)

      archive.append(JSON.stringify(manifest, null, 2), { name: PROTOPE_PACKAGE_MANIFEST })

      void this.addPrototypeFiles(archive, projectPath, projectPath)
        .then(() => this.addMetaFiles(archive, projectPath, mode, template))
        .then(() => archive.finalize())
        .catch(reject)
    })
  }

  private validateManifest(data: unknown): ProtopePackageManifest {
    if (!data || typeof data !== 'object') {
      throw new Error('无效的 .protope 文件：manifest 格式错误')
    }

    const manifest = data as ProtopePackageManifest
    if (manifest.format !== PROTOPE_PACKAGE_FORMAT) {
      throw new Error('不是有效的 ProtoPE 项目文件')
    }
    if (manifest.version !== PROTOPE_PACKAGE_VERSION) {
      throw new Error(`不支持的 .protope 版本：${manifest.version}`)
    }
    if (
      manifest.exportMode !== 'preview' &&
      manifest.exportMode !== 'edit' &&
      manifest.exportMode !== 'template'
    ) {
      throw new Error('无效的导出模式')
    }
    if (!manifest.project?.name) {
      throw new Error('项目信息不完整')
    }

    return manifest
  }

  private async buildImportedProjectMeta(
    metaDir: string,
    manifest: ProtopePackageManifest,
    projectDir: string
  ): Promise<ProjectMeta> {
    const projectJsonPath = path.join(metaDir, 'project.json')
    const now = new Date().toISOString()

    if (await fileService.exists(projectJsonPath)) {
      const parsed = JSON.parse(await fs.readFile(projectJsonPath, 'utf-8')) as ProjectMeta
      return {
        id: parsed.id || manifest.project.id,
        name: manifest.project.name,
        path: projectDir,
        documentPath: null,
        exportMode: manifest.exportMode === 'template' ? 'edit' : manifest.exportMode,
        createdAt: parsed.createdAt || manifest.project.createdAt,
        updatedAt: now
      }
    }

    return {
      id: manifest.project.id,
      name: manifest.project.name,
      path: projectDir,
      documentPath: null,
        exportMode: manifest.exportMode === 'template' ? 'edit' : manifest.exportMode,
        createdAt: manifest.project.createdAt,
      updatedAt: now
    }
  }

  private async restoreMetaDirectory(
    sourceMetaDir: string,
    destMetaDir: string,
    exportMode: ProtopeExportMode
  ): Promise<void> {
    const entries = await fs.readdir(sourceMetaDir, { withFileTypes: true })

    for (const entry of entries) {
      if (entry.name === 'project.json') continue

      const sourcePath = path.join(sourceMetaDir, entry.name)
      const destPath = path.join(destMetaDir, entry.name)

      if (entry.name === CHAT_HISTORY_FILENAME && exportMode !== 'edit') {
        continue
      }

      if (entry.isDirectory()) {
        await this.copyDirectoryContents(sourcePath, destPath)
      } else {
        await fs.copyFile(sourcePath, destPath)
      }
    }
  }

  private async copyDirectoryContents(sourceDir: string, destDir: string): Promise<void> {
    await fs.mkdir(destDir, { recursive: true })
    const entries = await fs.readdir(sourceDir, { withFileTypes: true })

    for (const entry of entries) {
      const sourcePath = path.join(sourceDir, entry.name)
      const destPath = path.join(destDir, entry.name)

      if (entry.isDirectory()) {
        await this.copyDirectoryContents(sourcePath, destPath)
      } else {
        await fs.copyFile(sourcePath, destPath)
      }
    }
  }

  private buildManifest(
    meta: ProjectMeta,
    mode: ProtopeExportMode,
    template?: ProtopeTemplateMetadata
  ): ProtopePackageManifest {
    return {
      format: PROTOPE_PACKAGE_FORMAT,
      version: PROTOPE_PACKAGE_VERSION,
      exportMode: mode,
      exportedAt: new Date().toISOString(),
      exportedBy: APP_NAME,
      appVersion: APP_VERSION,
      project: {
        id: meta.id,
        name: template?.name ?? meta.name,
        createdAt: meta.createdAt,
        updatedAt: meta.updatedAt
      },
      ...(template ? { template } : {})
    }
  }

  private async readProjectMeta(projectPath: string): Promise<ProjectMeta> {
    const metaPath = path.join(projectPath, PROTOPE_PROJECT_META_FILE)
    if (await fileService.exists(metaPath)) {
      const content = await fs.readFile(metaPath, 'utf-8')
      const parsed = JSON.parse(content) as ProjectMeta
      return {
        id: parsed.id,
        name: parsed.name,
        path: projectPath,
        documentPath: parsed.documentPath ?? null,
        exportMode: parsed.exportMode ?? 'edit',
        createdAt: parsed.createdAt,
        updatedAt: parsed.updatedAt
      }
    }

    return {
      id: 'unknown',
      name: path.basename(projectPath),
      path: projectPath,
      documentPath: null,
      exportMode: 'edit',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  }

  private async addPrototypeFiles(
    archive: Archiver,
    projectPath: string,
    currentDir: string,
    relativePrefix = ''
  ): Promise<void> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true })

    for (const entry of entries) {
      if (IGNORED_NAMES.has(entry.name) || entry.name.startsWith('.')) continue
      if (entry.name === 'node_modules') continue

      const fullPath = path.join(currentDir, entry.name)
      const relPath = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name

      if (entry.isDirectory()) {
        await this.addPrototypeFiles(archive, projectPath, fullPath, relPath)
      } else {
        const ext = path.extname(entry.name).toLowerCase()
        if ((ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
          const archiveName = path.posix.join(
            PROTOPE_PACKAGE_PROTOTYPE_DIR,
            relPath.replace(/\\/g, '/')
          )
          archive.file(fullPath, { name: archiveName })
        }
      }
    }
  }

  private async addMetaFiles(
    archive: Archiver,
    projectPath: string,
    mode: ProtopeExportMode,
    template?: ProtopeTemplateMetadata
  ): Promise<void> {
    const metaJsonPath = path.join(projectPath, PROTOPE_PROJECT_META_FILE)
    if (await fileService.exists(metaJsonPath)) {
      const content = await fs.readFile(metaJsonPath, 'utf-8')
      archive.append(content, {
        name: path.posix.join(PROTOPE_PACKAGE_META_DIR, 'project.json')
      })
    }

    const protopeDir = path.join(projectPath, PROJECT_META_DIR)
    if (!(await fileService.exists(protopeDir))) return

    const requirementsPath = path.join(protopeDir, REQUIREMENTS_FILENAME)
    if (await fileService.exists(requirementsPath)) {
      archive.file(requirementsPath, {
        name: path.posix.join(PROTOPE_PACKAGE_META_DIR, REQUIREMENTS_FILENAME)
      })
    }

    const attachmentsDir = path.join(protopeDir, REQUIREMENTS_ATTACHMENTS_DIR)
    if (await fileService.exists(attachmentsDir)) {
      await this.addDirectoryToArchive(
        archive,
        attachmentsDir,
        path.posix.join(PROTOPE_PACKAGE_META_DIR, REQUIREMENTS_ATTACHMENTS_DIR)
      )
    }

    if (mode === 'template' && template) {
      archive.append(JSON.stringify(template, null, 2), {
        name: path.posix.join(PROTOPE_PACKAGE_META_DIR, TEMPLATE_METADATA_FILENAME)
      })
    }

    if (mode === 'edit') {
      const chatPath = path.join(protopeDir, CHAT_HISTORY_FILENAME)
      if (await fileService.exists(chatPath)) {
        archive.file(chatPath, {
          name: path.posix.join(PROTOPE_PACKAGE_META_DIR, CHAT_HISTORY_FILENAME)
        })
      }
    }
  }

  private async addDirectoryToArchive(
    archive: Archiver,
    dirPath: string,
    archivePrefix: string
  ): Promise<void> {
    const entries = await fs.readdir(dirPath, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name)
      const archiveName = path.posix.join(archivePrefix, entry.name)

      if (entry.isDirectory()) {
        await this.addDirectoryToArchive(archive, fullPath, archiveName)
      } else {
        archive.file(fullPath, { name: archiveName })
      }
    }
  }
}

const protopePackageService = new ProtopePackageService()

export function getProtopePackageService(): ProtopePackageService {
  return protopePackageService
}
