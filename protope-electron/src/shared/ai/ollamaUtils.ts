/** Trim user input and remove trailing slashes without modifying the path. */
export function trimApiBaseURL(baseURL: string): string {
  return baseURL.trim().replace(/\/+$/, '')
}

/** Strip trailing slashes and optional /v1 suffix to get Ollama origin (e.g. http://localhost:11434). */
export function getOllamaOrigin(baseURL: string): string {
  let url = baseURL.trim().replace(/\/+$/, '')
  if (url.endsWith('/v1')) {
    url = url.slice(0, -3).replace(/\/+$/, '')
  }
  return url
}

/** Normalize user input to OpenAI-compatible Ollama base URL (…/v1, no trailing slash). */
export function normalizeOllamaBaseURL(baseURL: string): string {
  const origin = getOllamaOrigin(baseURL)
  return `${origin}/v1`
}

/** Recommend context window size from model name prefix. */
export function recommendContextWindow(model: string): number {
  const m = model.toLowerCase()

  if (m.startsWith('qwen3-') || m.startsWith('qwen2.5-') || m.startsWith('qwen2-')) return 32768
  if (m.startsWith('deepseek')) return 64000
  if (m.startsWith('llama3') || m.startsWith('llama3.')) return 8192
  if (m.startsWith('mistral') || m.startsWith('mixtral')) return 32768
  if (m.startsWith('gemma')) return 8192
  if (m.startsWith('phi3') || m.startsWith('phi-3')) return 128000
  if (m.startsWith('codellama')) return 16384

  return 8192
}

export const OLLAMA_DEFAULT_ORIGIN = 'http://localhost:11434'
export const OLLAMA_DEFAULT_BASE_URL = `${OLLAMA_DEFAULT_ORIGIN}/v1`

/** Parse model names exactly as shown by `ollama list` (including tags like `:4b`). */
export function parseOllamaModelNames(models: Array<{ name?: string }> | undefined): string[] {
  return (models ?? [])
    .map((item) => item.name?.trim() ?? '')
    .filter(Boolean)
}

/** Map a stored/partial model id to the exact tag from an Ollama model list when unambiguous. */
export function resolveOllamaModelId(model: string, available: string[]): string | null {
  const trimmed = model.trim()
  if (!trimmed || available.length === 0) return null

  if (available.includes(trimmed)) return trimmed

  const exactIgnoreCase = available.find((name) => name.toLowerCase() === trimmed.toLowerCase())
  if (exactIgnoreCase) return exactIgnoreCase

  const taggedMatches = available.filter((name) =>
    name.toLowerCase().startsWith(`${trimmed.toLowerCase()}:`)
  )
  if (taggedMatches.length === 1) return taggedMatches[0]

  return null
}
