import { marked } from 'marked'
import type { ChatMessage } from '@shared/types/ai'
import type { ExpertConversation } from '@shared/types/expert'
import { stripExpertMentionsFromText } from '@shared/expert/conversationText'

marked.setOptions({ gfm: true, breaks: true })

const WORD_STYLES = `
body { font-family: "PingFang SC", "Microsoft YaHei", sans-serif; font-size: 11pt; line-height: 1.6; color: #1a1a1a; }
h1 { font-size: 18pt; margin: 0 0 12pt; }
h2 { font-size: 13pt; margin: 18pt 0 8pt; color: #333; border-bottom: 1px solid #ddd; padding-bottom: 4pt; }
.user-label { color: #2563eb; }
.assistant-label { color: #059669; }
p { margin: 0 0 8pt; }
ul, ol { margin: 0 0 8pt 18pt; padding: 0; }
li { margin-bottom: 4pt; }
blockquote { margin: 8pt 0; padding: 6pt 12pt; border-left: 3pt solid #93c5fd; color: #555; }
code { font-family: Consolas, monospace; font-size: 10pt; background: #f3f4f6; padding: 1pt 4pt; }
pre { font-family: Consolas, monospace; font-size: 10pt; background: #f3f4f6; padding: 8pt; white-space: pre-wrap; }
pre code { background: none; padding: 0; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0; }
th, td { border: 1px solid #ddd; padding: 4pt 8pt; text-align: left; }
th { background: #f9fafb; }
a { color: #2563eb; }
.meta { font-size: 9pt; color: #888; margin-bottom: 16pt; }
`

function renderMarkdown(content: string): string {
  return marked.parse(content, { async: false }) as string
}

function buildWordHtml(title: string, meta: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>${WORD_STYLES}</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<div class="meta">${escapeHtml(meta)}</div>
${bodyHtml}
</body>
</html>`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString()
}

function buildExchangeSection(userContent: string, assistantContent: string): string {
  return `
<section>
  <h2 class="user-label">用户</h2>
  <div>${renderMarkdown(userContent)}</div>
  <h2 class="assistant-label">AI 专家</h2>
  <div>${renderMarkdown(assistantContent)}</div>
</section>`
}

export function buildConversationWordHtml(
  conversation: ExpertConversation,
  expertName?: string
): string {
  const title = stripExpertMentionsFromText(conversation.title)
  const meta = [
    expertName ? `专家：${expertName}` : null,
    `导出时间：${new Date().toLocaleString()}`
  ]
    .filter(Boolean)
    .join(' · ')

  const sections: string[] = []
  const messages = conversation.messages.filter(
    (message) =>
      message.kind !== 'step' &&
      message.kind !== 'thinking' &&
      (message.role === 'user' || message.role === 'assistant')
  )

  for (let index = 0; index < messages.length; index++) {
    const message = messages[index]
    if (message.role !== 'user') continue
    const next = messages[index + 1]
    if (next?.role === 'assistant' && next.content.trim()) {
      sections.push(buildExchangeSection(message.content, next.content))
      index++
    } else if (message.content.trim()) {
      sections.push(`
<section>
  <h2 class="user-label">用户</h2>
  <div>${renderMarkdown(message.content)}</div>
</section>`)
    }
  }

  return buildWordHtml(title, meta, sections.join('\n'))
}

export function buildMessagePairWordHtml(
  conversationTitle: string,
  userMessage: ChatMessage,
  assistantMessage: ChatMessage,
  expertName?: string
): string {
  const title = stripExpertMentionsFromText(conversationTitle)
  const meta = [
    expertName ? `专家：${expertName}` : null,
    `时间：${formatMessageTime(assistantMessage.timestamp)}`
  ]
    .filter(Boolean)
    .join(' · ')

  const body = buildExchangeSection(userMessage.content, assistantMessage.content)
  return buildWordHtml(`${title} - 对话摘录`, meta, body)
}

export function sanitizeWordFilename(name: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim()
  return cleaned || '专家对话'
}
