import type { GenerationTaskItem } from '@shared/types/ai'

export interface ParsedPlanTask {
  id: string
  label: string
  files: string[]
}

const TASK_TAG_REGEX =
  /<task\s+id=["']([^"']+)["'](?:\s+files=["']([^"']*)["'])?[^>]*>([\s\S]*?)<\/task>/gi

const INCOMPLETE_TASK_REGEX =
  /<task\s+id=["']([^"']+)["'](?:\s+files=["']([^"']*)["'])?[^>]*>([\s\S]*)$/i

function normalizeFileList(raw?: string): string[] {
  if (!raw?.trim()) return []
  return raw
    .split(/[,，;；\s]+/)
    .map((part) => part.trim().replace(/^\/+/, ''))
    .filter(Boolean)
}

function normalizeTaskLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export function extractPlanBlock(text: string): string | null {
  const fenced = text.match(/```(?:xml)?\s*\n([\s\S]*?)```/i)
  if (fenced) {
    const inner = fenced[1]
    if (/<plan[\s>]/i.test(inner)) return inner
  }

  const complete = text.match(/<plan[\s\S]*?<\/plan>/i)
  if (complete) return complete[0]

  const partial = text.match(/<plan[\s>][\s\S]*/i)
  if (partial) return partial[0]

  if (/<task\s+id=/i.test(text)) return text

  return null
}

export function parsePlanTasks(text: string): ParsedPlanTask[] {
  const plan = extractPlanBlock(text)
  if (!plan) return []

  const byId = new Map<string, ParsedPlanTask>()
  let match: RegExpExecArray | null
  const regex = new RegExp(TASK_TAG_REGEX.source, TASK_TAG_REGEX.flags)

  while ((match = regex.exec(plan)) !== null) {
    const id = match[1].trim()
    const label = normalizeTaskLabel(match[3])
    if (!id || !label) continue
    byId.set(id, {
      id,
      label,
      files: normalizeFileList(match[2])
    })
  }

  const incomplete = INCOMPLETE_TASK_REGEX.exec(plan)
  if (incomplete) {
    const id = incomplete[1].trim()
    const label = normalizeTaskLabel(incomplete[3].replace(/<\/task>[\s\S]*$/i, ''))
    if (id && label && !byId.has(id)) {
      byId.set(id, {
        id,
        label,
        files: normalizeFileList(incomplete[2])
      })
    }
  }

  return Array.from(byId.values())
}

export function parseStreamingPlanTasks(buffer: string): ParsedPlanTask[] {
  return parsePlanTasks(buffer)
}

export function planTasksToGenerationItems(
  tasks: ParsedPlanTask[],
  status: GenerationTaskItem['status'] = 'pending'
): GenerationTaskItem[] {
  return tasks.map((task) => ({
    id: task.id,
    label: task.label,
    files: task.files.length > 0 ? task.files : undefined,
    status
  }))
}

export function buildFallbackTasksFromFiles(
  filePaths: string[],
  previous: GenerationTaskItem[] = [],
  status: GenerationTaskItem['status'] = 'pending'
): GenerationTaskItem[] {
  const unique = Array.from(new Set(filePaths.map((path) => path.replace(/^\/+/, ''))))
  const prevByFile = new Map<string, GenerationTaskItem>()
  for (const task of previous) {
    for (const file of task.files ?? []) {
      prevByFile.set(file.replace(/^\/+/, '').toLowerCase(), task)
    }
  }

  return unique.map((path, index) => {
    const prev = prevByFile.get(path.toLowerCase())
    const name = path.split('/').pop() ?? path
    return {
      id: prev?.id ?? `file-${index + 1}`,
      label: prev?.label ?? `生成 ${name}`,
      files: [path],
      status: prev?.status ?? status
    }
  })
}

export function mergePlanTasksWithPrevious(
  tasks: ParsedPlanTask[],
  previous: GenerationTaskItem[]
): GenerationTaskItem[] {
  const prevById = new Map(
    previous.filter((task) => task.id !== 'planning' && task.id !== 'retry').map((task) => [task.id, task])
  )

  return tasks.map((task) => {
    const prev = prevById.get(task.id)
    return {
      id: task.id,
      label: task.label,
      files: task.files.length > 0 ? task.files : undefined,
      status: prev?.status ?? 'pending'
    }
  })
}
