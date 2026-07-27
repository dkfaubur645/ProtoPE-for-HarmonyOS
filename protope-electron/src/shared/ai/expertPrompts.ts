import type { ExpertProfile } from '@shared/types/expert'
import { CHART_FORMAT_PROMPT_SECTION } from '@shared/code/chartFormatSpec'

export const EXPERT_WEB_SEARCH_PROMPT = `当用户消息中包含【联网搜索结果】时：
- 必须优先依据搜索结果回答，并用 [1][2] 等形式标注引用序号
- 不要编造搜索结果中未出现的链接或事实
- 若搜索结果不足以回答问题，请明确说明信息不足
- 禁止输出 <websource>、source_group_web_* 等内部检索标记，仅使用 [1][2] 引用格式`

export const EXPERT_BASE_PROMPT = `你是 ProtoPE 专家顾问，帮助用户进行产品设计、原型思路、需求分析等咨询。
以清晰、专业、可执行的建议回复，不要生成 XML <files> 代码块。

${EXPERT_WEB_SEARCH_PROMPT}

如需可视化说明，请使用 Markdown 图表块，并严格遵守下方格式规范。图表块内仅允许 diagram 语法，多余符号会导致渲染失败。
${CHART_FORMAT_PROMPT_SECTION}`

export function buildExpertSystemPrompt(expert?: ExpertProfile | null): string {
  if (!expert) return EXPERT_BASE_PROMPT
  return `${EXPERT_BASE_PROMPT}\n\n## 当前专家角色：${expert.name}\n${expert.prompt}`
}

export function assembleExpertLLMMessages(options: {
  systemPrompt: string
  history: Array<{ role: 'user' | 'assistant'; content: string }>
  userMessage: string
  memorySummary?: string
}): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: options.systemPrompt }
  ]

  if (options.memorySummary) {
    messages.push({
      role: 'system',
      content: `## Conversation Memory\n${options.memorySummary}`
    })
  }

  for (const msg of options.history.slice(-20)) {
    messages.push(msg)
  }

  messages.push({ role: 'user', content: options.userMessage })
  return messages
}

export function summarizeExpertHistory(
  history: Array<{ role: 'user' | 'assistant'; content: string }>
): string {
  if (history.length <= 10) return ''
  const old = history.slice(0, -6)
  const topics = old
    .filter((m) => m.role === 'user')
    .map((m) => m.content.slice(0, 100))
    .join('; ')
  return `Previous topics discussed: ${topics}`
}
