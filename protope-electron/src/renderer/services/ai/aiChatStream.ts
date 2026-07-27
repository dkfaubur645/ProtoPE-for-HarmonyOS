import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import type { ApplyGenerationPayload, ChatStreamRequest } from '@shared/types/ai'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { getAIClient } from '@renderer/services/ai/AIClient'
import { applyGeneratedFiles, applyGeneratedFilesWithOutcome } from '@renderer/services/ai/applyGeneration'
import { joinPath, pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { loadProjectWebFiles } from '@renderer/services/ai/projectContext'
import {
  normalizeGeneratedToCanonical,
  resolveCanonicalProjectFiles
} from '@shared/ai/projectFiles'
import { buildFormatRetryPrompt } from '@shared/ai/prompts'
import {
  buildGenerationSummary,
  formatGeneratingStepDetail,
  formatWritingStepDetail,
  parseGeneratedFilesWithFallback,
  parseStreamingFiles,
  PARSE_ERROR_FALLBACK
} from '@shared/ai/codeParser'
import { filterValidGeneratedFiles } from '@shared/ai/fileContentValidation'
import { isComplexGenerationRequest } from '@shared/ai/complexRequest'
import {
  shouldRequirePlanConfirmation,
  buildPlanOnlyInstruction,
  parsePlanContent
} from '@shared/ai/planConfirmation'
import {
  buildFallbackTasksFromFiles,
  mergePlanTasksWithPrevious,
  parseStreamingPlanTasks
} from '@shared/ai/taskParser'
import {
  applyStreamingFilesToTasks,
  applyWrittenFilesToTasks,
  finalizeTaskStatuses
} from '@shared/ai/taskProgress'
import type { GenerationTaskItem } from '@shared/types/ai'
import {
  buildAnswerSummary,
  detectProtopeResponseMode,
  shouldTreatAsAnswerOnly
} from '@shared/ai/responseMode'
import { diagnoseGenerationOutcome, formatDiagnosisForSummary } from '@shared/ai/diagnosis'
import { notifyUser } from '@renderer/services/notification/notifyUser'
import {
  countClosedFileTags,
  isLikelyUnchanged,
  pickApplyDelay
} from '@shared/ai/streamScheduling'
import { randomUUID } from '@renderer/utils/id'
import { throttle } from '@renderer/utils/throttle'
import { formatAIStreamError } from '@renderer/utils/formatAIStreamError'

const STEP_UPDATE_MS = 500
const THINKING_UPDATE_MS = 400
const PERMISSION_DENIED_MESSAGE = '已拒绝写入权限，文件未保存到项目。'

/**
 * Stream session — 每个 requestId 一个独立会话，避免多窗口/并发请求共用模块级状态。
 *
 * 旧实现把 localStreamBuffer / formatRetryAttempted / writtenPaths 都放在模块作用域，
 * 一旦同时有两个聊天面板（虽然当前 UI 只有一个，但专家窗口已独立）就会污染状态。
 */
interface StreamSession {
  requestId: string
  streamBuffer: string
  thinkingBuffer: string
  lastGenerateStepDetail: string
  writtenPaths: Set<string>
  writePermissionDenied: boolean
  generationFinalized: boolean
  formatRetryAttempted: boolean
  expectTaskPlan: boolean
  /** Patch 10 — 是否处于 plan-only 模式（长输入两轮制第一轮）。 */
  planOnly: boolean
  /** 原始用户消息（用于 plan 第二轮恢复）。 */
  originalUserMessage: string
  taskListMessageId: string | null
  currentTaskItems: GenerationTaskItem[]
  stepIds: Partial<Record<GenerationStepKind, string>>
  thinkingId: string | null
  applyTimer: ReturnType<typeof setTimeout> | null
  applyInFlight: boolean
  applyQueued: boolean
  hasFlushedOnce: boolean
  lastFlushBufferLength: number
  lastFlushMaxFileSize: number
  cachedProjectWebFiles: Array<{ path: string; content: string }> | null
}

function createSession(requestId: string): StreamSession {
  return {
    requestId,
    streamBuffer: '',
    thinkingBuffer: '',
    lastGenerateStepDetail: '',
    writtenPaths: new Set(),
    writePermissionDenied: false,
    generationFinalized: false,
    formatRetryAttempted: false,
    expectTaskPlan: false,
    planOnly: false,
    originalUserMessage: '',
    taskListMessageId: null,
    currentTaskItems: [],
    stepIds: {},
    thinkingId: null,
    applyTimer: null,
    applyInFlight: false,
    applyQueued: false,
    hasFlushedOnce: false,
    lastFlushBufferLength: 0,
    lastFlushMaxFileSize: 0,
    cachedProjectWebFiles: null
  }
}

/** Active session for the currently streaming request, if any. */
let session: StreamSession | null = null
let lastStreamRequest: ChatStreamRequest | null = null
let streamAttached = false
let currentProvider = ''

type GenerationStepKind = 'analyze' | 'generate' | 'write'

export interface AIChatStreamDeps {
  ipc: IPCClient
  refreshTree: () => Promise<void>
  syncFileContent: (
    path: string,
    content: string,
    options?: { activate?: boolean; fromGeneration?: boolean }
  ) => void
}

export function registerStreamRequest(request: ChatStreamRequest): void {
  lastStreamRequest = request
  // 保留 beginGenerationSteps 已创建的 session（含 stepIds），只补充 planOnly / originalUserMessage
  if (session && session.requestId === request.requestId) {
    if (request.planOnly) {
      session.planOnly = true
      session.originalUserMessage = request.originalUserMessage ?? request.userMessage
    }
    return
  }
  session = createSession(request.requestId)
  if (request.planOnly) {
    session.planOnly = true
    session.originalUserMessage = request.originalUserMessage ?? request.userMessage
  }
}

function ensureSession(): StreamSession {
  if (!session) {
    session = createSession(useChatStore.getState().currentRequestId ?? 'unknown')
  }
  return session
}

async function startFormatRetry(deps: AIChatStreamDeps, failedContent: string): Promise<boolean> {
  if (!lastStreamRequest || !session || session.formatRetryAttempted) return false
  session.formatRetryAttempted = true

  const retryRequestId = randomUUID()
  session.generationFinalized = false
  // 复用旧 session 的 step ids（生成进度等）
  const oldSession = session
  oldSession.requestId = retryRequestId
  oldSession.streamBuffer = ''
  oldSession.thinkingBuffer = ''
  oldSession.thinkingId = null
  oldSession.hasFlushedOnce = false
  oldSession.lastFlushBufferLength = 0
  oldSession.lastFlushMaxFileSize = 0

  ensureGenerateStep()
  patchStep(
    'generate',
    '模型未返回可写入的 XML 文件块，正在自动重新请求完整代码…',
    'running'
  )

  useChatStore.getState().resetStreamBuffer()
  useChatStore.getState().setStreaming(true, retryRequestId)
  if (oldSession.expectTaskPlan) {
    oldSession.currentTaskItems = [{ id: 'retry', label: '正在重新请求完整代码…', status: 'running' }]
    patchTaskList(oldSession.currentTaskItems, '执行计划')
  }

  const retryHistory = [
    ...lastStreamRequest.history,
    { role: 'user' as const, content: lastStreamRequest.userMessage },
    {
      role: 'assistant' as const,
      content: failedContent.trim().slice(0, 1000) || '（未包含 XML <files> 代码块）'
    }
  ]

  await getAIClient(window.protope).startChat({
    ...lastStreamRequest,
    requestId: retryRequestId,
    history: retryHistory,
    userMessage: buildFormatRetryPrompt(lastStreamRequest.projectFiles)
  })

  return true
}

async function getProjectWebFiles(deps: AIChatStreamDeps): Promise<Array<{ path: string; content: string }>> {
  const s = ensureSession()
  if (s.cachedProjectWebFiles) return s.cachedProjectWebFiles

  const rootPath = useFileTreeStore.getState().rootPath
  if (!rootPath) return []

  s.cachedProjectWebFiles = await loadProjectWebFiles(deps.ipc, rootPath)
  return s.cachedProjectWebFiles
}

function normalizeForProject(
  files: ReturnType<typeof parseStreamingFiles>,
  projectWebFiles: Array<{ path: string; content: string }>
) {
  if (projectWebFiles.length === 0) return files
  return normalizeGeneratedToCanonical(files, resolveCanonicalProjectFiles(projectWebFiles))
}

function resolveGeneratedPreviewPath(rootPath: string, files: ReturnType<typeof parseStreamingFiles>): string | null {
  const indexFile = files.find((file) => file.path.replace(/\\/g, '/').toLowerCase() === 'index.html')
  const htmlFile = indexFile ?? files.find((file) => file.path.toLowerCase().endsWith('.html'))
  return htmlFile ? joinPath(rootPath, htmlFile.path) : null
}

async function syncFinalPreviewFromGeneratedFiles(
  deps: AIChatStreamDeps,
  rootPath: string,
  files: ReturnType<typeof parseStreamingFiles>
): Promise<void> {
  const previewPath = resolveGeneratedPreviewPath(rootPath, files)
  if (!previewPath) return

  const previewFile = files.find((file) => pathsEqual(joinPath(rootPath, file.path), previewPath))
  if (previewFile) {
    deps.syncFileContent(previewPath, previewFile.content, {
      activate: true,
      fromGeneration: true
    })
  }

  usePreviewTabsStore.getState().openFile(previewPath)
  useAppStore.getState().setPreviewTarget(previewPath, '')
  useAppStore.getState().setPreviewViewMode('page')
  useFileTreeStore.getState().setSelectedPath(previewPath)
  useAppStore.getState().refreshPreview()

  try {
    await deps.refreshTree()
  } catch (treeError) {
    console.warn('[ProtoPE.aiStream] refreshTree after final preview sync failed', treeError)
  }
}

function createApplyDeps(deps: AIChatStreamDeps) {
  return {
    ipc: deps.ipc,
    applyFiles: (payload: ApplyGenerationPayload) => deps.ipc.applyGeneration(payload),
    refreshTree: deps.refreshTree,
    syncFileContent: deps.syncFileContent,
    openFile: async () => false,
    refreshPreview: () => useAppStore.getState().refreshPreview(),
    bumpPreviewContent: () => useAppStore.getState().bumpPreviewContent(),
    onApplyError: (errors: Array<{ path: string; error: string }>) => {
      const msg = errors.map((e) => e.error).join('; ')
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '文件生成警告',
        message: msg.slice(0, 200)
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 4000)
    },
    onPermissionDenied: () => {
      if (session) session.writePermissionDenied = true
    }
  }
}

function addStepMessage(label: string, detail: string) {
  const id = randomUUID()
  useChatStore.getState().addMessage({
    id,
    role: 'assistant',
    kind: 'step',
    content: '',
    timestamp: Date.now(),
    step: { label, detail, status: 'running' }
  })
  return id
}

function ensureStep(kind: GenerationStepKind, label: string, detail: string) {
  const s = ensureSession()
  if (!s.stepIds[kind]) {
    s.stepIds[kind] = addStepMessage(label, detail)
  }
  return s.stepIds[kind]!
}

function patchStep(kind: GenerationStepKind, detail?: string, status?: 'running' | 'completed' | 'failed') {
  const s = ensureSession()
  const id = s.stepIds[kind]
  if (!id) return

  if (detail !== undefined) {
    const current = useChatStore.getState().messages.find((item) => item.id === id)
    if (current?.step?.detail === detail && (!status || current.step.status === status)) {
      return
    }
  }

  useChatStore.getState().updateStepMessage(id, {
    ...(detail !== undefined ? { detail } : {}),
    ...(status ? { status } : {})
  })
}

function completeStep(kind: GenerationStepKind, detail?: string) {
  patchStep(kind, detail, 'completed')
}

function cancelPendingStreamWork(): void {
  if (!session) return
  session.generationFinalized = true
  if (session.applyTimer) {
    clearTimeout(session.applyTimer)
    session.applyTimer = null
  }
  scheduleGenerateStepUpdate.cancel()
  scheduleThinkingUiUpdate.cancel()
  scheduleTaskListUpdate.cancel()
}

function completeAnyRunningSteps(fallbackDetail?: string) {
  if (!session) return
  for (const kind of ['analyze', 'generate', 'write'] as const) {
    const id = session.stepIds[kind]
    if (!id) continue
    const message = useChatStore.getState().messages.find((item) => item.id === id)
    if (message?.step?.status === 'running') {
      completeStep(kind, message.step.detail || fallbackDetail)
    }
  }
}

function failRunningSteps() {
  if (!session) return
  for (const kind of ['analyze', 'generate', 'write'] as const) {
    const id = session.stepIds[kind]
    if (!id) continue
    const message = useChatStore.getState().messages.find((item) => item.id === id)
    if (message?.step?.status === 'running') {
      patchStep(kind, message.step.detail, 'failed')
    }
  }
  failRunningTasks()
}

function ensureTaskListMessage(label = '执行计划'): string {
  const s = ensureSession()
  if (s.taskListMessageId) return s.taskListMessageId

  ensureGenerateStep()
  const anchorId = s.stepIds.generate

  const id = randomUUID()
  s.taskListMessageId = id
  const message = {
    id,
    role: 'assistant' as const,
    kind: 'tasks' as const,
    content: '',
    timestamp: Date.now(),
    taskList: {
      label,
      items:
        s.currentTaskItems.length > 0
          ? s.currentTaskItems
          : [{ id: 'planning', label: '正在拆解任务…', status: 'running' as const }]
    }
  }

  if (anchorId) {
    useChatStore.getState().addMessageAfter(anchorId, message)
  } else {
    useChatStore.getState().addMessage(message)
  }

  return id
}

function patchTaskList(items: GenerationTaskItem[], label?: string) {
  if (items.length === 0) return
  const s = ensureSession()
  s.currentTaskItems = items
  const id = ensureTaskListMessage(label ?? '执行计划')
  useChatStore.getState().updateTaskListMessage(id, {
    items,
    ...(label ? { label } : {})
  })
}

function failRunningTasks() {
  if (!session || session.currentTaskItems.length === 0) return
  patchTaskList(finalizeTaskStatuses(session.currentTaskItems, 'failed'))
}

function completeAllTasks() {
  if (!session || session.currentTaskItems.length === 0) return
  patchTaskList(finalizeTaskStatuses(session.currentTaskItems, 'completed'))
}

function syncTaskProgressFromStream() {
  if (!session) return
  const s = session
  if (!s.expectTaskPlan || s.generationFinalized) return

  ensureGenerateStep()

  const parsedPlan = parseStreamingPlanTasks(s.streamBuffer)
  const streamingFiles = parseStreamingFiles(s.streamBuffer).map((file) => file.path)
  const writtenPathsArr = Array.from(s.writtenPaths)

  let nextItems: GenerationTaskItem[]

  if (parsedPlan.length > 0) {
    nextItems = mergePlanTasksWithPrevious(parsedPlan, s.currentTaskItems)
    nextItems = applyStreamingFilesToTasks(nextItems, streamingFiles)
    nextItems = applyWrittenFilesToTasks(nextItems, writtenPathsArr)
  } else if (streamingFiles.length > 0) {
    nextItems = buildFallbackTasksFromFiles(streamingFiles, s.currentTaskItems)
    nextItems = applyStreamingFilesToTasks(nextItems, streamingFiles)
    nextItems = applyWrittenFilesToTasks(nextItems, writtenPathsArr)
  } else if (s.currentTaskItems.length > 0) {
    nextItems = applyWrittenFilesToTasks(s.currentTaskItems, writtenPathsArr)
  } else {
    return
  }

  const unchanged =
    nextItems.length === s.currentTaskItems.length &&
    nextItems.every(
      (item, index) =>
        item.id === s.currentTaskItems[index]?.id &&
        item.status === s.currentTaskItems[index]?.status &&
        item.label === s.currentTaskItems[index]?.label
    )
  if (unchanged) return

  patchTaskList(nextItems)
}

const scheduleTaskListUpdate = throttle(syncTaskProgressFromStream, STEP_UPDATE_MS)

export function resetGenerationSession() {
  // 如果有未关闭的 thinking 气泡，先关闭
  if (session?.thinkingId) {
    const current = useChatStore.getState().messages.find((m) => m.id === session!.thinkingId)
    if (current?.isStreaming) {
      useChatStore.getState().updateMessage(session!.thinkingId, current.content || '', false)
    }
  }
  session = null
}

function ensureGenerateStep() {
  const s = ensureSession()
  if (!s.stepIds.generate) {
    s.stepIds.generate = addStepMessage(
      '生成代码',
      `正在连接 ${currentProvider} 并等待流式输出…`
    )
  }
  return s.stepIds.generate
}

function updateGenerateStepNow() {
  if (!session || session.generationFinalized || !useChatStore.getState().isStreaming) return
  ensureGenerateStep()
  const files = parseStreamingFiles(session.streamBuffer)
  const detail = formatGeneratingStepDetail(files)
  if (detail === session.lastGenerateStepDetail) return
  session.lastGenerateStepDetail = detail
  patchStep('generate', detail, 'running')
}

const scheduleGenerateStepUpdate = throttle(updateGenerateStepNow, STEP_UPDATE_MS)

function updateWriteStep(paths: string[]) {
  if (!session || session.generationFinalized || !useChatStore.getState().isStreaming) return
  for (const path of paths) session.writtenPaths.add(path)
  const unique = Array.from(session.writtenPaths)
  ensureStep('write', '写入项目文件', '准备写入磁盘…')
  patchStep('write', formatWritingStepDetail(unique), 'running')
}

async function flushStreamingApply(deps: AIChatStreamDeps) {
  if (!session) return
  const s = session
  if (s.generationFinalized || s.applyInFlight || s.writePermissionDenied) {
    if (!s.writePermissionDenied && !s.generationFinalized) s.applyQueued = true
    return
  }

  const { getChangedStreamingFiles, setLastWrittenContent } = useChatStore.getState()
  const rootPath = useFileTreeStore.getState().rootPath
  if (!rootPath || !s.streamBuffer) return

  // 长度/末尾快速 diff，避免对极长 buffer 反复全文 parse
  if (isLikelyUnchanged(
    s.streamBuffer.slice(0, s.lastFlushBufferLength),
    s.streamBuffer.length === s.lastFlushBufferLength ? s.streamBuffer : ''
  ) && s.streamBuffer.length === s.lastFlushBufferLength) {
    return
  }

  const parsed = parseStreamingFiles(s.streamBuffer)
  if (parsed.length === 0) return

  const projectWebFiles = await getProjectWebFiles(deps)
  const normalized = normalizeForProject(parsed, projectWebFiles)
  // CSS files are deferred to the final onEnd flush so we can merge with the existing
  // stylesheet at the selector level (otherwise streaming overwrites the on-disk CSS chunk by chunk).
  const streamingWritable = normalized.filter((file) => !/\.css$/i.test(file.path))
  const changed = getChangedStreamingFiles(streamingWritable)
  if (changed.length === 0) {
    s.lastFlushBufferLength = s.streamBuffer.length
    return
  }

  updateWriteStep(changed.map((file) => file.path))

  s.applyInFlight = true
  try {
    await applyGeneratedFiles(changed, rootPath, createApplyDeps(deps), {
      incremental: true,
      projectWebFiles,
      deferUiSync: true
    })
    for (const file of changed) {
      setLastWrittenContent(file.path, file.content)
    }
    s.hasFlushedOnce = true
    s.lastFlushBufferLength = s.streamBuffer.length
    s.lastFlushMaxFileSize = Math.max(
      ...changed.map((file) => file.content.length),
      s.lastFlushMaxFileSize
    )
    syncTaskProgressFromStream()
  } finally {
    s.applyInFlight = false
    if (s.applyQueued) {
      s.applyQueued = false
      void flushStreamingApply(deps)
    }
  }
}

function scheduleStreamingApply(deps: AIChatStreamDeps) {
  if (!session) return
  const s = session
  if (s.applyTimer) clearTimeout(s.applyTimer)

  const closedFileCount = countClosedFileTags(s.streamBuffer)
  const delay = pickApplyDelay({
    closedFileCount,
    bufferDeltaChars: s.streamBuffer.length - s.lastFlushBufferLength,
    lastFlushMaxFileSize: s.lastFlushMaxFileSize,
    hasFlushedOnce: s.hasFlushedOnce
  })

  if (delay === 0) {
    void flushStreamingApply(deps)
    return
  }

  s.applyTimer = setTimeout(() => {
    void flushStreamingApply(deps)
  }, delay)
}

function flushThinkingToUI() {
  if (!session) return
  const s = session
  if (!s.thinkingBuffer.trim()) return
  if (!s.thinkingId) {
    // 检查是否已有同一条 thinking 消息（防止 session 被重建后重复创建）
    const existingThinking = useChatStore.getState().messages.find(
      (m) => m.kind === 'thinking' && m.isStreaming
    )
    if (existingThinking) {
      s.thinkingId = existingThinking.id
      useChatStore.getState().updateMessage(existingThinking.id, s.thinkingBuffer, true)
      return
    }

    const id = randomUUID()
    s.thinkingId = id
    useChatStore.getState().addMessage({
      id,
      role: 'assistant',
      kind: 'thinking',
      content: s.thinkingBuffer,
      timestamp: Date.now(),
      isStreaming: true
    })
    return
  }

  useChatStore.getState().updateMessage(s.thinkingId, s.thinkingBuffer, true)
}

const scheduleThinkingUiUpdate = throttle(flushThinkingToUI, THINKING_UPDATE_MS)

function appendThinking(chunk: string) {
  const s = ensureSession()
  s.thinkingBuffer += chunk
  scheduleThinkingUiUpdate()
}

function finishThinkingStream() {
  if (!session) return
  const s = session
  if (!s.thinkingId) return
  // 如果 thinkingBuffer 为空且 thinkingId 已有内容，说明 thinking 已经结束过了
  if (!s.thinkingBuffer) return
  flushThinkingToUI()
  const current = useChatStore.getState().messages.find((message) => message.id === s.thinkingId)
  if (current?.isStreaming) {
    useChatStore.getState().updateMessage(s.thinkingId, s.thinkingBuffer || current.content, false)
  }
}

/** Register AI stream listeners once for the whole app. */
export function ensureAIChatStream(deps: AIChatStreamDeps): void {
  if (streamAttached) return
  streamAttached = true

  const client = getAIClient(window.protope)

  client.onChunk((event) => {
    const { currentRequestId } = useChatStore.getState()
    if (event.requestId !== currentRequestId) return
    const s = ensureSession()
    if (s.generationFinalized) return

    if (event.thinking) {
      appendThinking(event.thinking)
    }

    if (event.content) {
      finishThinkingStream()
      s.streamBuffer += event.content
      // plan-only 模式下：不创建 generate/write step，不触发 streaming apply
      if (!s.planOnly) {
        scheduleGenerateStepUpdate()
        scheduleTaskListUpdate()
        scheduleStreamingApply(deps)
      }
      
    }
  })

  client.onEnd((event) => {
    const { currentRequestId } = useChatStore.getState()
    if (event.requestId !== currentRequestId) return
    if (!session) return
    const s = session

    finishThinkingStream()
    cancelPendingStreamWork()

    void (async () => {
      const fullContent = event.fullContent || s.streamBuffer
      useChatStore.getState().setStreamBuffer(fullContent)

      // Patch 10 — plan-only 模式：不解析 <files>，只展示需求 + 计划
      if (s.planOnly) {
        const parsed = parsePlanContent(fullContent)

        completeStep('analyze')
        if (s.stepIds.generate) {
          completeStep('generate', '已生成需求梳理与执行计划，等待用户确认')
        } else {
          ensureStep('generate', '梳理需求', '已生成需求梳理与执行计划')
          completeStep('generate')
        }
        if (s.stepIds.write) {
          completeStep('write', '等待用户确认计划后再写入文件')
        }
        completeAnyRunningSteps()

        if (parsed.requirements.length === 0 && parsed.plan.length === 0) {
          // 模型没按 plan-only 格式输出，回退为普通答复
          useChatStore.getState().addMessage({
            id: randomUUID(),
            role: 'assistant',
            kind: 'message',
            content: fullContent.replace(/<!--\s*protope:mode=plan\s*-->/gi, '').trim() ||
              '已收到你的需求，但未能生成结构化计划。请直接补充更多细节再试一次。',
            timestamp: Date.now()
          })
        } else {
          useChatStore.getState().addMessage({
            id: randomUUID(),
            role: 'assistant',
            kind: 'plan-confirm',
            content: '',
            timestamp: Date.now(),
            planConfirm: {
              requirements: parsed.requirements,
              plan: parsed.plan,
              status: 'pending',
              originalUserMessage: s.originalUserMessage
            }
          })
          const planPreview =
            parsed.requirements[0] ?? parsed.plan[0] ?? '请查看并确认生成计划'
          notifyUser('请确认生成计划', planPreview)
        }

        useChatStore.getState().setStreaming(false, null)
        useEditorStore.getState().clearStreamingFlags()
        resetGenerationSession()
        useChatStore.getState().resetStreamBuffer()
        return
      }

      const meta = parseGeneratedFilesWithFallback(fullContent, event.fullThinking)
      const projectWebFiles = await getProjectWebFiles(deps)
      let filesToApply = normalizeForProject(meta.files, projectWebFiles)
      const userMessage = lastStreamRequest?.userMessage ?? ''
      const responseMode = detectProtopeResponseMode(fullContent)
      const isAnswerOnly =
        responseMode === 'answer' ||
        (filesToApply.length === 0 && shouldTreatAsAnswerOnly(fullContent, userMessage))

      const generationIncomplete = 'incomplete' in meta && meta.incomplete === true
      const writtenPathsArr = Array.from(s.writtenPaths)
      if (!generationIncomplete && filesToApply.length === 0 && writtenPathsArr.length > 0) {
        const { lastWrittenContents } = useChatStore.getState()
        filesToApply = filterValidGeneratedFiles(
          writtenPathsArr.map((filePath) => ({
            path: filePath,
            content: lastWrittenContents[filePath] ?? ''
          }))
        )
      }

      if (filesToApply.length === 0 && !s.writePermissionDenied && !isAnswerOnly && !generationIncomplete) {
        const retried = await startFormatRetry(deps, fullContent)
        if (retried) return
      }

      const summaryErrors = [...meta.errors]
      if (filesToApply.length === 0 && summaryErrors.length === 0 && !isAnswerOnly) {
        summaryErrors.push(PARSE_ERROR_FALLBACK)
      } else if (s.writePermissionDenied) {
        summaryErrors.push(PERMISSION_DENIED_MESSAGE)
      }

      const rootPath = useFileTreeStore.getState().rootPath

      const existingContentByPath = new Map(
        projectWebFiles.map((file) => [file.path.replace(/\\/g, '/').toLowerCase(), file.content])
      )
      const changedFileCount = filesToApply.filter((file) => {
        const existing = existingContentByPath.get(file.path.replace(/\\/g, '/').toLowerCase())
        return existing === undefined || !isLikelyUnchanged(existing, file.content)
      }).length

      let writeOutcome: Awaited<ReturnType<typeof applyGeneratedFilesWithOutcome>> | null = null
      if (rootPath && filesToApply.length > 0 && !s.writePermissionDenied && !isAnswerOnly) {
        if (changedFileCount > 0) {
          writeOutcome = await applyGeneratedFilesWithOutcome(filesToApply, rootPath, createApplyDeps(deps), {
            incremental: false,
            projectWebFiles
          })
          if (writeOutcome.errors.length > 0) {
            for (const err of writeOutcome.errors) {
              const label = err.path ? `${err.path}: ${err.error}` : err.error
              if (!summaryErrors.includes(label)) summaryErrors.push(label)
            }
          }
        } else {
          const streamedWritten = Array.from(s.writtenPaths)
          writeOutcome = {
            written: streamedWritten,
            inputCount: filesToApply.length,
            normalizedCount: filesToApply.length,
            errors: [],
            permissionDenied: false
          }
        }

        for (const file of filesToApply) {
          useChatStore.getState().setLastWrittenContent(file.path, file.content)
        }
        await syncFinalPreviewFromGeneratedFiles(deps, rootPath, filesToApply)
      }

      const projectFilePaths = projectWebFiles.map((file) => file.path.toLowerCase())
      const writtenLower = (writeOutcome?.written ?? []).map((p) => p.toLowerCase())
      const hasIndexHtml =
        projectFilePaths.some((p) => p.endsWith('index.html')) ||
        writtenLower.some((p) => p.endsWith('index.html'))

      const diagnosis = diagnoseGenerationOutcome({
        parsedFileCount: meta.files.length,
        normalizedFileCount: filesToApply.length,
        changedFileCount,
        writtenPathCount: writeOutcome?.written.length ?? 0,
        existingIndexHtml: hasIndexHtml,
        isAnswerOnly,
        writePermissionDenied: s.writePermissionDenied
      })

      const diagnosticTail = formatDiagnosisForSummary(diagnosis)

      let summary = isAnswerOnly
        ? buildAnswerSummary(fullContent)
        : buildGenerationSummary(filesToApply, meta.message, summaryErrors)
      if (!isAnswerOnly && !diagnosis.ok) {
        summary = '未能完成本次文件更新。'
      }
      if (diagnosticTail) {
        summary = summary ? `${summary}\n\n${diagnosticTail}` : diagnosticTail
      }

      if (isAnswerOnly) {
        completeStep('analyze')
        if (s.expectTaskPlan) {
          patchTaskList([{ id: 'answer', label: '已理解问题，无需生成代码', status: 'completed' }], '执行计划')
        }
        if (s.stepIds.generate) {
          completeStep('generate', '已理解问题，无需生成代码')
        } else {
          ensureStep('generate', '回复', '已理解问题，无需生成代码')
          completeStep('generate')
        }
        if (s.stepIds.write) {
          completeStep('write', '本次未写入文件')
        }
      } else {
        ensureGenerateStep()
        syncTaskProgressFromStream()
        const wroteAny = (writeOutcome?.written.length ?? 0) > 0
        if (wroteAny && !s.writePermissionDenied) {
          completeAllTasks()
        } else {
          failRunningTasks()
        }
        completeStep('generate', formatGeneratingStepDetail(filesToApply))
        if (wroteAny && !s.writePermissionDenied) {
          completeStep(
            'write',
            formatWritingStepDetail((writeOutcome?.written ?? []).map((p) => p))
          )
        } else if (s.writePermissionDenied) {
          patchStep('write', PERMISSION_DENIED_MESSAGE, 'failed')
        } else if (s.stepIds.write) {
          patchStep('write', diagnosis.reason || '本次未写入文件', 'failed')
        }
      }

      completeAnyRunningSteps()

      useChatStore.getState().addMessage({
        id: randomUUID(),
        role: 'assistant',
        kind: 'message',
        content: summary,
        timestamp: Date.now()
      })

      if (!isAnswerOnly) {
        const wroteAny = (writeOutcome?.written.length ?? 0) > 0
        if (wroteAny && !s.writePermissionDenied) {
          const preview = summary.split('\n').find((line) => line.trim()) ?? '原型文件已写入项目'
          notifyUser('原型已生成', preview)
        }
      }

      useChatStore.getState().setStreaming(false, null)
      useEditorStore.getState().clearStreamingFlags()

      resetGenerationSession()
      useChatStore.getState().resetStreamBuffer()
    })()
  })

  client.onError((event) => {
    const { currentRequestId } = useChatStore.getState()
    if (event.requestId !== currentRequestId) return

    cancelPendingStreamWork()
    failRunningSteps()
    useChatStore.getState().addMessage({
      id: randomUUID(),
      role: 'assistant',
      kind: 'message',
      content: `⚠️ ${formatAIStreamError(event.error)}`,
      timestamp: Date.now()
    })
    useChatStore.getState().setStreaming(false, null)
    useEditorStore.getState().clearStreamingFlags()
    resetGenerationSession()
    useChatStore.getState().resetStreamBuffer()
  })
}

export function beginGenerationSteps(provider: string, _model: string, userMessage = '') {
  currentProvider = provider
  resetGenerationSession()
  const requestId = useChatStore.getState().currentRequestId ?? randomUUID()
  session = createSession(requestId)
  session.expectTaskPlan = isComplexGenerationRequest(userMessage)
  session.originalUserMessage = userMessage
  // 第二轮（plan 确认后的 followUp）不触发 plan-only
  const isFollowUp = userMessage.includes('[系统模式：执行已确认的计划')
  session.planOnly = !isFollowUp && shouldRequirePlanConfirmation(userMessage)
  // plan-only 模式只创建 analyze step，不预创建 generate/write
  if (session.planOnly) {
    ensureStep('analyze', '分析需求', '正在梳理需求与制定执行计划…')
  } else {
    ensureStep('analyze', '分析需求', '正在加载附件与项目上下文…')
  }
}

/** 由 useAIChat 在发起请求前调用：判断是否应转为 plan-only 模式，并改写 userMessage。
 *  第二轮（plan 确认后的 followUp）不会被再次触发 plan-only，因为 followUp 包含系统标记。 */
export function maybeWrapUserMessageForPlanOnly(userMessage: string): {
  userMessage: string
  planOnly: boolean
} {
  // 第二轮（plan 确认后 followUp）包含系统标记，跳过 plan-only 检查
  if (userMessage.includes('[系统模式：执行已确认的计划')) {
    return { userMessage, planOnly: false }
  }
  if (shouldRequirePlanConfirmation(userMessage)) {
    return { userMessage: buildPlanOnlyInstruction(userMessage), planOnly: true }
  }
  return { userMessage, planOnly: false }
}

export function completeAnalyzeStep(detail: string) {
  completeStep('analyze', detail)
}

export function abortGenerationSession() {
  const { currentRequestId, setStreaming } = useChatStore.getState()
  if (!currentRequestId) return

  cancelPendingStreamWork()
  getAIClient(window.protope).abortChat(currentRequestId)
  setStreaming(false, null)
  useEditorStore.getState().clearStreamingFlags()
  failRunningSteps()
  useChatStore.getState().addMessage({
    id: randomUUID(),
    role: 'assistant',
    kind: 'message',
    content: '生成已中断。',
    timestamp: Date.now()
  })
  resetGenerationSession()
  useChatStore.getState().resetStreamBuffer()
  lastStreamRequest = null
}
