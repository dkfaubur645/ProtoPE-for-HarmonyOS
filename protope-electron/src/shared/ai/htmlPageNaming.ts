/** Extract display helpers for HTML files in the file tree (no path renaming). */

const INVALID_FILENAME_CHARS = /[\\/:*?"<>|]/g

export function extractTitleFromHtml(content: string): string | null {
  const match = content.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!match?.[1]) return null
  const title = match[1].replace(/\s+/g, ' ').trim()
  return title || null
}

export function hasChineseText(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text)
}

export function extractHtmlDisplayName(filePath: string, content?: string | null): string {
  const fileName = filePath.split(/[/\\]/).pop() ?? filePath
  const stem = fileName.replace(/\.html$/i, '')

  if (content) {
    const title = extractTitleFromHtml(content)
    if (title) return title
  }

  if (hasChineseText(stem)) return stem
  return fileName
}

export function sanitizeExpertPromptFilename(name: string): string {
  const cleaned = name.replace(INVALID_FILENAME_CHARS, '_').trim()
  return cleaned || '专家提示词'
}
