import { useAppStore } from '@renderer/stores/useAppStore'
import {
  canEditProject,
  getAllowedViewTabs,
  isPreviewLocked,
  PREVIEW_LOCKED_READONLY_MESSAGE
} from '@shared/project/permissions'

export function useProjectPermissions() {
  const exportMode = useAppStore((s) => s.exportMode)

  return {
    exportMode,
    isPreviewLocked: isPreviewLocked(exportMode),
    canEdit: canEditProject(exportMode),
    allowedTabs: getAllowedViewTabs(exportMode),
    readOnlyMessage: PREVIEW_LOCKED_READONLY_MESSAGE
  }
}

export function getProjectPermissions() {
  const exportMode = useAppStore.getState().exportMode
  return {
    exportMode,
    isPreviewLocked: isPreviewLocked(exportMode),
    canEdit: canEditProject(exportMode),
    allowedTabs: getAllowedViewTabs(exportMode),
    readOnlyMessage: PREVIEW_LOCKED_READONLY_MESSAGE
  }
}
