import type { RequirementItem } from '@shared/types/requirements'

/** Requirements with filled description or attachments count as "explicit". */
export function isExplicitRequirement(item: RequirementItem): boolean {
  return item.description.trim().length > 0 || item.attachments.length > 0
}

export function getRequirementsForPage(
  items: RequirementItem[],
  pagePath: string,
  pathsEqual: (a: string, b: string) => boolean
): RequirementItem[] {
  return items.filter((item) => pathsEqual(item.pagePath, pagePath))
}

/** Whether a requirement belongs to the current preview page/modal/module context. */
export function requirementMatchesPreviewContext(
  item: RequirementItem,
  modalContainerSelector: string | null | undefined,
  viewContextKey: string | null | undefined
): boolean {
  const modal = modalContainerSelector?.trim()
  const viewKey = viewContextKey?.trim() || null
  const scope = item.targetScope ?? (item.modalContainerSelector ? 'modal' : item.viewContextKey ? 'view' : item.targetType === 'element' && item.selector !== 'body' ? 'element' : 'page')

  if (modal) {
    if (scope === 'modal') return item.modalContainerSelector === modal
    return false
  }

  if (scope === 'modal') return false

  if (viewKey) {
    if (scope === 'view') return item.viewContextKey === viewKey
    if (scope === 'element') return item.viewContextKey === viewKey
    return false
  }

  if (scope === 'view') return false

  if (scope === 'element') {
    return !item.viewContextKey && !item.modalContainerSelector
  }

  return !item.viewContextKey && !item.modalContainerSelector
}

/** Requirements visible for the current preview page, module, or open modal. */
export function getRequirementsForPreviewContext(
  items: RequirementItem[],
  pagePath: string,
  modalContainerSelector: string | null | undefined,
  viewContextKey: string | null | undefined,
  pathsEqual: (a: string, b: string) => boolean
): RequirementItem[] {
  return getRequirementsForPage(items, pagePath, pathsEqual).filter((item) =>
    requirementMatchesPreviewContext(item, modalContainerSelector, viewContextKey)
  )
}

export function formatViewContextLabel(viewContextKey: string | null | undefined): string | null {
  if (!viewContextKey?.trim()) return null
  const key = viewContextKey.trim()
  if (key.startsWith('hash:')) return key.slice(5) || null
  if (key.startsWith('nav:')) return key.slice(4) || null
  if (key.startsWith('panel:')) {
    const selector = key.slice(6)
    const idMatch = selector.match(/#([a-zA-Z0-9_-]+)/)
    if (idMatch?.[1]) return idMatch[1]
    return selector.length > 32 ? `${selector.slice(0, 32)}…` : selector
  }
  return key
}

export function getExplicitRequirementsForPage(
  items: RequirementItem[],
  pagePath: string,
  pathsEqual: (a: string, b: string) => boolean
): RequirementItem[] {
  return getRequirementsForPage(items, pagePath, pathsEqual).filter(isExplicitRequirement)
}

export function stripMarkdownForSummary(markdown: string, maxLength = 80): string {
  const plain = markdown
    .replace(/!\[[^\]]*]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)]\([^)]+\)/g, '$1')
    .replace(/[#>*_~`-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (plain.length <= maxLength) return plain
  return `${plain.slice(0, maxLength)}…`
}

export function formatRequirementCopyText(item: RequirementItem): string {
  const lines = [item.name || '未命名需求']
  if (item.description.trim()) {
    lines.push('', item.description.trim())
  }
  if (item.attachments.length > 0) {
    lines.push('', '附件：', ...item.attachments.map((a) => `- ${a.name}`))
  }
  return lines.join('\n')
}
