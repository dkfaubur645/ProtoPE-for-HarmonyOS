import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/types/file-tree'
import type { ApplyGenerationPayload, ApplyGenerationResult } from '@shared/types/ai'
import { fileGenerationEngine } from '../../ai/FileGenerationEngine'
import { fileWatcherService } from '../../services/FileWatcher'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail<T = void>(error: string): IPCResponse<T> {
  return { success: false, error }
}

export function registerGenerationHandlers(): void {
  ipcMain.handle(
    IPC_CHANNELS.GENERATION_APPLY,
    async (_, payload: ApplyGenerationPayload): Promise<IPCResponse<ApplyGenerationResult>> => {
      try {
        const result = await fileGenerationEngine.applyFiles(payload)
        return ok(result)
      } catch (err) {
        return fail(String(err))
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.GENERATION_APPLY_FROM_AI,
    async (
      _,
      payload: { projectRoot: string; aiOutput: string; conflictStrategy?: ApplyGenerationPayload['conflictStrategy'] }
    ) => {
      try {
        const result = await fileGenerationEngine.applyFromAIOutput(
          payload.projectRoot,
          payload.aiOutput,
          payload.conflictStrategy
        )
        return ok(result)
      } catch (err) {
        return fail(String(err))
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.FILE_WATCH_START, async (_, rootPath: string) => {
    try {
      fileWatcherService.start(rootPath)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_WATCH_STOP, async () => {
    try {
      fileWatcherService.stop()
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })
}
