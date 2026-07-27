import { ipcMain, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { ChatStreamRequest, ProviderTestRequest, DiagramGenerateRequest } from '@shared/types/ai'
import type { TemplateStyleSummaryRequest } from '@shared/types/template'
import { aiService } from '../../ai/AIService'
import { streamManager } from '../../ai/StreamManager'
import { detectOllama, testProviderConnection } from '../../ai/ProviderTestService'
import { generateArchitectureDiagram } from '../../ai/diagramGenerator'

export function registerAIHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.AI_DETECT_OLLAMA, async (_, origin?: string) => {
    try {
      const result = await detectOllama(origin)
      return { success: true, data: result }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err)
      }
    }
  })

  ipcMain.handle(IPC_CHANNELS.AI_TEST_CONNECTION, async (_, request: ProviderTestRequest) => {
    try {
      const result = await testProviderConnection(request)
      return { success: true, data: result }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err)
      }
    }
  })

  ipcMain.handle(IPC_CHANNELS.AI_GENERATE_DIAGRAM, async (_, request: DiagramGenerateRequest) => {
    try {
      const result = await generateArchitectureDiagram(request)
      return { success: true, data: result }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err)
      }
    }
  })

  ipcMain.handle(IPC_CHANNELS.AI_SUMMARIZE_TEMPLATE_STYLE, async (_, request: TemplateStyleSummaryRequest) => {
    try {
      const files = request.projectFiles
        .slice(0, 12)
        .map((file) => `## ${file.path}\n${file.content.slice(0, 6000)}`)
        .join('\n\n')
      const content = await aiService.chat(
        [
          {
            role: 'system',
            content: '你是资深产品设计系统分析师。请分析原型项目的 UI 视觉风格、布局模式、组件交互、动效特征和内容语气，输出可供后续 AI 继续生成同风格页面的中文风格约束说明。不要输出代码，不要编造不存在的页面。'
          },
          {
            role: 'user',
            content: `模板名称：${request.templateName}\n模板描述：${request.description || '无'}\n\n项目文件：\n${files}\n\n请输出 300-800 字的设计风格摘要，包含色彩、排版、组件、交互、页面结构、生成新页面时的保持规则。`
          }
        ],
        {
          provider: request.provider,
          model: request.model,
          apiKey: request.apiKey,
          baseURL: request.baseURL
        }
      )
      return { success: true, data: { styleSummary: content.trim() } }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err)
      }
    }
  })

  ipcMain.handle(IPC_CHANNELS.AI_CHAT_START, async (event, request: ChatStreamRequest) => {
    const controller = streamManager.create(request.requestId)
    let fullContent = ''
    let fullThinking = ''

    const send = (channel: string, data: unknown) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      win?.webContents.send(channel, data)
    }

    try {
      for await (const chunk of aiService.streamChat(request, controller.signal)) {
        if (controller.signal.aborted) break
        if (chunk.content) fullContent += chunk.content
        if (chunk.thinking) fullThinking += chunk.thinking
        send(IPC_CHANNELS.AI_STREAM_CHUNK, {
          requestId: request.requestId,
          content: chunk.content ?? '',
          thinking: chunk.thinking ?? ''
        })
      }

      if (!controller.signal.aborted) {
        send(IPC_CHANNELS.AI_STREAM_END, {
          requestId: request.requestId,
          fullContent,
          fullThinking
        })
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        send(IPC_CHANNELS.AI_STREAM_ERROR, {
          requestId: request.requestId,
          error: err instanceof Error ? err.message : String(err)
        })
      }
    } finally {
      streamManager.remove(request.requestId)
    }
  })

  ipcMain.on(IPC_CHANNELS.AI_CHAT_ABORT, (_, requestId: string) => {
    streamManager.abort(requestId)
  })
}
