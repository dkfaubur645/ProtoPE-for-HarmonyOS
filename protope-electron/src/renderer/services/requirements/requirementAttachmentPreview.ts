import { joinPath } from '@renderer/components/file-tree/tree-utils'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { getPreviewFileKind } from '@shared/preview/previewFileKind'
import type { RequirementAttachment } from '@shared/types/requirements'

export function openAttachmentInPreview(
  projectRoot: string,
  attachment: RequirementAttachment
): boolean {
  const absolutePath = joinPath(projectRoot, attachment.path)
  const kind = getPreviewFileKind(absolutePath)
  if (!kind) return false
  usePreviewTabsStore.getState().openFile(absolutePath)
  return true
}

export function resolveAttachmentAbsolutePath(
  projectRoot: string,
  attachment: RequirementAttachment
): string {
  return joinPath(projectRoot, attachment.path)
}
