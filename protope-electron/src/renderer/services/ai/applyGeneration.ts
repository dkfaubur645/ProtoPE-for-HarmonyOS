import type { GeneratedFile, ApplyGenerationPayload, ApplyGenerationResult } from '@shared/types/ai'
import { joinPath, pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { useAppStore } from '@renderer/stores/useAppStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import {
  ensureWritePermissionWithSystemAccess,
  isPermissionDeniedError
} from '@renderer/services/ai/writePermission'
import {
  normalizeGeneratedToCanonical,
  resolveCanonicalProjectFiles
} from '@shared/ai/projectFiles'
import { findDefaultHtmlPath } from '@shared/preview/findDefaultHtmlPath'
import { mergeCssContent } from '@shared/ai/cssMerge'

export interface ApplyGenerationDeps {
  ipc?: IPCClient
  applyFiles: (
    payload: ApplyGenerationPayload
  ) => Promise<{ success: boolean; data?: ApplyGenerationResult; error?: string }>
  refreshTree: () => Promise<void>
  syncFileContent: (
    path: string,
    content: string,
    options?: { activate?: boolean; fromGeneration?: boolean }
  ) => void
  openFile: (path: string) => Promise<boolean>
  refreshPreview: () => void
  bumpPreviewContent: () => void
  onApplyError?: (errors: Array<{ path: string; error: string }>) => void
  onPermissionDenied?: (filePaths: string[]) => void
}

function resolveProjectPreviewHtmlPath(
  rootPath: string,
  written: string[],
  filesToWrite: GeneratedFile[]
): string | null {
  const normalize = (value: string) => value.replace(/\\/g, '/')
  const currentPreviewPath = useAppStore.getState().previewHtmlPath
  if (currentPreviewPath && written.some((filePath) => pathsEqual(filePath, currentPreviewPath))) {
    return currentPreviewPath
  }

  const activeEditorTab = useEditorStore.getState().getActiveTab()
  if (
    activeEditorTab?.path.toLowerCase().endsWith('.html') &&
    written.some((filePath) => pathsEqual(filePath, activeEditorTab.path))
  ) {
    return activeEditorTab.path
  }

  const firstWrittenHtml = written.find((filePath) => filePath.toLowerCase().endsWith('.html'))
  if (firstWrittenHtml) return firstWrittenHtml

  const indexInBatch = filesToWrite.find((file) => normalize(file.path).toLowerCase() === 'index.html')
  if (indexInBatch) return joinPath(rootPath, indexInBatch.path)

  const fromTree = findDefaultHtmlPath(useFileTreeStore.getState().tree)
  if (fromTree) return fromTree

  return joinPath(rootPath, 'index.html')
}

function syncPreviewToTargetHtml(
  rootPath: string,
  written: string[],
  filesToWrite: GeneratedFile[],
  options?: { forceReload?: boolean }
): string | null {
  const indexHtmlPath = resolveProjectPreviewHtmlPath(rootPath, written, filesToWrite)
  if (!indexHtmlPath) return null

  useAppStore.getState().setPreviewTarget(indexHtmlPath, '')
  usePreviewTabsStore.getState().openFile(indexHtmlPath)
  useFileTreeStore.getState().setSelectedPath(indexHtmlPath)

  if (options?.forceReload) {
    useAppStore.getState().refreshPreview()
  }

  return indexHtmlPath
}

export interface ApplyGenerationOutcome {
  /** 已写入磁盘的绝对路径列表（兼容旧返回值，可直接当 string[] 使用） */
  written: string[]
  /** 解析到的文件总数（normalize 前） */
  inputCount: number
  /** normalize 后准备写入的数量 */
  normalizedCount: number
  /** apply 失败的文件错误 */
  errors: Array<{ path: string; error: string }>
  /** 是否触发了权限拒绝 */
  permissionDenied: boolean
}

function makeOutcome(partial: Partial<ApplyGenerationOutcome>): ApplyGenerationOutcome {
  return {
    written: [],
    inputCount: 0,
    normalizedCount: 0,
    errors: [],
    permissionDenied: false,
    ...partial
  }
}

export async function applyGeneratedFiles(
  files: GeneratedFile[],
  rootPath: string,
  deps: ApplyGenerationDeps,
  options?: {
    incremental?: boolean
    needsSystemAccess?: boolean
    retryAfterPermission?: boolean
    projectWebFiles?: Array<{ path: string; content: string }>
    /** Skip editor/preview/tree refresh during streaming (disk write only). */
    deferUiSync?: boolean
  }
): Promise<string[]> {
  const outcome = await applyGeneratedFilesWithOutcome(files, rootPath, deps, options)
  return outcome.written
}

export async function applyGeneratedFilesWithOutcome(
  files: GeneratedFile[],
  rootPath: string,
  deps: ApplyGenerationDeps,
  options?: {
    incremental?: boolean
    needsSystemAccess?: boolean
    retryAfterPermission?: boolean
    projectWebFiles?: Array<{ path: string; content: string }>
    deferUiSync?: boolean
  }
): Promise<ApplyGenerationOutcome> {
  if (files.length === 0) return makeOutcome({ inputCount: 0, normalizedCount: 0 })

  const inputCount = files.length

  const filesToWrite = options?.projectWebFiles?.length
    ? normalizeGeneratedToCanonical(
        files,
        resolveCanonicalProjectFiles(options.projectWebFiles)
      )
    : files

  const normalizedCount = filesToWrite.length

  if (filesToWrite.length === 0) {
    return makeOutcome({ inputCount, normalizedCount: 0 })
  }

  // Merge AI-emitted CSS with existing on-disk CSS at the selector/at-rule level
  // so the AI doesn't have to re-emit every rule of the existing stylesheet.
  // Skip during streaming-incremental flushes (CSS will be flushed once at the end).
  const shouldMergeCss = !options?.incremental && Boolean(options?.projectWebFiles?.length)
  const cssFilesToMerge = shouldMergeCss
    ? filesToWrite.filter((file) => /\.css$/i.test(file.path))
    : []

  if (cssFilesToMerge.length > 0 && options?.projectWebFiles) {
    const existingByPath = new Map<string, string>()
    for (const projectFile of options.projectWebFiles) {
      existingByPath.set(projectFile.path.replace(/\\/g, '/'), projectFile.content)
    }
    for (const file of cssFilesToMerge) {
      const normalizedPath = file.path.replace(/\\/g, '/')
      const existingContent = existingByPath.get(normalizedPath)
      if (typeof existingContent === 'string' && existingContent.trim().length > 0) {
        try {
          file.content = mergeCssContent(existingContent, file.content)
        } catch (mergeError) {
          console.warn('[ProtoPE.applyGen] mergeCssContent failed, keeping new CSS', mergeError)
        }
      }
    }
  }

  const canWrite = deps.ipc
    ? await ensureWritePermissionWithSystemAccess(deps.ipc, rootPath, filesToWrite, {
        needsSystemAccess: options?.needsSystemAccess
      })
    : true

  if (!canWrite) {
    deps.onPermissionDenied?.(filesToWrite.map((file) => file.path))
    return makeOutcome({ inputCount, normalizedCount, permissionDenied: true })
  }

  const result = await deps.applyFiles({
    projectRoot: rootPath,
    files: filesToWrite,
    conflictStrategy: 'overwrite'
  })

  if (!result.success || !result.data) {
    const error = result.error ?? 'Apply failed'
    if (deps.ipc && !options?.retryAfterPermission && isPermissionDeniedError(error)) {
      const retryGranted = await ensureWritePermissionWithSystemAccess(deps.ipc, rootPath, filesToWrite, {
        reason: 'system-access',
        needsSystemAccess: true
      })
      if (retryGranted) {
        return applyGeneratedFilesWithOutcome(files, rootPath, deps, {
          ...options,
          needsSystemAccess: false,
          retryAfterPermission: true
        })
      }
      deps.onPermissionDenied?.(filesToWrite.map((file) => file.path))
      return makeOutcome({ inputCount, normalizedCount, permissionDenied: true })
    }

    deps.onApplyError?.([{ path: '', error }])
    return makeOutcome({ inputCount, normalizedCount, errors: [{ path: '', error }] })
  }

  const { written, errors } = result.data

  if (errors.length > 0) {
    const permissionErrors = errors.filter((item) => isPermissionDeniedError(item.error))
    if (permissionErrors.length > 0 && deps.ipc && !options?.retryAfterPermission) {
      const retryGranted = await ensureWritePermissionWithSystemAccess(deps.ipc, rootPath, filesToWrite, {
        reason: 'system-access',
        needsSystemAccess: true
      })
      if (retryGranted) {
        return applyGeneratedFilesWithOutcome(files, rootPath, deps, {
          ...options,
          needsSystemAccess: false,
          retryAfterPermission: true
        })
      }
      deps.onPermissionDenied?.(filesToWrite.map((file) => file.path))
      return makeOutcome({ inputCount, normalizedCount, permissionDenied: true, errors })
    }

    deps.onApplyError?.(errors)
  }

  if (written.length === 0) {
    if (errors.length === 0) {
      const emptyErr = {
        path: '',
        error:
          '写盘返回 0 个文件。可能内容与现有文件完全一致，或路径全部被安全校验拒绝。'
      }
      deps.onApplyError?.([emptyErr])
      return makeOutcome({
        inputCount,
        normalizedCount,
        errors: [emptyErr]
      })
    }
    return makeOutcome({ inputCount, normalizedCount, errors })
  }

  if (options?.incremental && options.deferUiSync) {
    return makeOutcome({ inputCount, normalizedCount, written, errors })
  }

  try {
    await deps.refreshTree()
  } catch (treeError) {
    console.warn('[ProtoPE.applyGen] refreshTree failed, retrying once', treeError)
    try {
      await deps.refreshTree()
    } catch (retryError) {
      console.error('[ProtoPE.applyGen] refreshTree retry failed', retryError)
    }
  }

  const previewHtmlPath = resolveProjectPreviewHtmlPath(rootPath, written, filesToWrite)

  for (const file of filesToWrite) {
    const full = joinPath(rootPath, file.path)
    if (!written.includes(full)) continue

    deps.syncFileContent(full, file.content, {
      activate: previewHtmlPath ? pathsEqual(full, previewHtmlPath) : false,
      fromGeneration: true
    })
  }

  if (options?.incremental) {
    if (previewHtmlPath) {
      useAppStore.getState().setPreviewTarget(previewHtmlPath, '')
    }
    deps.refreshPreview()
  } else {
    syncPreviewToTargetHtml(rootPath, written, filesToWrite, { forceReload: true })
  }

  return makeOutcome({ inputCount, normalizedCount, written, errors })
}
