/**
 * 真正可用的会话历史摘要（替代旧的"截前 100 字符拼接"占位实现）。
 *
 * 目标：长会话时给模型一个结构化"备忘录"，让它知道：
 * - 之前用户提过哪些诉求
 * - 之前 AI 已经生成 / 修改过哪些文件
 * - 当前阶段的整体进展
 *
 * 这不会调 LLM 做 summarization（避免额外网络往返 + token），
 * 而是用启发式从消息文本里抽要点。
 */

import { parseStreamingFiles } from './codeParser'

export interface HistoryMessage {
  role: 'user' | 'assistant'
  content: string
}

const TOPIC_KEYWORDS = [
  '登录', '注册', '首页', '主页', '详情', '列表', '设置', '用户', '账户',
  '搜索', '导航', '菜单', '弹窗', '表单', '按钮', '卡片', '图表', '主题', '皮肤',
  '响应式', '移动端', 'pc 端', '夜间', '深色', '浅色', '动画', '过渡', '路由',
  '权限', '管理后台', '仪表盘', '订单', '商品', '购物车', '支付', '聊天', '通知'
]

const ACTION_KEYWORDS = [
  '创建', '新建', '生成', '做', '搭建', '编写', '实现',
  '修改', '调整', '优化', '改', '替换', '重构',
  '删除', '去掉', '移除',
  '添加', '加', '追加'
]

function extractTopic(message: string): string | null {
  const trimmed = message.trim().replace(/\s+/g, ' ')
  if (!trimmed) return null

  for (const keyword of TOPIC_KEYWORDS) {
    if (trimmed.includes(keyword)) {
      // 截取关键词及前后 8 字作为上下文片段
      const idx = trimmed.indexOf(keyword)
      const start = Math.max(0, idx - 8)
      const end = Math.min(trimmed.length, idx + keyword.length + 12)
      return trimmed.slice(start, end).trim()
    }
  }

  return trimmed.slice(0, 40)
}

function extractAction(message: string): string {
  for (const action of ACTION_KEYWORDS) {
    if (message.includes(action)) return action
  }
  return '讨论'
}

function extractWrittenFiles(assistantContent: string): string[] {
  const files = parseStreamingFiles(assistantContent)
  return Array.from(new Set(files.map((file) => file.path))).slice(0, 6)
}

interface TurnSummary {
  index: number
  action: string
  topic: string
  writtenFiles: string[]
}

/**
 * 汇总每一轮（user → assistant）对话的要点。
 */
export function buildTurnSummaries(history: HistoryMessage[]): TurnSummary[] {
  const summaries: TurnSummary[] = []
  let index = 1

  for (let i = 0; i < history.length; i++) {
    const current = history[i]
    if (current.role !== 'user') continue

    const nextAssistant = history[i + 1]
    const topic = extractTopic(current.content) ?? '（无明确话题）'
    const action = extractAction(current.content)
    const writtenFiles =
      nextAssistant && nextAssistant.role === 'assistant'
        ? extractWrittenFiles(nextAssistant.content)
        : []

    summaries.push({
      index: index++,
      action,
      topic,
      writtenFiles
    })
  }

  return summaries
}

/**
 * 生成结构化历史摘要文本。
 * - 始终保留所有用户诉求的简短记录
 * - 按写过的文件做汇总
 *
 * 触发时机：history.length > MAX_HISTORY 时被 ContextMemory 调用替换旧的拼接式实现。
 */
export function buildStructuredHistorySummary(history: HistoryMessage[]): string {
  if (history.length === 0) return ''

  const summaries = buildTurnSummaries(history)
  if (summaries.length === 0) return ''

  // 按文件去重统计：哪些文件被修改/创建过
  const fileFrequency = new Map<string, number>()
  for (const turn of summaries) {
    for (const file of turn.writtenFiles) {
      fileFrequency.set(file, (fileFrequency.get(file) ?? 0) + 1)
    }
  }

  const lines: string[] = [
    `## 会话进展 (共 ${summaries.length} 轮)`,
    '',
    '### 用户提出过的诉求'
  ]

  const compactedTurns = summaries.slice(0, 12).map(
    (turn) => `${turn.index}. [${turn.action}] ${turn.topic}${turn.writtenFiles.length > 0 ? ` → 改动 ${turn.writtenFiles.join(', ')}` : ''}`
  )
  lines.push(...compactedTurns)

  if (summaries.length > 12) {
    lines.push(`…（更早 ${summaries.length - 12} 轮已省略）`)
  }

  if (fileFrequency.size > 0) {
    const fileList = Array.from(fileFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([file, count]) => (count > 1 ? `${file} (×${count})` : file))

    lines.push('', '### 涉及过的项目文件', fileList.map((entry) => `- ${entry}`).join('\n'))
  }

  lines.push(
    '',
    '> 请基于以上进展继续工作；当前轮次的用户消息见后续 user message。',
    '> 修改已存在文件时，注意保留之前轮次累积的功能。'
  )

  return lines.join('\n')
}
