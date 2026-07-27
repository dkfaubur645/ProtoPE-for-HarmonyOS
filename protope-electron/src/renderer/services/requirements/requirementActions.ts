import {
  createRequirementFromContext,
  resolveRequirementContextScope
} from '@shared/requirements/createRequirementFromContext'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import type { RequirementItem } from '@shared/types/requirements'

export function addRequirementFromPreviewContext(params: {
  pagePath: string
  modalContainerSelector?: string | null
  previewViewContextKey?: string | null
}): RequirementItem {
  const scope = resolveRequirementContextScope(
    params.modalContainerSelector,
    params.previewViewContextKey
  )

  const item = createRequirementFromContext({
    pagePath: params.pagePath,
    targetScope: scope,
    modalContainerSelector: params.modalContainerSelector?.trim() || undefined,
    viewContextKey: params.previewViewContextKey?.trim() || undefined
  })

  useRequirementsStore.getState().addItem(item)
  return item
}
