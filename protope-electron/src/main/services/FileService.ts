import { promises as fs } from 'fs'
import path from 'path'
import { ALLOWED_EXTENSIONS, IGNORED_NAMES } from '@shared/constants'
import type { FileTreeNode } from '@shared/types/file-tree'

export class FileService {
  async readFile(filePath: string): Promise<string> {
    return fs.readFile(filePath, 'utf-8')
  }

  async readBinaryFile(filePath: string): Promise<Buffer> {
    return fs.readFile(filePath)
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, content, 'utf-8')
  }

  async writeBinaryFile(filePath: string, data: Buffer): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, data)
  }

  async deletePath(targetPath: string): Promise<void> {
    const stat = await fs.stat(targetPath)
    if (stat.isDirectory()) {
      await fs.rm(targetPath, { recursive: true })
    } else {
      await fs.unlink(targetPath)
    }
  }

  async renamePath(oldPath: string, newPath: string): Promise<void> {
    await fs.mkdir(path.dirname(newPath), { recursive: true })
    await fs.rename(oldPath, newPath)
  }

  async movePath(sourcePath: string, destinationPath: string): Promise<void> {
    if (sourcePath === destinationPath) return
    if (this.isDescendant(sourcePath, destinationPath)) {
      throw new Error('Cannot move a folder into itself or its descendant')
    }
    await fs.mkdir(path.dirname(destinationPath), { recursive: true })
    await fs.rename(sourcePath, destinationPath)
  }

  async copyPath(sourcePath: string, destinationPath: string): Promise<void> {
    const stat = await fs.stat(sourcePath)
    if (stat.isDirectory()) {
      await this.copyDirectory(sourcePath, destinationPath)
    } else {
      await fs.mkdir(path.dirname(destinationPath), { recursive: true })
      await fs.copyFile(sourcePath, destinationPath)
    }
  }

  async createFile(filePath: string, content = ''): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, content, 'utf-8')
  }

  async createDirectory(dirPath: string): Promise<void> {
    await fs.mkdir(dirPath, { recursive: true })
  }

  async listTree(rootPath: string): Promise<FileTreeNode[]> {
    return this.readDirectory(rootPath)
  }

  /** @deprecated use listTree */
  async listDirectory(dirPath: string): Promise<FileTreeNode[]> {
    return this.listTree(dirPath)
  }

  async exists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath)
      return true
    } catch {
      return false
    }
  }

  async statPath(
    filePath: string
  ): Promise<{ isDirectory: boolean; isFile: boolean; size: number }> {
    const stat = await fs.stat(filePath)
    return {
      isDirectory: stat.isDirectory(),
      isFile: stat.isFile(),
      size: stat.size
    }
  }

  isDescendant(ancestorPath: string, descendantPath: string): boolean {
    const relative = path.relative(ancestorPath, descendantPath)
    return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
  }

  private async copyDirectory(source: string, dest: string): Promise<void> {
    await fs.mkdir(dest, { recursive: true })
    const entries = await fs.readdir(source, { withFileTypes: true })
    for (const entry of entries) {
      if (IGNORED_NAMES.has(entry.name) || entry.name.startsWith('.')) continue
      const src = path.join(source, entry.name)
      const dst = path.join(dest, entry.name)
      if (entry.isDirectory()) {
        await this.copyDirectory(src, dst)
      } else {
        const ext = path.extname(entry.name).toLowerCase()
        if (ALLOWED_EXTENSIONS.includes(ext as typeof ALLOWED_EXTENSIONS[number])) {
          await fs.copyFile(src, dst)
        }
      }
    }
  }

  private async readDirectory(dirPath: string): Promise<FileTreeNode[]> {
    const entries = await fs.readdir(dirPath, { withFileTypes: true })
    const nodes: FileTreeNode[] = []

    for (const entry of entries) {
      if (IGNORED_NAMES.has(entry.name) || entry.name.startsWith('.')) continue

      const fullPath = path.join(dirPath, entry.name)

      if (entry.isDirectory()) {
        const children = await this.readDirectory(fullPath)
        nodes.push({
          id: fullPath,
          name: entry.name,
          path: fullPath,
          type: 'directory',
          children
        })
      } else {
        const ext = path.extname(entry.name).toLowerCase()
        if (ALLOWED_EXTENSIONS.includes(ext as typeof ALLOWED_EXTENSIONS[number])) {
          nodes.push({
            id: fullPath,
            name: entry.name,
            path: fullPath,
            type: 'file',
            extension: ext
          })
        }
      }
    }

    return nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'directory' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  }
}

export const fileService = new FileService()
