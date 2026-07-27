import { ALLOWED_EXTENSIONS } from '@shared/constants'
import type { AttachedFileContent } from '@shared/types/ai'

const TEXT_ATTACHMENT_EXTENSIONS = new Set([
  '.html',
  '.css',
  '.js',
  '.md',
  '.excalidraw'
])

const BINARY_ATTACHMENT_LABELS: Record<string, string> = {
  '.pdf': 'PDF 文档',
  '.doc': 'Word 文档',
  '.docx': 'Word 文档',
  '.xls': 'Excel 表格',
  '.xlsx': 'Excel 表格',
  '.jpg': '图片',
  '.jpeg': '图片',
  '.png': '图片',
  '.webp': '图片',
  '.mp4': '视频'
}

export function getAttachmentExtension(name: string): string {
  const cleanName = name.split(/[?#]/)[0] ?? name
  const dot = cleanName.lastIndexOf('.')
  return dot >= 0 ? cleanName.slice(dot).toLowerCase() : ''
}

export function isSupportedChatAttachmentName(name: string): boolean {
  const ext = getAttachmentExtension(name)
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext)
}

export function isReadableChatAttachmentName(name: string): boolean {
  return TEXT_ATTACHMENT_EXTENSIONS.has(getAttachmentExtension(name))
}

export function detectAttachmentLanguage(name: string): AttachedFileContent['language'] {
  const ext = getAttachmentExtension(name)
  if (ext === '.html') return 'html'
  if (ext === '.css') return 'css'
  if (ext === '.js') return 'javascript'
  if (ext === '.md') return 'markdown'
  if (ext === '.excalidraw') return 'json'
  return undefined
}

export function buildBinaryAttachmentContent(path: string, name: string, size?: number): string {
  const ext = getAttachmentExtension(name)
  const label = BINARY_ATTACHMENT_LABELS[ext] ?? '二进制资源'
  const sizeLine = typeof size === 'number' ? `\nSize: ${formatBytes(size)}` : ''
  return [
    `${label}已添加为项目资源引用。`,
    `File: ${name}`,
    `Path: ${path}${sizeLine}`,
    '',
    'AI 可以在原型中引用该项目文件路径，但不能直接读取或改写其二进制内容。'
  ].join('\n')
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(1)} MB`
}
