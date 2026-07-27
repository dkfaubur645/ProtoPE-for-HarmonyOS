import { useCallback, useEffect } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useFileTree } from '@renderer/hooks/useFileTree'
import { useEditor } from '@renderer/hooks/useEditor'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'
import { useExpertConfigStore } from '@renderer/stores/useExpertConfigStore'
import { getAIClient } from '@renderer/services/ai/AIClient'
import { resolveAttachedContents } from '@renderer/services/chat/resolveAttachedContents'
import { loadProjectWebFiles } from '@renderer/services/ai/projectContext'
import { loadTemplateMetadata } from '@renderer/services/template/templateMetadata'
import {
  ensureAIChatStream,
  beginGenerationSteps,
  completeAnalyzeStep,
  abortGenerationSession,
  registerStreamRequest,
  maybeWrapUserMessageForPlanOnly
} from '@renderer/services/ai/aiChatStream'
import {
  attachFileByPath as attachFileByPathService,
  attachPathToChat as attachPathToChatService,
  attachElementToChat as attachElementToChatService
} from '@renderer/services/chat/chatAttachments'
import { registerAISendHandler } from '@renderer/services/shortcuts/shortcutActions'
import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import {
  buildPlainText,
  buildMessageSegments,
  hasInputContent
} from '@renderer/utils/chatInputSegments'
import { randomUUID } from '@renderer/utils/id'
import { resolveExpertCapabilityMatch } from '@shared/ai/expertCapabilityRouter'

interface RunSendOptions {
  /**
   * Skip rendering the user-input bubble (used by plan follow-ups so the long
   * machine-generated instruction does not show up as a giant user message).
   */
  skipUserBubble?: boolean
  /** Skip the plan-only wrapping logic. Plan follow-ups are already round-2 instructions. */
  skipPlanWrap?: boolean
  /** When `skipUserBubble` is true, this value is sent to the LLM verbatim. */
  overrideUserMessage?: string
  /** Original short user prompt — preserved for `originalUserMessage` and step headers. */
  originalUserMessage?: string
}

export function useAIChat() {
  const ipc = useIPC()
  const { refreshTree } = useFileTree()
  const { syncFileContent } = useEditor()

  useEffect(() => {
    ensureAIChatStream({ ipc, refreshTree, syncFileContent })
  }, [ipc, refreshTree, syncFileContent])

  const attachPathToChat = useCallback(
    async (targetPath: string, kind: 'file' | 'directory') => {
      await attachPathToChatService(ipc, targetPath, kind)
    },
    [ipc]
  )

  const attachFileByPath = useCallback(
    async (filePath: string) => {
      await attachFileByPathService(ipc, filePath)
    },
    [ipc]
  )

  const attachElementToChat = useCallback((element: Parameters<typeof attachElementToChatService>[0]) => {
    attachElementToChatService(element)
  }, [])

  const runSend = useCallback(
    async (opts: RunSendOptions) => {
      const {
        input,
        attachedFiles,
        messages,
        isStreaming,
        addMessage,
        clearInput,
        setStreaming,
        resetStreamBuffer
      } = useChatStore.getState()

      if (isStreaming) return

      if (!opts.skipUserBubble && !hasInputContent(input, attachedFiles)) return
      if (opts.skipUserBubble && !opts.overrideUserMessage?.trim()) return

      const rootPath = useFileTreeStore.getState().rootPath
      if (!rootPath) {
        useAppStore.getState().setDemoToast({
          id: randomUUID(),
          title: '请先打开项目',
          message: '在首页新建或打开项目后，再让 AI 生成原型文件'
        })
        setTimeout(() => useAppStore.getState().setDemoToast(null), 3500)
        return
      }

      if (!getProjectPermissions().canEdit) {
        useAppStore.getState().setDemoToast({
          id: randomUUID(),
          title: '无法使用 AI 生成',
          message: getProjectPermissions().readOnlyMessage
        })
        setTimeout(() => useAppStore.getState().setDemoToast(null), 3500)
        return
      }

      const { provider, model, getApiKey, getBaseURL, requiresApiKey } = useAIConfigStore.getState()
      const apiKey = getApiKey()
      const baseURL = getBaseURL()

      if (requiresApiKey() && !apiKey.trim()) {
        useAppStore.getState().setSettingsOpen(true, 'model')
        useAppStore.getState().setDemoToast({
          id: randomUUID(),
          title: '需要 API Key',
          message: '请先在设置中配置当前模型的 API Key'
        })
        setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
        return
      }

      if (provider === 'ollama' && !model.trim()) {
        useAppStore.getState().setSettingsOpen(true, 'model')
        useAppStore.getState().setDemoToast({
          id: randomUUID(),
          title: '需要本地模型',
          message: '请先在设置中填写 Ollama 模型名称'
        })
        setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
        return
      }

      const userText = input.trim()
      const displayText = buildPlainText(input, attachedFiles)
      const requestId = randomUUID()

      const userMsg = {
        id: randomUUID(),
        role: 'user' as const,
        kind: 'message' as const,
        content: displayText,
        timestamp: Date.now(),
        segments: buildMessageSegments(input, attachedFiles),
        attachedFiles: [...attachedFiles]
      }
      if (!opts.skipUserBubble) {
        addMessage(userMsg)
      }

      // Plan follow-up keeps the original short user prompt as the analyze step's
      // display text so the step header still says something meaningful to the user.
      const stepUserText = opts.skipUserBubble
        ? (opts.originalUserMessage?.trim() ?? userText)
        : userText
      beginGenerationSteps(provider, model, stepUserText)

      if (!opts.skipUserBubble) {
        clearInput()
      }
      resetStreamBuffer()
      setStreaming(true, requestId)

      const history = messages
        .filter(
          (message) =>
            (message.role === 'user' || message.role === 'assistant') &&
            message.kind !== 'step' &&
            message.kind !== 'thinking' &&
            message.kind !== 'tasks' &&
            message.kind !== 'plan-confirm'
        )
        .map((message) => ({ role: message.role as 'user' | 'assistant', content: message.content }))

      const attachedContents = opts.skipUserBubble
        ? []
        : await resolveAttachedContents(userMsg.attachedFiles ?? [], ipc)
      const projectFiles = await loadProjectWebFiles(ipc, rootPath)
      const templateMetadata = await loadTemplateMetadata(ipc, rootPath)
      const currentPreviewPath = useAppStore.getState().previewHtmlPath
      const generationExpertCapability = resolveExpertCapabilityMatch(
        stepUserText,
        useExpertConfigStore.getState().experts
      )

      const analyzeDetail = [
        `模型：${provider} / ${model || 'default'}`,
        `专家能力：${generationExpertCapability.displayName}`,
        `附件：${attachedContents.length} 项`,
        `项目文件：${projectFiles.length} 个`,
        templateMetadata ? '模板风格：已注入' : '模板风格：无'
      ].join('\n')
      completeAnalyzeStep(analyzeDetail)

      const baseUserText = opts.skipUserBubble
        ? (opts.originalUserMessage?.trim() ?? opts.overrideUserMessage ?? '')
        : userText || (attachedFiles.length > 0 ? '请根据引用内容完成请求。' : '')

      const wrappedUser = opts.skipPlanWrap
        ? { userMessage: opts.overrideUserMessage ?? '', planOnly: false }
        : maybeWrapUserMessageForPlanOnly(baseUserText)

      const streamRequest = {
        requestId,
        provider,
        model,
        apiKey,
        baseURL,
        userMessage: wrappedUser.userMessage,
        history,
        attachedFiles: attachedContents,
        projectPath: rootPath,
        projectFiles,
        currentPreviewPath,
        templateStyleSummary: templateMetadata?.styleSummary,
        generationExpertCapability,
        planOnly: wrappedUser.planOnly,
        originalUserMessage: baseUserText
      }

      registerStreamRequest(streamRequest)
      await getAIClient(window.protope).startChat(streamRequest)
    },
    [ipc]
  )

  const sendMessage = useCallback(async () => {
    await runSend({})
  }, [runSend])

  const sendPlanFollowUp = useCallback(
    async (opts: { overrideUserMessage: string; originalUserMessage?: string }) => {
      await runSend({
        skipUserBubble: true,
        skipPlanWrap: true,
        overrideUserMessage: opts.overrideUserMessage,
        originalUserMessage: opts.originalUserMessage
      })
    },
    [runSend]
  )

  useEffect(() => {
    return registerAISendHandler(() => {
      void sendMessage()
    })
  }, [sendMessage])

  const abortGeneration = useCallback(() => {
    abortGenerationSession()
  }, [])

  return {
    sendMessage,
    sendPlanFollowUp,
    abortGeneration,
    attachFileByPath,
    attachPathToChat,
    attachElementToChat
  }
}
