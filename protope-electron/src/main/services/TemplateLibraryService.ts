import { promises as fs } from 'fs'
import { createRequire } from 'module'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'
import path from 'path'
import {
  PROTOPE_PACKAGE_EXTENSION,
  PROTOPE_TEMPLATE_PACKAGE_EXTENSION,
  PROTOPE_TEMPLATE_SOURCE_EXTENSIONS,
  PROTOPE_PACKAGE_MANIFEST,
  PROTOPE_PACKAGE_META_DIR,
  TEMPLATE_LIBRARY_DIR,
  TEMPLATE_LIBRARY_INDEX,
  TEMPLATE_METADATA_FILENAME
} from '@shared/constants'
import type { ProtopePackageManifest } from '@shared/types/protopePackage'
import type { ProtopeTemplateMetadata, TemplateLibraryItem } from '@shared/types/template'

const require = createRequire(import.meta.url)
const extractZip = require('extract-zip') as (zipPath: string, opts: { dir: string }) => Promise<void>

class TemplateLibraryService {
  private templatesDir = ''
  private indexPath = ''

  init(userDataPath: string): void {
    this.templatesDir = path.join(userDataPath, TEMPLATE_LIBRARY_DIR)
    this.indexPath = path.join(this.templatesDir, TEMPLATE_LIBRARY_INDEX)
  }

  async list(): Promise<TemplateLibraryItem[]> {
    await this.ensureReady()
    return this.readIndex()
  }

  async add(sourcePath: string): Promise<TemplateLibraryItem> {
    await this.ensureReady()
    if (!(PROTOPE_TEMPLATE_SOURCE_EXTENSIONS as readonly string[]).includes(path.extname(sourcePath).toLowerCase())) {
      throw new Error('请选择 .protopet 模板文件')
    }

    const metadata = await this.readTemplateMetadata(sourcePath)
    const now = new Date().toISOString()
    const id = randomUUID()
    const fileName = `${id}${PROTOPE_TEMPLATE_PACKAGE_EXTENSION}`
    const filePath = path.join(this.templatesDir, fileName)
    await fs.copyFile(sourcePath, filePath)

    const item: TemplateLibraryItem = {
      id,
      fileName,
      filePath,
      sourcePath,
      name: metadata.name,
      description: metadata.description,
      styleSummary: metadata.styleSummary,
      createdAt: metadata.createdAt || now,
      updatedAt: now
    }

    const items = await this.readIndex()
    await this.writeIndex([item, ...items])
    return item
  }

  async remove(id: string): Promise<void> {
    await this.ensureReady()
    const items = await this.readIndex()
    const target = items.find((item) => item.id === id)
    if (!target) return

    await fs.rm(target.filePath, { force: true }).catch(() => undefined)
    await this.writeIndex(items.filter((item) => item.id !== id))
  }

  private async ensureReady(): Promise<void> {
    if (!this.templatesDir || !this.indexPath) {
      throw new Error('模板库服务尚未初始化')
    }
    await fs.mkdir(this.templatesDir, { recursive: true })
  }

  private async readIndex(): Promise<TemplateLibraryItem[]> {
    try {
      const content = await fs.readFile(this.indexPath, 'utf-8')
      const parsed = JSON.parse(content) as TemplateLibraryItem[]
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  private async writeIndex(items: TemplateLibraryItem[]): Promise<void> {
    await fs.writeFile(this.indexPath, JSON.stringify(items, null, 2), 'utf-8')
  }

  private async readTemplateMetadata(sourcePath: string): Promise<ProtopeTemplateMetadata> {
    const tempDir = path.join(tmpdir(), `protope-template-${randomUUID()}`)
    await fs.mkdir(tempDir, { recursive: true })

    try {
      await extractZip(sourcePath, { dir: tempDir })
      const manifest = await this.readManifest(tempDir)
      const template = await this.readMetaTemplate(tempDir)
      const now = new Date().toISOString()
      const fallbackName = path.basename(sourcePath, path.extname(sourcePath))

      return {
        name: template?.name || manifest?.template?.name || manifest?.project?.name || fallbackName,
        description: template?.description ?? manifest?.template?.description,
        styleSummary: template?.styleSummary || manifest?.template?.styleSummary || '该模板未包含设计风格摘要。',
        createdAt: template?.createdAt || manifest?.template?.createdAt || manifest?.exportedAt || now
      }
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  private async readManifest(tempDir: string): Promise<ProtopePackageManifest | null> {
    try {
      const content = await fs.readFile(path.join(tempDir, PROTOPE_PACKAGE_MANIFEST), 'utf-8')
      return JSON.parse(content) as ProtopePackageManifest
    } catch {
      return null
    }
  }

  private async readMetaTemplate(tempDir: string): Promise<ProtopeTemplateMetadata | null> {
    try {
      const content = await fs.readFile(
        path.join(tempDir, PROTOPE_PACKAGE_META_DIR, TEMPLATE_METADATA_FILENAME),
        'utf-8'
      )
      return JSON.parse(content) as ProtopeTemplateMetadata
    } catch {
      return null
    }
  }
}

export const templateLibraryService = new TemplateLibraryService()
export function initTemplateLibraryService(userDataPath: string): void {
  templateLibraryService.init(userDataPath)
}
