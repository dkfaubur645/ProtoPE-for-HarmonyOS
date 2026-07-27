import { create } from 'zustand'
import type { RequirementItem } from '@shared/types/requirements'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { randomUUID } from '@renderer/utils/id'

interface RequirementHighlightTarget {
  id: string
  pagePath: string
  selector: string
  name: string
  targetType: 'page' | 'element'
  modalContainerSelector?: string
  openTriggerSelector?: string
  viewContextKey?: string
  requestId: number
}

interface RequirementsState {
  items: RequirementItem[]
  projectPath: string | null
  activeItemId: string | null
  highlightTarget: RequirementHighlightTarget | null

  hydrateProjectRequirements: (projectPath: string, items: RequirementItem[]) => void
  clearProjectRequirements: () => void
  setActiveItemId: (id: string | null) => void
  setHighlightTarget: (target: RequirementHighlightTarget | null) => void
  addItem: (item: RequirementItem) => void
  updateItem: (id: string, patch: Partial<Pick<RequirementItem, 'name' | 'description' | 'descriptionFormat' | 'attachments'>>) => void
  removeItem: (id: string) => void
  getItemsForPage: (pagePath: string) => RequirementItem[]
}

export const useRequirementsStore = create<RequirementsState>((set, get) => ({
  items: [],
  projectPath: null,
  activeItemId: null,
  highlightTarget: null,

  hydrateProjectRequirements: (projectPath, items) =>
    set({ projectPath, items, activeItemId: null, highlightTarget: null }),

  clearProjectRequirements: () =>
    set({ items: [], projectPath: null, activeItemId: null, highlightTarget: null }),

  setActiveItemId: (id) => set({ activeItemId: id }),

  setHighlightTarget: (target) => set({ highlightTarget: target }),

  addItem: (item) =>
    set((state) => ({
      items: [...state.items, item],
      activeItemId: item.id
    })),

  updateItem: (id, patch) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id
          ? {
              ...item,
              ...patch,
              descriptionFormat: patch.descriptionFormat ?? item.descriptionFormat ?? 'markdown',
              updatedAt: Date.now()
            }
          : item
      )
    })),

  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
      activeItemId: state.activeItemId === id ? null : state.activeItemId,
      highlightTarget: state.highlightTarget?.id === id ? null : state.highlightTarget
    })),

  getItemsForPage: (pagePath) =>
    get().items.filter((item) => pathsEqual(item.pagePath, pagePath))
}))

export function createRequirementFromElement(params: {
  pagePath: string
  selector: string
  tagName: string
  label: string
  targetType?: 'page' | 'element'
  modalContainerSelector?: string
  openTriggerSelector?: string
  viewContextKey?: string
}): RequirementItem {
  const now = Date.now()
  return {
    id: randomUUID(),
    pagePath: params.pagePath,
    targetType: params.targetType ?? (params.selector === 'body' ? 'page' : 'element'),
    targetScope:
      params.targetType === 'element' && params.selector !== 'body'
        ? 'element'
        : params.modalContainerSelector
          ? 'modal'
          : params.viewContextKey
            ? 'view'
            : 'page',
    selector: params.selector,
    tagName: params.tagName,
    modalContainerSelector: params.modalContainerSelector,
    openTriggerSelector: params.openTriggerSelector,
    viewContextKey: params.viewContextKey,
    name: params.label,
    description: '',
    descriptionFormat: 'plain',
    attachments: [],
    createdAt: now,
    updatedAt: now
  }
}
