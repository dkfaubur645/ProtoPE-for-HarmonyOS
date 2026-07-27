import chokidar, { type FSWatcher } from 'chokidar'
import path from 'path'
import { BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { FileChangeEvent } from '@shared/types/ai'
import { IGNORED_NAMES } from '@shared/constants'

const WATCH_IGNORE = [
  /(^|[/\\])\../,
  /node_modules/,
  /\.git/,
  /[/\\]out[/\\]/,
  /[/\\]dist[/\\]/
]

export class FileWatcherService {
  private watcher: FSWatcher | null = null
  private rootPath: string | null = null

  start(rootPath: string): void {
    this.stop()
    this.rootPath = rootPath

    this.watcher = chokidar.watch(rootPath, {
      ignored: WATCH_IGNORE,
      ignoreInitial: true,
      persistent: true,
      depth: 99,
      awaitWriteFinish: {
        stabilityThreshold: 200,
        pollInterval: 50
      }
    })

    const emit = (event: FileChangeEvent['event'], filePath: string) => {
      if (this.shouldIgnore(filePath)) return

      const payload: FileChangeEvent = {
        event,
        path: filePath,
        rootPath
      }

      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) {
          win.webContents.send(IPC_CHANNELS.FILE_CHANGED, payload)
        }
      }
    }

    this.watcher
      .on('add', (p) => emit('add', p))
      .on('change', (p) => emit('change', p))
      .on('unlink', (p) => emit('unlink', p))
      .on('addDir', (p) => emit('addDir', p))
      .on('unlinkDir', (p) => emit('unlinkDir', p))
      .on('error', (err) => console.error('[FileWatcher]', err))
  }

  stop(): void {
    if (this.watcher) {
      void this.watcher.close()
      this.watcher = null
    }
    this.rootPath = null
  }

  get watching(): boolean {
    return this.watcher !== null
  }

  get currentRoot(): string | null {
    return this.rootPath
  }

  private shouldIgnore(filePath: string): boolean {
    const base = path.basename(filePath)
    if (IGNORED_NAMES.has(base)) return true
    if (base.startsWith('.')) return true
    return false
  }
}

export const fileWatcherService = new FileWatcherService()
