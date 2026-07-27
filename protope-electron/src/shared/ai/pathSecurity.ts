import path from 'path'
import {
  WEB_PROTOTYPE_EXTENSIONS,
  PROTOTYPE_AI_WRITABLE_EXTENSIONS,
  isPrototypeAIWritableExtension
} from '@shared/constants'

/** Core config files that AI must never overwrite */
export const PROTECTED_FILE_NAMES = new Set([
  '.protope.json',
  'package.json',
  'package-lock.json',
  'electron.vite.config.ts',
  'vite.config.ts',
  'tsconfig.json',
  'tsconfig.web.json',
  'tsconfig.node.json'
])

export const PROTECTED_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  'out',
  'dist',
  'src',
  '.protope'
])

export interface PathValidationResult {
  ok: boolean
  relativePath?: string
  fullPath?: string
  error?: string
}

/** Normalize and validate a relative path for AI-generated files */
export function validateGeneratedPath(
  projectRoot: string,
  rawPath: string
): PathValidationResult {
  if (!rawPath || typeof rawPath !== 'string') {
    return { ok: false, error: 'Empty file path' }
  }

  let normalized = rawPath.replace(/\\/g, '/').trim()

  if (path.isAbsolute(normalized)) {
    return { ok: false, error: 'Absolute paths are not allowed' }
  }

  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    return { ok: false, error: 'Absolute paths are not allowed' }
  }

  const segments = normalized.split('/').filter(Boolean)
  if (segments.some((s) => s === '..')) {
    return { ok: false, error: 'Path traversal (..) is not allowed' }
  }

  if (segments.some((s) => PROTECTED_DIR_NAMES.has(s.toLowerCase()))) {
    return { ok: false, error: `Writing to protected directory segment is forbidden` }
  }

  const fileName = segments[segments.length - 1] ?? ''
  if (PROTECTED_FILE_NAMES.has(fileName.toLowerCase())) {
    return { ok: false, error: `Protected file "${fileName}" cannot be overwritten` }
  }

  const ext = path.extname(fileName).toLowerCase()
  if (!isPrototypeAIWritableExtension(ext)) {
    if (
      ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp' ||
      ext === '.gif' || ext === '.bmp' || ext === '.ico' ||
      ext === '.woff' || ext === '.woff2' || ext === '.ttf' || ext === '.otf' ||
      ext === '.mp3' || ext === '.mp4' || ext === '.wav' || ext === '.webm' ||
      ext === '.pdf' || ext === '.doc' || ext === '.docx' || ext === '.xls' || ext === '.xlsx'
    ) {
      return {
        ok: false,
        error: `禁止生成二进制资源 "${ext}"。请改用 inline SVG、引用用户已上传的资源，或用 emoji / CSS 占位。`
      }
    }
    return {
      ok: false,
      error: `Only ${PROTOTYPE_AI_WRITABLE_EXTENSIONS.join(', ')} files are allowed`
    }
  }

  // 至少要保留一个 HTML 入口（限制：单文件校验阶段不能判断整批，只能后置校验）
  void WEB_PROTOTYPE_EXTENSIONS

  const relativePath = segments.join('/')
  const resolvedRoot = path.resolve(projectRoot)
  const fullPath = path.resolve(resolvedRoot, relativePath)

  if (!fullPath.startsWith(resolvedRoot + path.sep) && fullPath !== resolvedRoot) {
    return { ok: false, error: 'Path escapes project root' }
  }

  return { ok: true, relativePath, fullPath }
}

/** Resolve a unique path when conflict strategy is rename */
export function resolveUniquePath(basePath: string, existingPaths: Set<string>): string {
  if (!existingPaths.has(basePath)) return basePath

  const dir = path.dirname(basePath)
  const ext = path.extname(basePath)
  const name = path.basename(basePath, ext)

  let i = 1
  while (i < 1000) {
    const candidate = path.join(dir, `${name}-${i}${ext}`)
    if (!existingPaths.has(candidate)) return candidate
    i++
  }

  return path.join(dir, `${name}-${Date.now()}${ext}`)
}
