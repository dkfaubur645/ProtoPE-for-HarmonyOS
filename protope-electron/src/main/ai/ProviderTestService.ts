import type { ProviderTestRequest, ProviderTestResult } from '@shared/types/ai'
import { providerRequiresApiKey } from '@shared/ai/providers'
import { detectOllama, validateOllamaConfig } from './OllamaService'

function normalizeBaseURL(baseURL: string): string {
  return baseURL.trim().replace(/\/+$/, '')
}

async function testCloudProvider(request: ProviderTestRequest): Promise<ProviderTestResult> {
  const baseURL = normalizeBaseURL(request.baseURL)
  const apiKey = request.apiKey?.trim() ?? ''

  if (providerRequiresApiKey(request.provider) && !apiKey) {
    return {
      success: false,
      message: '请先填写 API Key',
      hints: ['在对应服务商控制台创建 API Key 后粘贴到上方输入框']
    }
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)

  try {
    const modelsResponse = await fetch(`${baseURL}/models`, {
      headers,
      signal: controller.signal
    })

    if (modelsResponse.ok) {
      return {
        success: true,
        message: '连接成功，API 地址与 Key 有效'
      }
    }

    if (modelsResponse.status === 401 || modelsResponse.status === 403) {
      return {
        success: false,
        message: 'API Key 无效或无权访问',
        hints: ['请检查 Key 是否复制完整', '确认 Key 对应所选服务商']
      }
    }

    if (modelsResponse.status === 404) {
      const chatResult = await tryMinimalChat(baseURL, headers, request.model, controller.signal)
      return chatResult
    }

    const errText = await modelsResponse.text()
    return {
      success: false,
      message: `连接失败（HTTP ${modelsResponse.status}）`,
      hints: [errText ? `详情：${errText.slice(0, 150)}` : '请检查 API 地址是否正确']
    }
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError'
    return {
      success: false,
      message: isAbort ? '连接超时' : '无法连接到 API 地址',
      hints: ['请检查网络连接', '确认 API 地址格式正确（通常以 /v1 结尾）']
    }
  } finally {
    clearTimeout(timer)
  }
}

async function tryMinimalChat(
  baseURL: string,
  headers: Record<string, string>,
  model: string | undefined,
  signal: AbortSignal
): Promise<ProviderTestResult> {
  if (!model?.trim()) {
    return {
      success: false,
      message: '无法验证连接，请填写模型 ID 后重试',
      hints: ['部分服务商不支持 /models 接口，需指定模型进行测试']
    }
  }

  try {
    const response = await fetch(`${baseURL}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: model.trim(),
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
        stream: false
      }),
      signal
    })

    if (response.ok) {
      return { success: true, message: '连接成功，模型可正常响应' }
    }

    if (response.status === 401 || response.status === 403) {
      return {
        success: false,
        message: 'API Key 无效或无权访问',
        hints: ['请检查 Key 是否复制完整']
      }
    }

    const errText = await response.text()
    return {
      success: false,
      message: `连接失败（HTTP ${response.status}）`,
      hints: [errText ? `详情：${errText.slice(0, 150)}` : undefined].filter(Boolean) as string[]
    }
  } catch {
    return {
      success: false,
      message: '无法连接到 API 地址',
      hints: ['请检查 API 地址与网络']
    }
  }
}

export async function testProviderConnection(
  request: ProviderTestRequest
): Promise<ProviderTestResult> {
  if (request.provider === 'ollama' && request.validateOnly) {
    const model = request.model?.trim() ?? ''
    return validateOllamaConfig(request.baseURL, model)
  }

  return testCloudProvider(request)
}

export { detectOllama }
