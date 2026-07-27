import { useCallback } from 'react'
import { randomUUID } from '@renderer/utils/id'
import { useIPC } from '@renderer/hooks/useIPC'
import { createAIClient } from '@renderer/services/ai/AIClient'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useAgentStore } from '@renderer/stores/useAgentStore'
import { useProjectStore } from '@renderer/stores/useProjectStore'
import { useProject } from '@renderer/hooks/useProject'
import type { GeneratedFile } from '@shared/types/ai'

export function useAI() {
  const api = useIPC()
  const aiClient = createAIClient(api)
  const { addMessage, setLoading, messages } = useChatStore()
  const { setSteps, setRunning, setResultMessage, reset: resetAgent } = useAgentStore()
  const { currentProject } = useProjectStore()
  const { applyGeneratedFiles } = useProject()

  const sendChat = useCallback(async (content: string) => {
    const userMessage = {
      id: randomUUID(),
      role: 'user' as const,
      content,
      timestamp: Date.now()
    }
    addMessage(userMessage)
    setLoading(true)

    try {
      const chatHistory = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content
      }))

      const result = await aiClient.chat({
        messages: chatHistory,
        context: currentProject?.path
      })

      if (result.success && result.data) {
        addMessage(result.data)
      }
    } finally {
      setLoading(false)
    }
  }, [api, addMessage, setLoading, messages, currentProject])

  const generatePrototype = useCallback(async (prompt: string, existingFiles?: GeneratedFile[]) => {
    setLoading(true)
    try {
      const result = await aiClient.generate({
        prompt,
        existingFiles,
        projectContext: currentProject?.path
      })

      if (result.success && result.data) {
        await applyGeneratedFiles(result.data.files)
        return result.data
      }
      return null
    } finally {
      setLoading(false)
    }
  }, [api, currentProject, applyGeneratedFiles, setLoading])

  const runAgent = useCallback(async (prompt: string) => {
    resetAgent()
    setRunning(true)

    try {
      const result = await aiClient.runAgent({
        prompt,
        projectPath: currentProject?.path
      })

      if (result.success && result.data) {
        setSteps(result.data.steps)
        setResultMessage(result.data.message)
        await applyGeneratedFiles(result.data.files)
        return result.data
      }
      return null
    } finally {
      setRunning(false)
    }
  }, [api, currentProject, applyGeneratedFiles, resetAgent, setRunning, setSteps, setResultMessage])

  return { sendChat, generatePrototype, runAgent }
}
