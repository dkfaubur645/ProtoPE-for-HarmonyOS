import type { AttachedFileTag, MessageSegment } from '@shared/types/ai'

export function buildPlainText(input: string, attachments: AttachedFileTag[]): string {
  const text = input.trim()
  if (!text && attachments.length === 0) return ''
  if (!text) return attachments.map((item) => `[${item.name}]`).join('')
  if (attachments.length === 0) return text
  return `${text} ${attachments.map((item) => `[${item.name}]`).join(' ')}`.trim()
}

export function hasInputContent(input: string, attachments: AttachedFileTag[]): boolean {
  return Boolean(input.trim()) || attachments.length > 0
}

export function buildMessageSegments(
  input: string,
  attachments: AttachedFileTag[]
): MessageSegment[] {
  const segments: MessageSegment[] = []
  const text = input

  if (text) {
    segments.push({ type: 'text', value: text })
  }

  for (const tag of attachments) {
    segments.push({ type: 'attachment', tag })
  }

  return segments
}
