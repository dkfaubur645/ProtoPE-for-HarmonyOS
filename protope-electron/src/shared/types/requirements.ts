export type RequirementTargetType = 'page' | 'element'

export type RequirementTargetScope = 'page' | 'modal' | 'view' | 'element'

export type RequirementDescriptionFormat = 'markdown' | 'plain'

export interface RequirementAttachment {
  id: string
  name: string
  /** Path relative to project root */
  path: string
}

export interface RequirementItem {
  id: string
  pagePath: string
  /** Legacy field — page/modal/view scoped requirements use selector "body" */
  targetType: RequirementTargetType
  /** Granularity of the requirement within the page */
  targetScope: RequirementTargetScope
  selector: string
  tagName?: string
  modalContainerSelector?: string
  openTriggerSelector?: string
  viewContextKey?: string
  name: string
  description: string
  descriptionFormat: RequirementDescriptionFormat
  attachments: RequirementAttachment[]
  createdAt: number
  updatedAt: number
}

export interface PersistedRequirements {
  version: number
  items: RequirementItem[]
}

export interface CreateRequirementContextParams {
  pagePath: string
  targetScope: Exclude<RequirementTargetScope, 'element'>
  modalContainerSelector?: string
  openTriggerSelector?: string
  viewContextKey?: string
}
