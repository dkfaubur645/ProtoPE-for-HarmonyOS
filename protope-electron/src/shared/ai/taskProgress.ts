import type { GenerationTaskItem } from '@shared/types/ai'

function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase()
}

function fileName(path: string): string {
  return normalizePath(path).split('/').pop() ?? path
}

/** 中文别名映射：让任务标签里说"登录页"也能匹配到 login.html。 */
const CHINESE_FILE_ALIASES: Array<{ regex: RegExp; matches: (path: string) => boolean }> = [
  { regex: /登录|login|signin/i, matches: (p) => /login|signin/i.test(p) },
  { regex: /注册|sign[\s-]?up|register/i, matches: (p) => /register|signup/i.test(p) },
  { regex: /首页|主页|home|index|入口/i, matches: (p) => /index|home/i.test(p) },
  { regex: /仪表盘|控制台|dashboard/i, matches: (p) => /dashboard/i.test(p) },
  { regex: /详情|detail/i, matches: (p) => /detail/i.test(p) },
  { regex: /设置|偏好|settings|preferences?/i, matches: (p) => /settings|preferences?/i.test(p) },
  { regex: /列表|清单|list/i, matches: (p) => /list/i.test(p) },
  { regex: /用户|账户|users?|accounts?/i, matches: (p) => /users?|accounts?/i.test(p) },
  { regex: /样式|主题|styles?|theme|css/i, matches: (p) => /\.css$/i.test(p) },
  { regex: /脚本|逻辑|交互|script|js/i, matches: (p) => /\.js$/i.test(p) }
]

function fuzzyLabelMatchesPath(label: string, writtenPath: string): boolean {
  const base = fileName(writtenPath)
  const baseNoExt = base.replace(/\.(html|css|js)$/i, '')
  const normalizedLabel = label.toLowerCase()

  if (normalizedLabel.includes(base) || normalizedLabel.includes(baseNoExt)) {
    return true
  }

  for (const alias of CHINESE_FILE_ALIASES) {
    if (alias.regex.test(normalizedLabel) && alias.matches(writtenPath)) {
      return true
    }
  }

  return false
}

function taskMatchesFile(task: GenerationTaskItem, writtenPath: string): boolean {
  const normalizedWritten = normalizePath(writtenPath)

  if (task.files?.some((file) => normalizePath(file) === normalizedWritten)) {
    return true
  }

  return fuzzyLabelMatchesPath(task.label, writtenPath)
}

/** Mark tasks complete when their linked files have been written. */
export function applyWrittenFilesToTasks(
  tasks: GenerationTaskItem[],
  writtenPaths: string[]
): GenerationTaskItem[] {
  if (tasks.length === 0 || writtenPaths.length === 0) return tasks

  const written = new Set(writtenPaths.map(normalizePath))

  return tasks.map((task) => {
    if (task.status === 'completed') return task

    if (task.files && task.files.length > 0) {
      const normalizedFiles = task.files.map(normalizePath)
      const allWritten = normalizedFiles.every((file) => written.has(file))
      if (allWritten) return { ...task, status: 'completed' as const }
      const someWritten = normalizedFiles.some((file) => written.has(file))
      if (someWritten) return { ...task, status: 'running' as const }
      return task
    }

    const matched = writtenPaths.some((path) => taskMatchesFile(task, path))
    if (matched) return { ...task, status: 'completed' as const }
    return task
  })
}

/** Mark tasks as running when their files appear in the streaming parse result. */
export function applyStreamingFilesToTasks(
  tasks: GenerationTaskItem[],
  streamingPaths: string[]
): GenerationTaskItem[] {
  if (tasks.length === 0 || streamingPaths.length === 0) return tasks

  let next = tasks.map((task) => ({ ...task }))
  const hasRunning = next.some((task) => task.status === 'running')

  for (const path of streamingPaths) {
    next = next.map((task) => {
      if (task.status === 'completed') return task
      if (taskMatchesFile(task, path)) {
        return { ...task, status: 'running' as const }
      }
      return task
    })
  }

  if (!hasRunning) {
    const firstPending = next.find((task) => task.status === 'pending')
    if (firstPending) {
      next = next.map((task) =>
        task.id === firstPending.id ? { ...task, status: 'running' as const } : task
      )
    }
  }

  return next
}

export function finalizeTaskStatuses(
  tasks: GenerationTaskItem[],
  outcome: 'completed' | 'failed'
): GenerationTaskItem[] {
  return tasks.map((task) => {
    if (task.status === 'completed') return task
    if (outcome === 'failed') {
      return { ...task, status: task.status === 'running' ? 'failed' : task.status }
    }
    return { ...task, status: 'completed' as const }
  })
}

export function countCompletedTasks(tasks: GenerationTaskItem[]): number {
  return tasks.filter((task) => task.status === 'completed').length
}
