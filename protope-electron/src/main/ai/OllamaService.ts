import {
  getOllamaOrigin,
  normalizeOllamaBaseURL,
  OLLAMA_DEFAULT_ORIGIN,
  parseOllamaModelNames,
  recommendContextWindow,
  trimApiBaseURL
} from '@shared/ai/ollamaUtils'
import type { OllamaDetectResult, ProviderTestResult } from '@shared/types/ai'

interface OllamaTagsResponse {
  models?: Array<{ name: string }>
}

async function fetchOllamaTags(origin: string, timeoutMs = 5000): Promise<OllamaTagsResponse> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${origin}/api/tags`, { signal: controller.signal })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    return (await response.json()) as OllamaTagsResponse
  } finally {
    clearTimeout(timer)
  }
}

function modelExists(tags: OllamaTagsResponse, modelName: string): boolean {
  const target = modelName.trim().toLowerCase()
  if (!target) return false

  return (tags.models ?? []).some((m) => {
    const full = m.name.toLowerCase()
    const base = full.split(':')[0]
    return full === target || base === target || full.startsWith(`${target}:`)
  })
}

export async function detectOllama(origin = OLLAMA_DEFAULT_ORIGIN): Promise<OllamaDetectResult> {
  const normalizedOrigin = getOllamaOrigin(origin)

  try {
    const tags = await fetchOllamaTags(normalizedOrigin)
    const models = [...new Set(parseOllamaModelNames(tags.models))]

    return {
      available: true,
      baseURL: normalizeOllamaBaseURL(normalizedOrigin),
      models
    }
  } catch {
    return {
      available: false,
      baseURL: normalizeOllamaBaseURL(normalizedOrigin),
      models: []
    }
  }
}

export async function validateOllamaConfig(
  baseURL: string,
  model: string
): Promise<ProviderTestResult> {
  const trimmedModel = model.trim()
  if (!trimmedModel) {
    return {
      success: false,
      message: '请填写本地模型名称',
      hints: ['在终端运行 ollama list 查看已下载的模型']
    }
  }

  const origin = getOllamaOrigin(baseURL)

  let tags: OllamaTagsResponse
  try {
    tags = await fetchOllamaTags(origin)
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError'
    return {
      success: false,
      message: isAbort ? '连接超时，地址无法访问' : '地址无法访问，请确认 Ollama 服务已启动',
      hints: [
        '在终端运行 ollama serve 启动服务',
        `确认服务地址正确（默认 ${OLLAMA_DEFAULT_ORIGIN}）`,
        'Base URL 末尾不要加斜杠，需包含 /v1 路径（如 http://localhost:11434/v1）'
      ]
    }
  }

  if (!modelExists(tags, trimmedModel)) {
    return {
      success: false,
      message: `模型「${trimmedModel}」未下载或不存在`,
      hints: [
        `在终端运行 ollama pull ${trimmedModel} 下载模型`,
        '运行 ollama list 查看本地已有模型',
        '模型名称需与 ollama list 中显示的名称一致（不含 :latest 后缀亦可）'
      ],
      models: parseOllamaModelNames(tags.models)
    }
  }

  const contextWindow = recommendContextWindow(trimmedModel)

  return {
    success: true,
    message: `配置有效，已连接 ${origin}，模型「${trimmedModel}」可用`,
    recommendedContextWindow: contextWindow,
    models: parseOllamaModelNames(tags.models),
    hints: [`推荐上下文窗口：${contextWindow.toLocaleString()} tokens`]
  }
}

export async function testOllamaChat(baseURL: string, model: string): Promise<ProviderTestResult> {
  const validation = await validateOllamaConfig(baseURL, model)
  if (!validation.success) return validation

  const apiBase = trimApiBaseURL(baseURL)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model.trim(),
        messages: [{ role: 'user', content: 'hi' }],
        stream: false,
        max_tokens: 1
      }),
      signal: controller.signal
    })

    if (response.status === 404) {
      return {
        success: false,
        message: '404 错误：API 路径不正确',
        hints: [
          '确认 Base URL 末尾无斜杠',
          'Base URL 需包含 /v1（如 http://localhost:11434/v1）',
          '不要填写 /v1/chat/completions，仅填写到 /v1'
        ]
      }
    }

    if (!response.ok) {
      const errText = await response.text()
      return {
        success: false,
        message: `模型未响应（HTTP ${response.status}）`,
        hints: [
          '检查 Ollama 服务是否启动（ollama serve）',
          '模型可能正在加载，稍后重试',
          errText ? `详情：${errText.slice(0, 120)}` : undefined
        ].filter(Boolean) as string[]
      }
    }

    return validation
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError'
    return {
      success: false,
      message: isAbort ? '模型响应超时' : '模型未响应',
      hints: [
        '检查 Ollama 服务是否启动（ollama serve）',
        `若模型未下载，运行 ollama pull ${model.trim()}`
      ]
    }
  } finally {
    clearTimeout(timer)
  }
}
