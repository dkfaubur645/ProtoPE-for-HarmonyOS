const MODEL_CONNECTION_ERROR = '模型连接异常，请前往设置-模型配置中确认'

const CONNECTION_ERROR_PATTERN =
  /fetch failed|failed to fetch|econnrefused|enotfound|etimedout|network error|socket hang up|无法连接|连接超时|地址无法访问|连接失败/i

export function formatAIStreamError(error: string): string {
  const trimmed = error.trim()
  if (!trimmed) return MODEL_CONNECTION_ERROR
  if (CONNECTION_ERROR_PATTERN.test(trimmed)) return MODEL_CONNECTION_ERROR
  return trimmed
}
