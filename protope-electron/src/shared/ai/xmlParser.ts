import type { GeneratedFile } from '@shared/types/ai'

export interface XmlParseResult {
  files: GeneratedFile[]
  message: string
  errors: string[]
  recovered: boolean
  incomplete: boolean
}

const FILE_TAG_REGEX =
  /<file\s+path=["']([^"']+)["'][^>]*>([\s\S]*?)<\/file>/gi

const INCOMPLETE_FILE_REGEX =
  /<file\s+path=["']([^"']+)["'][^>]*>([\s\S]*)$/i

/** Extract XML block from AI response (fenced or raw) */
export function extractXmlBlock(text: string): string | null {
  const fenced = text.match(/```(?:xml)?\s*\n([\s\S]*?)```/i)
  if (fenced) {
    const inner = fenced[1].trim()
    if (/<file\s+path=/i.test(inner)) return inner
    if (/<files[\s>]/i.test(inner)) return inner
  }

  const complete = text.match(/<files[\s\S]*?<\/files>/i)
  if (complete) return complete[0]

  const partial = text.match(/<files[\s>][\s\S]*/i)
  if (partial) return partial[0]

  if (/<file\s+path=/i.test(text)) return text

  return null
}

/** Parse complete XML file blocks */
export function parseXmlFiles(text: string, options: { recoverIncomplete?: boolean } = {}): XmlParseResult {
  const errors: string[] = []
  const xml = extractXmlBlock(text)

  if (!xml && !/<file\s+path=/i.test(text)) {
    return { files: [], message: extractMessageOutsideXml(text), errors: [], recovered: false, incomplete: false }
  }

  const files: GeneratedFile[] = []
  let match: RegExpExecArray | null
  const regex = new RegExp(FILE_TAG_REGEX.source, FILE_TAG_REGEX.flags)

  const source = xml ?? text
  while ((match = regex.exec(source)) !== null) {
    const filePath = match[1].trim()
    const content = normalizeFileContent(match[2])
    if (!validateExtension(filePath)) {
      errors.push(`Skipped "${filePath}": invalid extension`)
      continue
    }
    files.push({ path: filePath, content })
  }

  const recovered = options.recoverIncomplete === true
    ? tryRecoverIncompleteFiles(xml ?? text, files, errors)
    : false

  return {
    files,
    message: extractMessageOutsideXml(text),
    errors,
    recovered,
    incomplete: Boolean(xml && /<files[\s>]/i.test(xml) && !/<\/files>/i.test(xml))
  }
}

/** Parse only closed file tags from streaming buffer; never recover an in-progress file here. */
export function parseCompleteXmlFiles(
  buffer: string,
  alreadyApplied: Set<string>
): GeneratedFile[] {
  const xml = extractXmlBlock(buffer)
  const source = xml ?? (/<file\s+path=/i.test(buffer) ? buffer : null)
  if (!source) return []

  const files: GeneratedFile[] = []
  const regex = new RegExp(FILE_TAG_REGEX.source, FILE_TAG_REGEX.flags)
  let match: RegExpExecArray | null

  while ((match = regex.exec(source)) !== null) {
    const filePath = match[1].trim()
    if (!validateExtension(filePath) || alreadyApplied.has(filePath)) continue
    files.push({ path: filePath, content: normalizeFileContent(match[2]) })
  }

  return files
}

/**
 * Parse all files from a streaming buffer, including the in-progress last file.
 * Later entries override earlier ones for the same path.
 */
export function parseAllStreamingXmlFiles(buffer: string): GeneratedFile[] {
  const xml = extractXmlBlock(buffer)
  const source = xml ?? (/<file\s+path=/i.test(buffer) ? buffer : null)
  if (!source) return []

  const byPath = new Map<string, GeneratedFile>()

  const regex = new RegExp(FILE_TAG_REGEX.source, FILE_TAG_REGEX.flags)
  let match: RegExpExecArray | null
  while ((match = regex.exec(source)) !== null) {
    const filePath = match[1].trim()
    if (!validateExtension(filePath)) continue
    byPath.set(filePath, { path: filePath, content: normalizeFileContent(match[2]) })
  }

  return Array.from(byPath.values())
}

function tryRecoverIncompleteFiles(
  xml: string,
  files: GeneratedFile[],
  errors: string[]
): boolean {
  if (xml.includes('</files>')) return false

  const incomplete = INCOMPLETE_FILE_REGEX.exec(xml)
  if (!incomplete) return false

  const filePath = incomplete[1].trim()
  if (files.some((f) => f.path === filePath)) return false
  if (!validateExtension(filePath)) return false

  let content = normalizeFileContent(incomplete[2])
  content = content.replace(/<\/file>[\s\S]*$/i, '').trimEnd()

  if (content.length < 1) return false

  files.push({ path: filePath, content })
  errors.push(`Recovered partial file "${filePath}" from incomplete XML`)
  return true
}

function normalizeFileContent(raw: string): string {
  let content = raw.trim()

  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/s.exec(content)
  if (cdata) content = cdata[1]

  return stripMarkdownFenceWrapper(decodeBasicEntities(content)).trimEnd()
}

function stripMarkdownFenceWrapper(content: string): string {
  const fenced = /^```(?:html|css|js|javascript|json|svg|xml|csv|md|markdown|txt)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(content.trim())
  if (fenced) return fenced[1]

  return content
    .replace(/^```(?:html|css|js|javascript|json|svg|xml|csv|md|markdown|txt)?[ \t]*\r?\n/i, '')
    .replace(/\r?\n```\s*$/i, '')
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

function validateExtension(filePath: string): boolean {
  return /\.(html|css|js|svg|json|csv|md|txt|xml)$/i.test(filePath)
}

export function extractMessageOutsideXml(text: string): string {
  return text
    .replace(/```(?:xml)?\s*[\s\S]*?```/gi, '')
    .replace(/<files[\s\S]*?<\/files>/gi, '')
    .replace(/<files[\s>][\s\S]*/gi, '')
    .replace(/<plan[\s\S]*?<\/plan>/gi, '')
    .replace(/<plan[\s>][\s\S]*?(?=<files[\s>]|$)/gi, '')
    .replace(/<task\s+[^>]*>[\s\S]*?<\/task>/gi, '')
    .replace(/<file\s+path=["'][^"']+["'][^>]*>[\s\S]*?<\/file>/gi, '')
    .replace(/<!--\s*protope:mode=(?:answer|generate)\s*-->/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
