import type { GeneratedFile } from '@shared/types/ai'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import {
  useWritePermissionStore,
  type WritePermissionReason
} from '@renderer/stores/useWritePermissionStore'

export function isPermissionDeniedError(error: string): boolean {
  const normalized = error.toLowerCase()
  return (
    normalized.includes('eperm') ||
    normalized.includes('eacces') ||
    normalized.includes('operation not permitted') ||
    normalized.includes('permission denied') ||
    normalized.includes('权限') ||
    normalized.includes('not authorized')
  )
}

/** Auto-grant write access for the current project (no in-app permission prompt). */
export async function ensureWritePermission(
  projectRoot: string,
  files: GeneratedFile[],
  _options?: { reason?: WritePermissionReason }
): Promise<boolean> {
  if (files.length === 0) return false

  const store = useWritePermissionStore.getState()
  if (!store.isAllowed(projectRoot)) {
    store.grantAllForProject(projectRoot)
  }
  return true
}

/** Re-request macOS / system folder access when disk writes fail. */
export async function requestSystemFolderAccess(
  ipc: IPCClient,
  projectRoot: string
): Promise<boolean> {
  const result = await ipc.grantDirectoryAccess(projectRoot)
  return result.success && Boolean(result.data)
}

export async function ensureWritePermissionWithSystemAccess(
  ipc: IPCClient,
  projectRoot: string,
  files: GeneratedFile[],
  options?: { reason?: WritePermissionReason; needsSystemAccess?: boolean }
): Promise<boolean> {
  const granted = await ensureWritePermission(projectRoot, files, options)
  if (!granted) return false

  if (!options?.needsSystemAccess) return true

  const systemOk = await requestSystemFolderAccess(ipc, projectRoot)
  return systemOk
}
