import type { GeneratedFile } from '@shared/types/ai'
import {
  filterValidGeneratedFiles,
  hasOnlyStubGeneratedFiles,
  STUB_FILES_FALLBACK
} from './fileContentValidation'
import {
  parseCompleteXmlFiles,
  parseXmlFiles,
  parseAllStreamingXmlFiles,
  extractMessageOutsideXml
} from './xmlParser'

const DEFAULT_NAMES: Record<string, string> = {
  html: 'index.html',
  css: 'styles.css',
  javascript: 'script.js',
  js: 'script.js'
}

function stripMarkdownFenceWrapper(content: string): string {
  const fenced = /^```(?:html|css|js|javascript)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(content.trim())
  if (fenced) return fenced[1]

  return content
    .replace(/^```(?:html|css|js|javascript)?[ \t]*\r?\n/i, '')
    .replace(/\r?\n```\s*$/i, '')
}

const PARSE_ERROR_FALLBACK =
  '未在 AI 回复中解析到有效的 html / css / js 文件。追问修改时，模型须用 XML <files> 块返回完整文件内容；若仅文字说明则无法写入。请重试。'

export { PARSE_ERROR_FALLBACK, STUB_FILES_FALLBACK }

function applyFileValidation<T extends { files: GeneratedFile[]; errors: string[] }>(
  result: T,
  recoveryNote?: string
): T {
  const stubCount = result.files.length - filterValidGeneratedFiles(result.files).length
  const valid = filterValidGeneratedFiles(result.files)
  const errors = [...result.errors]

  if (stubCount > 0) {
    errors.push(`已忽略 ${stubCount} 个占位符文件（内容为 "..." 或过短，不可写入）`)
  }
  if (recoveryNote && valid.length > 0) {
    errors.push(recoveryNote)
  }
  if (valid.length === 0 && hasOnlyStubGeneratedFiles(result.files)) {
    errors.push(STUB_FILES_FALLBACK)
  }

  return { ...result, files: valid, errors }
}

/** Parse AI response into generated files — XML first, then JSON/fenced fallback */
export function parseGeneratedFiles(text: string): GeneratedFile[] {
  const xmlResult = parseXmlFiles(text)
  if (xmlResult.files.length > 0) return filterValidGeneratedFiles(xmlResult.files)

  const fromJson = tryParseJsonBlock(text)
  if (fromJson.length > 0) return filterValidGeneratedFiles(fromJson)

  return filterValidGeneratedFiles(parseFencedBlocks(text))
}

export function parseGeneratedFilesWithMeta(text: string) {
  const xmlResult = parseXmlFiles(text)
  if (xmlResult.incomplete) {
    return applyFileValidation({
      files: [],
      message: xmlResult.message,
      errors: ['AI 回复在 <files> 文件块中途结束，已阻止写入半成品文件。请重试，或把需求拆成更小的范围分批生成。'],
      recovered: false,
      incomplete: true
    })
  }

  if (xmlResult.files.length > 0) {
    const validated = applyFileValidation({
      files: xmlResult.files,
      message: xmlResult.message,
      errors: xmlResult.errors,
      recovered: xmlResult.recovered,
      incomplete: xmlResult.incomplete
    })
    if (validated.files.length > 0) return validated
  }

  if (xmlResult.incomplete) {
    return applyFileValidation({
      files: [],
      message: xmlResult.message,
      errors: ['AI 回复在 <files> 文件块中途结束，已阻止写入半成品文件。请重试或缩小本次生成范围。'],
      recovered: false,
      incomplete: true
    })
  }

  const files = parseGeneratedFiles(text)
  return applyFileValidation({
    files,
    message: extractMessageText(text),
    errors: files.length === 0 ? [PARSE_ERROR_FALLBACK] : [],
    recovered: false,
    incomplete: false
  })
}

/** Try main output first, then reasoning/thinking text as fallback. */
export function parseGeneratedFilesWithFallback(content: string, thinking?: string) {
  const primary = parseGeneratedFilesWithMeta(content)
  if (primary.files.length > 0) return primary

  const extras = thinking?.trim()
  if (!extras) return primary

  const fromThinking = parseGeneratedFilesWithMeta(extras)
  if (fromThinking.files.length > 0) {
    return applyFileValidation(fromThinking, '已从模型思考内容中恢复文件')
  }

  const combined = parseGeneratedFilesWithMeta(`${content}\n\n${extras}`)
  if (combined.files.length > 0) {
    return applyFileValidation(combined, '已从合并输出中恢复文件')
  }

  return primary
}

function tryParseJsonBlock(text: string): GeneratedFile[] {
  const jsonBlock = text.match(/```json\s*([\s\S]*?)```/)
  if (jsonBlock) {
    try {
      const data = JSON.parse(jsonBlock[1].trim()) as { files?: GeneratedFile[] }
      if (Array.isArray(data.files) && data.files.length > 0) {
        return data.files.filter(validateFile)
      }
    } catch {
      // fall through
    }
  }

  try {
    const raw = text.match(/\{[\s\S]*"files"\s*:\s*\[[\s\S]*\][\s\S]*\}/)
    if (raw) {
      const data = JSON.parse(raw[0]) as { files?: GeneratedFile[] }
      if (Array.isArray(data.files)) return data.files.filter(validateFile)
    }
  } catch {
    // ignore
  }

  return []
}

function parseFencedBlocks(text: string): GeneratedFile[] {
  const byPath = new Map<string, GeneratedFile>()
  const regex =
    /```([^\n`]*)\n([\s\S]*?)```/g
  let match: RegExpExecArray | null

  while ((match = regex.exec(text)) !== null) {
    const info = match[1].trim()
    const body = match[2]
    if (!body.trim()) continue

    const parsed = parseFenceInfo(info)
    if (!parsed) continue
    if (parsed.lang === 'json' || parsed.lang === 'xml') continue

    const filename =
      parsed.filename ??
      inferFilenameFromFenceBody(body) ??
      inferFilenameFromContext(text, match.index) ??
      DEFAULT_NAMES[parsed.lang]

    if (!filename) continue

    const ext = filename.split('.').pop()?.toLowerCase()
    if (!ext || !['html', 'css', 'js'].includes(ext)) continue

    byPath.set(filename, { path: filename, content: stripMarkdownFenceWrapper(body).trimEnd() })
  }

  return Array.from(byPath.values())
}

function parseFenceInfo(info: string): { lang: string; filename?: string } | null {
  if (!info) return null

  const filenameAttr = info.match(/filename=["']([^"']+)["']/i)
  if (filenameAttr) {
    const lang = info.split(/\s+/)[0]?.toLowerCase() ?? ''
    return { lang: lang || guessLangFromFilename(filenameAttr[1]), filename: filenameAttr[1] }
  }

  const parts = info.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return null

  const lang = parts[0].toLowerCase()
  const maybeFile = parts[1]
  if (maybeFile && /\.(html|css|js)$/i.test(maybeFile)) {
    return { lang: lang || guessLangFromFilename(maybeFile), filename: maybeFile }
  }

  if (['html', 'css', 'js', 'javascript', 'json', 'xml'].includes(lang)) {
    return { lang: lang === 'javascript' ? 'javascript' : lang }
  }

  return null
}

function guessLangFromFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase()
  if (ext === 'css') return 'css'
  if (ext === 'js') return 'javascript'
  return 'html'
}

function inferFilenameFromFenceBody(body: string): string | undefined {
  const firstLines = body.split('\n').slice(0, 3).join('\n')
  const patterns = [
    /<!--\s*file:\s*([^\s>]+)\s*-->/i,
    /\/\/\s*file:\s*([^\s]+)/i,
    /\/\*\s*file:\s*([^\s*]+)\s*\*\//i
  ]
  for (const pattern of patterns) {
    const hit = pattern.exec(firstLines)
    if (hit && /\.(html|css|js)$/i.test(hit[1])) return hit[1]
  }
  return undefined
}

function inferFilenameFromContext(text: string, fenceIndex: number): string | undefined {
  const before = text.slice(Math.max(0, fenceIndex - 240), fenceIndex)
  const patterns = [
    /(?:^|\n)\s*#{1,3}\s*`?([^\s`]+\.(?:html|css|js))`?\s*$/i,
    /(?:^|\n)\s*\*\*([^\s*]+\.(?:html|css|js))\*\*\s*$/i,
    /(?:^|\n)\s*`([^\s`]+\.(?:html|css|js))`\s*$/i,
    /(?:file|文件名|文件)[:：]\s*([^\s]+\.(?:html|css|js))/i
  ]
  for (const pattern of patterns) {
    const hits = [...before.matchAll(new RegExp(pattern.source, pattern.flags + 'g'))]
    const last = hits.at(-1)
    if (last?.[1]) return last[1]
  }
  return undefined
}

function validateFile(f: GeneratedFile): f is GeneratedFile {
  return (
    typeof f.path === 'string' &&
    typeof f.content === 'string' &&
    /\.(html|css|js)$/i.test(f.path)
  )
}

/** Clean assistant intro text for the final summary bubble. */
export function formatGenerationIntroMessage(raw: string): string {
  let text = extractMessageOutsideXml(raw)
  text = text.replace(/<!--[\s\S]*?-->/g, '').trim()

  if (!text) return ''
  if (/<\/?[a-z][^>]*>/i.test(text)) return ''
  if (/^<plan[\s>]/i.test(text)) return ''

  if (text.length > 320) {
    text = `${text.slice(0, 320).trim()}…`
  }

  return text
}

/** Extract assistant-facing message (text outside code blocks) */
export function extractMessageText(text: string): string {
  const xmlMessage = extractMessageOutsideXml(text)
  if (xmlMessage) return xmlMessage

  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\{[\s\S]*"files"\s*:[\s\S]*\}/g, '')
    .trim()
}

/**
 * Parse files for incremental streaming apply (includes partial in-progress file).
 *
 * 防御：仅当 buffer 中已经出现 <files> 容器或 <file path="..."> 锚点时才返回结果，
 * 避免模型在 thinking / 解释段里写了类似代码块就被当作要写盘的文件。
 */
export function parseStreamingFiles(buffer: string): GeneratedFile[] {
  if (!/<files[\s>]/i.test(buffer) && !/<file\s+path=/i.test(buffer)) {
    return []
  }

  const streaming = parseAllStreamingXmlFiles(buffer)
  if (streaming.length > 0) return filterValidGeneratedFiles(streaming)

  return filterValidGeneratedFiles(parseGeneratedFiles(buffer))
}

/** Build user-facing summary after generation completes. */
export function buildGenerationSummary(
  files: GeneratedFile[],
  message: string,
  errors: string[] = []
): string {
  if (files.length === 0) {
    const primary = errors[0] ?? '生成完成，但未能将代码写入项目。'
    const extra = errors.slice(1)
    return extra.length > 0 ? [primary, ...extra].join('\n\n') : primary
  }

  const names = files.map((f) => f.path).join('、')
  const intro = formatGenerationIntroMessage(message)
  const lines = [
    intro || '原型已生成完成。',
    '',
    `**共 ${files.length} 个文件**：${names}`,
    '',
    '可在左侧资源管理器查看，双击 HTML 文件预览。'
  ]

  if (errors.length > 0) {
    lines.push('', errors.join('\n'))
  }

  return lines.join('\n')
}

/** Status detail lines shown in expandable step bubbles while streaming. */
export function formatGeneratingStepDetail(files: GeneratedFile[]): string {
  if (files.length === 0) {
    return '等待模型返回 XML 文件块…'
  }

  return files
    .map((file) => {
      const chars = file.content.length
      const lines = file.content.split('\n').length
      return `• ${file.path} — ${chars} 字符 / ${lines} 行`
    })
    .join('\n')
}

export function formatWritingStepDetail(paths: string[]): string {
  if (paths.length === 0) return '准备写入磁盘…'
  return paths.map((path) => `• ${path}`).join('\n')
}

/** Status text shown in chat while files are streaming. */
export function buildStreamingStatus(files: GeneratedFile[]): string {
  if (files.length === 0) {
    return '正在分析需求并生成代码…'
  }

  const names = files.map((f) => f.path).join('、')
  return `正在生成文件：${names}`
}
