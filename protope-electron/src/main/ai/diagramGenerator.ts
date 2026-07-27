import type { DiagramGenerateRequest, DiagramGenerateResult } from '@shared/types/ai'
import { aiService } from './AIService'

/**
 * Build a prompt that asks the LLM to generate a Mermaid architecture diagram
 * based on the project's HTML pages, requirements, and plan.
 */
function buildDiagramPrompt(request: DiagramGenerateRequest): string {
  const parts: string[] = []

  parts.push('你是一个软件架构师。请根据以下项目信息，生成一个 Mermaid 架构图（graph TD 格式），展示该原型项目的功能模块架构。')
  parts.push('')
  parts.push(`项目名称：${request.projectName}`)
  parts.push('')

  if (request.htmlPages.length > 0) {
    parts.push('## 当前项目 HTML 页面')
    for (const page of request.htmlPages) {
      parts.push(`- ${page.name} (${page.path})`)
    }
    parts.push('')
  }

  if (request.requirements.length > 0) {
    parts.push('## 需求项列表')
    for (const req of request.requirements) {
      const pageInfo = req.pagePath ? ` [关联页面: ${req.pagePath}]` : ''
      parts.push(`- ${req.name}${pageInfo}`)
    }
    parts.push('')
  }

  if (request.planRequirements && request.planRequirements.length > 0) {
    parts.push('## 最近一次确认的需求要点')
    for (const r of request.planRequirements) {
      parts.push(`- ${r}`)
    }
    parts.push('')
  }

  if (request.planTasks && request.planTasks.length > 0) {
    parts.push('## 最近一次执行计划')
    for (const t of request.planTasks) {
      const files = t.files && t.files.length > 0 ? `（文件：${t.files.join(', ')}）` : ''
      parts.push(`- ${t.label}${files}`)
    }
    parts.push('')
  }

  parts.push('## 要求')
  parts.push('1. 使用 Mermaid graph TD 语法生成架构图')
  parts.push('2. 每个 HTML 页面作为一个功能模块节点')
  parts.push('3. 用箭头表示页面之间的导航/跳转关系')
  parts.push('4. 节点使用中文标签，清晰描述功能')
  parts.push('5. 如果项目只有一个页面，则展示该页面的内部功能模块划分')
  parts.push('6. 使用不同的颜色或样式区分不同类别的模块（如：入口页面、功能页面、弹窗等）')
  parts.push('7. 仅输出 Mermaid 代码块，不要输出任何其他解释文字')
  parts.push('')
  parts.push('```mermaid')
  parts.push('graph TD')
  parts.push('```')

  return parts.join('\n')
}

/**
 * Extract the Mermaid diagram code from the LLM response.
 * Handles responses that may include markdown code fences.
 */
function extractMermaidCode(response: string): string {
  // Try to extract from markdown code fence
  const fenceMatch = /```mermaid\s*\n([\s\S]*?)```/i.exec(response)
  if (fenceMatch) {
    return fenceMatch[1].trim()
  }

  // Try generic code fence
  const genericMatch = /```\s*\n([\s\S]*?)```/i.exec(response)
  if (genericMatch) {
    return genericMatch[1].trim()
  }

  // If it starts with "graph" or "flowchart", treat the whole response as mermaid
  const trimmed = response.trim()
  if (/^(graph|flowchart)\s/i.test(trimmed)) {
    return trimmed
  }

  // Fallback: return the response as-is
  return trimmed
}

/**
 * Generate an architecture diagram using the active AI provider.
 * This is called from the main process via IPC.
 */
export async function generateArchitectureDiagram(
  request: DiagramGenerateRequest
): Promise<DiagramGenerateResult> {
  const prompt = buildDiagramPrompt(request)

  const messages = [
    {
      role: 'system' as const,
      content: '你是一个专业的软件架构师，擅长用 Mermaid 图表描述系统架构。请严格按照用户要求输出，不要添加额外解释。'
    },
    {
      role: 'user' as const,
      content: prompt
    }
  ]

  // Read the active AI config from the renderer store via IPC-friendly approach.
  // Since we're in the main process, we need to get the config from the persisted store.
  // We use a simple approach: the renderer passes provider/model/apiKey in the request.
  // But since DiagramGenerateRequest doesn't have those fields, we'll read from the
  // persisted config file directly.

  const { readAIConfigFromDisk } = await import('./aiConfigReader')
  const config = await readAIConfigFromDisk()

  const content = await aiService.chat(messages, {
    provider: config.provider,
    model: config.model,
    apiKey: config.apiKey,
    baseURL: config.baseURL
  })

  const diagram = extractMermaidCode(content)

  return { diagram }
}
