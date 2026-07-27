import type { ProtopeExportMode } from '@shared/types/protopePackage'

export type ProjectViewTab = 'create' | 'requirements' | 'preview'

export function isPreviewLocked(exportMode: ProtopeExportMode | null | undefined): boolean {
  return exportMode === 'preview'
}

export function canEditProject(exportMode: ProtopeExportMode | null | undefined): boolean {
  return exportMode !== 'preview'
}

export function getAllowedViewTabs(
  exportMode: ProtopeExportMode | null | undefined
): ProjectViewTab[] {
  return isPreviewLocked(exportMode) ? ['preview'] : ['create', 'requirements', 'preview']
}

export const PREVIEW_LOCKED_READONLY_MESSAGE =
  '此项目以预览模式导出，仅可查看原型与需求明细，无法编辑。'
