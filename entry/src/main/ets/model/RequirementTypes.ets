/** 需求目标类型（legacy） */
export type RequirementTargetType = 'page' | 'element';

/** 需求作用域，对齐 spec §13.1 */
export type RequirementTargetScope = 'page' | 'modal' | 'view' | 'element';

export type RequirementDescriptionFormat = 'markdown' | 'plain';

/** 需求附件 */
export class RequirementAttachment {
  id: string = '';
  name: string = '';
  /** 相对项目根路径，如 .protope/requirements-attachments/{id}/file.png */
  path: string = '';
}

/** 需求项，对齐 spec §9.3 */
export class RequirementItem {
  id: string = '';
  pagePath: string = 'index.html';
  targetType: RequirementTargetType = 'page';
  targetScope: RequirementTargetScope = 'page';
  selector: string = 'body';
  tagName?: string;
  modalContainerSelector?: string;
  openTriggerSelector?: string;
  viewContextKey?: string;
  name: string = '';
  description: string = '';
  descriptionFormat: RequirementDescriptionFormat = 'markdown';
  attachments: RequirementAttachment[] = [];
  createdAt: number = 0;
  updatedAt: number = 0;
}

/** 持久化结构 */
export class PersistedRequirements {
  version: number = 1;
  items: RequirementItem[] = [];
}

/** 预览上下文快照，对齐 spec §8.5 */
export class PreviewContextSnapshot {
  pagePath: string = 'index.html';
  modalContainerSelector?: string;
  viewContextKey?: string;
  openTriggerSelector?: string;
}

/** 从预览创建非元素级需求的参数 */
export class CreateRequirementContextParams {
  pagePath: string = 'index.html';
  targetScope: RequirementTargetScope = 'page';
  modalContainerSelector?: string;
  openTriggerSelector?: string;
  viewContextKey?: string;
}

/** 从预览元素创建需求的参数 */
export class CreateRequirementFromElementParams {
  pagePath: string = 'index.html';
  selector: string = 'body';
  tagName: string = '';
  label: string = '';
  modalContainerSelector?: string;
  openTriggerSelector?: string;
  viewContextKey?: string;
}

/** 预览高亮载荷 */
export class RequirementHighlightPayload {
  selector: string = 'body';
  name: string = '';
  targetType: RequirementTargetType = 'page';
  modalContainerSelector?: string;
  openTriggerSelector?: string;
  viewContextKey?: string;
  requestId: number = 0;
}

/** 需求标记（预览 DOM badge） */
export class RequirementMarkerEntry {
  id: string = '';
  selector: string = 'body';
  name: string = '';
  targetType: RequirementTargetType = 'page';
}

/** 元素选取回调载荷 */
export class PreviewElementPayload {
  selector: string = '';
  tagName: string = '';
  label: string = '';
  modalContainerSelector?: string;
  openTriggerSelector?: string;
  viewContextKey?: string;
}
