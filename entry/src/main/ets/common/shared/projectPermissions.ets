import { ExportMode } from '../../model/ProjectTypes';

/** 预览模式只读提示，对齐 spec §10.1 */
export const PREVIEW_LOCKED_READONLY_MESSAGE: string = '预览模式下不可执行此操作';

export function isPreviewLocked(exportMode: ExportMode): boolean {
  return exportMode === 'preview';
}

export function assertCanEdit(exportMode: ExportMode): void {
  if (isPreviewLocked(exportMode)) {
    throw new Error(PREVIEW_LOCKED_READONLY_MESSAGE);
  }
}
