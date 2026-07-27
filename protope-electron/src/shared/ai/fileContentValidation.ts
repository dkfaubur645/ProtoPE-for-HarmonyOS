import type { GeneratedFile } from '@shared/types/ai'

const STUB_TEXT_RE = /^(\.{1,6}|…+|省略|占位|placeholder|todo|待补充|略)$/i

/** True when content is an ellipsis placeholder, not real source code. */
export function isStubGeneratedContent(path: string, content: string): boolean {
  const trimmed = content.trim()
  if (!trimmed) return true
  if (STUB_TEXT_RE.test(trimmed)) return true

  const ext = path.split('.').pop()?.toLowerCase()

  if (ext === 'html') {
    if (trimmed.length < 40) return true
    return !/<[a-z!/]/i.test(trimmed)
  }

  if (ext === 'css') {
    if (trimmed.length < 15) return true
    return !/[{@]/.test(trimmed)
  }

  if (ext === 'js') {
    if (trimmed.length < 15) return true
    return !/[a-z_$]/i.test(trimmed)
  }

  if (ext === 'svg') {
    if (trimmed.length < 20) return true
    return !/<svg/i.test(trimmed)
  }

  if (ext === 'json') {
    if (trimmed.length < 2) return true
    try {
      JSON.parse(trimmed)
      return false
    } catch {
      return true
    }
  }

  if (ext === 'csv' || ext === 'txt' || ext === 'md' || ext === 'xml') {
    return trimmed.length < 3
  }

  return trimmed.length < 10
}

export function filterValidGeneratedFiles(files: GeneratedFile[]): GeneratedFile[] {
  return files.filter((file) => !isStubGeneratedContent(file.path, file.content))
}

export function hasOnlyStubGeneratedFiles(files: GeneratedFile[]): boolean {
  return files.length > 0 && filterValidGeneratedFiles(files).length === 0
}

export const STUB_FILES_FALLBACK =
  '模型返回了文件路径，但内容为 "..." 等占位符，未包含可运行的完整代码。请重试；若使用推理模型，须把完整 XML <files> 代码写在可见回复中，不要只写在思考过程里。'
