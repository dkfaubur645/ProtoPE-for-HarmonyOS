import type { RequirementItem, PersistedRequirements } from '@shared/types/requirements'
import {
  PROJECT_META_DIR,
  REQUIREMENTS_FILENAME,
  REQUIREMENTS_ATTACHMENTS_DIR
} from '@shared/constants'
import { joinPath, pathsEqual } from '@renderer/components/file-tree/tree-utils'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { randomUUID } from '@renderer/utils/id'
import {
  resolvePagePathForProject,
  toRelativePagePath
} from '@shared/requirements/pagePath'

const REQUIREMENTS_VERSION = 2

export function getRequirementsFilePath(projectRoot: string): string {
  return joinPath(joinPath(projectRoot, PROJECT_META_DIR), REQUIREMENTS_FILENAME)
}

export function getRequirementAttachmentsDir(projectRoot: string, requirementId: string): string {
  return joinPath(
    joinPath(projectRoot, PROJECT_META_DIR),
    REQUIREMENTS_ATTACHMENTS_DIR,
    requirementId
  )
}

function migrateRequirementItem(item: RequirementItem): RequirementItem {
  const targetScope =
    item.targetScope ??
    (item.modalContainerSelector
      ? 'modal'
      : item.viewContextKey
        ? 'view'
        : item.targetType === 'element' && item.selector !== 'body'
          ? 'element'
          : 'page')

  return {
    ...item,
    targetScope,
    descriptionFormat: item.descriptionFormat ?? 'plain',
    selector: item.selector || 'body'
  }
}

function isValidRequirementItem(value: unknown): value is RequirementItem {
  if (!value || typeof value !== 'object') return false
  const item = value as RequirementItem
  return (
    typeof item.id === 'string' &&
    typeof item.pagePath === 'string' &&
    (item.targetType === 'page' || item.targetType === 'element') &&
    typeof item.selector === 'string' &&
    typeof item.name === 'string' &&
    typeof item.description === 'string' &&
    Array.isArray(item.attachments) &&
    typeof item.createdAt === 'number' &&
    typeof item.updatedAt === 'number'
  )
}

function normalizeItems(items: unknown): RequirementItem[] {
  if (!Array.isArray(items)) return []
  return items.filter(isValidRequirementItem).map((item) =>
    migrateRequirementItem({
      ...item,
      modalContainerSelector:
        typeof item.modalContainerSelector === 'string' ? item.modalContainerSelector : undefined,
      openTriggerSelector:
        typeof item.openTriggerSelector === 'string' ? item.openTriggerSelector : undefined,
      viewContextKey: typeof item.viewContextKey === 'string' ? item.viewContextKey : undefined,
      attachments: item.attachments.filter(
        (a) => a && typeof a.id === 'string' && typeof a.name === 'string' && typeof a.path === 'string'
      )
    })
  )
}

export async function loadRequirements(
  ipc: IPCClient,
  projectRoot: string
): Promise<RequirementItem[]> {
  const filePath = getRequirementsFilePath(projectRoot)
  const stat = await ipc.statPath(filePath)
  if (!stat.success || !stat.data?.isFile) return []

  const result = await ipc.readFile(filePath)
  if (!result.success || !result.data?.content) return []

  try {
    const parsed = JSON.parse(result.data.content) as PersistedRequirements
    if (!parsed || !Array.isArray(parsed.items)) return []
    return normalizeItems(parsed.items).map((item) => ({
      ...item,
      pagePath: resolvePagePathForProject(item.pagePath, projectRoot)
    }))
  } catch {
    return []
  }
}

export async function saveRequirements(
  ipc: IPCClient,
  projectRoot: string,
  items: RequirementItem[]
): Promise<void> {
  const filePath = getRequirementsFilePath(projectRoot)
  const payload: PersistedRequirements = {
    version: REQUIREMENTS_VERSION,
    items: normalizeItems(items).map((item) => ({
      ...item,
      pagePath: toRelativePagePath(item.pagePath, projectRoot)
    }))
  }
  await ipc.writeFile(filePath, JSON.stringify(payload, null, 2))
}

export async function restoreProjectRequirements(
  ipc: IPCClient,
  projectRoot: string
): Promise<RequirementItem[]> {
  const items = await loadRequirements(ipc, projectRoot)
  useRequirementsStore.getState().hydrateProjectRequirements(projectRoot, items)
  return items
}

function uniqueAttachmentName(baseName: string, existing: Set<string>): string {
  if (!existing.has(baseName)) return baseName
  const dot = baseName.lastIndexOf('.')
  const stem = dot > 0 ? baseName.slice(0, dot) : baseName
  const ext = dot > 0 ? baseName.slice(dot) : ''
  let i = 2
  while (existing.has(`${stem} (${i})${ext}`)) i++
  return `${stem} (${i})${ext}`
}

export async function addRequirementAttachment(
  ipc: IPCClient,
  projectRoot: string,
  requirementId: string,
  sourcePath: string,
  existingNames: string[]
): Promise<{ id: string; name: string; path: string } | null> {
  const baseName = sourcePath.split(/[/\\]/).pop()
  if (!baseName) return null

  const nameSet = new Set(existingNames)
  const fileName = uniqueAttachmentName(baseName, nameSet)
  const destDir = getRequirementAttachmentsDir(projectRoot, requirementId)
  const destPath = joinPath(destDir, fileName)
  const relativePath = joinPath(
    joinPath(PROJECT_META_DIR, REQUIREMENTS_ATTACHMENTS_DIR),
    joinPath(requirementId, fileName)
  )

  const copyResult = await ipc.copyPath({ sourcePath, destinationPath: destPath })
  if (!copyResult.success) return null

  return { id: randomUUID(), name: fileName, path: relativePath }
}

async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

export async function addRequirementAttachmentFromFile(
  ipc: IPCClient,
  projectRoot: string,
  requirementId: string,
  file: File,
  existingNames: string[]
): Promise<{ id: string; name: string; path: string } | null> {
  const baseName = file.name?.trim() || 'image.png'
  const nameSet = new Set(existingNames)
  const fileName = uniqueAttachmentName(baseName, nameSet)
  const destDir = getRequirementAttachmentsDir(projectRoot, requirementId)
  const destPath = joinPath(destDir, fileName)
  const relativePath = joinPath(
    joinPath(PROJECT_META_DIR, REQUIREMENTS_ATTACHMENTS_DIR),
    joinPath(requirementId, fileName)
  )

  await ipc.createDirectory(destDir)
  const base64 = await fileToBase64(file)
  const writeResult = await ipc.writeBinaryFile(destPath, base64)
  if (!writeResult.success) return null

  return { id: randomUUID(), name: fileName, path: relativePath }
}

export async function removeRequirementAttachment(
  ipc: IPCClient,
  projectRoot: string,
  attachmentPath: string
): Promise<void> {
  const fullPath = joinPath(projectRoot, attachmentPath)
  const stat = await ipc.statPath(fullPath)
  if (stat.success && stat.data?.isFile) {
    await ipc.deletePath(fullPath)
  }
}

export function isRequirementsFilePath(filePath: string, projectRoot: string): boolean {
  return pathsEqual(filePath, getRequirementsFilePath(projectRoot))
}
