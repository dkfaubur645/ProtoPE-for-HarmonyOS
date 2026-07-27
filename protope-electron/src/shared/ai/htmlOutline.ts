/**
 * 项目 HTML 文件 outline 生成（用于 prompt 上下文压缩）
 *
 * 给 AI 看："这些 HTML 页面已经在项目里了，请追加修改而不是重写"
 * 避免直接把全部 HTML 原文塞进 prompt（会爆 token / 让 AI 倾向重写）
 */

export interface HtmlOutline {
  path: string
  title?: string
  /** h1/h2/section[aria-label] 等结构化标题 */
  sections: string[]
  /** 字符数 */
  size: number
  /** 是否含 <script>、<style>、<form>、<table> 等关键标签 */
  features: string[]
  /** 已有的 modal/dialog/drawer/popover 容器 id 列表，便于 AI 复用而非新建 */
  modalIds: string[]
}

const SECTION_REGEX = /<(h1|h2|section|nav|header|footer|aside|main)[^>]*>/gi
const TITLE_REGEX = /<title[^>]*>([\s\S]*?)<\/title>/i
const HEADING_REGEX = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi
const ARIA_LABEL_REGEX = /<section[^>]*aria-label=["']([^"']+)["']/gi
const DATA_PAGE_REGEX = /<[^>]*data-(?:page|view)=["']([^"']+)["']/gi
/**
 * Match modal-like container open tags. We then inspect the tag attributes
 * to pull out the native `id` so AI prompts can list and reuse them.
 */
const MODAL_TAG_REGEX =
  /<(?:div|aside|section|dialog|form)\b[^>]*?(?:role=["'](?:dialog|alertdialog)["']|aria-modal=["']true["']|data-modal\b|class=["'][^"']*\b(?:modal|dialog|drawer|popover|sheet|lightbox|overlay)\b[^"']*["'])[^>]*>/gi
const ID_ATTR_REGEX = /\bid=["']([A-Za-z_][\w-]*)["']/i

function stripTags(text: string): string {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function uniqueSorted(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    const key = item.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
    if (out.length >= 8) break
  }
  return out
}

export function buildHtmlOutline(path: string, content: string): HtmlOutline {
  const titleMatch = TITLE_REGEX.exec(content)
  const title = titleMatch ? stripTags(titleMatch[1]).slice(0, 60) : undefined

  const sections: string[] = []

  for (const m of content.matchAll(HEADING_REGEX)) {
    const text = stripTags(m[1])
    if (text && text.length <= 60) sections.push(text)
  }

  for (const m of content.matchAll(ARIA_LABEL_REGEX)) {
    if (m[1]) sections.push(`[section] ${m[1]}`)
  }

  for (const m of content.matchAll(DATA_PAGE_REGEX)) {
    if (m[1]) sections.push(`[view] ${m[1]}`)
  }

  const features: string[] = []
  if (/<script\b/i.test(content)) features.push('inline-script')
  if (/<style\b/i.test(content)) features.push('inline-style')
  if (/<form\b/i.test(content)) features.push('form')
  if (/<table\b/i.test(content)) features.push('table')
  if (/<dialog\b|class=["'][^"']*modal/i.test(content)) features.push('modal')
  if (/<canvas\b/i.test(content)) features.push('canvas')
  if (/<svg\b/i.test(content)) features.push('svg')

  const modalIdsSeen = new Set<string>()
  const modalIds: string[] = []
  for (const m of content.matchAll(MODAL_TAG_REGEX)) {
    const idMatch = ID_ATTR_REGEX.exec(m[0])
    if (!idMatch) continue
    const id = idMatch[1]
    if (modalIdsSeen.has(id)) continue
    modalIdsSeen.add(id)
    modalIds.push(id)
    if (modalIds.length >= 20) break
  }

  // 统计 section/nav/header 等总数作为复杂度参考
  const structuralCount = (content.match(SECTION_REGEX) ?? []).length
  if (structuralCount >= 6) features.push(`structural:${structuralCount}`)

  return {
    path,
    title,
    sections: uniqueSorted(sections),
    size: content.length,
    features,
    modalIds
  }
}

export function formatHtmlOutline(outline: HtmlOutline): string {
  const lines: string[] = [`### ${outline.path} (${outline.size} chars)`]
  if (outline.title) lines.push(`- title: ${outline.title}`)
  if (outline.sections.length > 0) {
    lines.push(`- sections: ${outline.sections.join(' / ')}`)
  }
  if (outline.features.length > 0) {
    lines.push(`- features: ${outline.features.join(', ')}`)
  }
  if (outline.modalIds.length > 0) {
    lines.push(`- modals: ${outline.modalIds.map((id) => `#${id}`).join(', ')} (REUSE these ids, do not rename)`)
  }
  return lines.join('\n')
}

export function isLikelyCurrentPagePath(
  filePath: string,
  currentPreviewPath: string | null | undefined
): boolean {
  if (!currentPreviewPath) return false
  const norm = (p: string) => p.replace(/\\/g, '/').toLowerCase().replace(/^\/+/, '')
  const candidate = norm(filePath)
  const current = norm(currentPreviewPath)
  return current.endsWith(candidate) || candidate.endsWith(current.split('/').pop() ?? '')
}
