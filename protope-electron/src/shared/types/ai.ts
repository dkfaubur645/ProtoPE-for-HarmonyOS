export type AIProvider =
  | 'openai'
  | 'deepseek'
  | 'qwen'
  | 'xiaomi'
  | 'volces_coding'
  | 'bailian_coding'
  | 'custom'
  | 'ollama'
  /** @deprecated kept for legacy persisted state */
  | 'minimax'

export type MessageRole = 'system' | 'user' | 'assistant'

export type GenerationIntentType =
  | 'courseware-quiz'
  | 'courseware-ppt'
  | 'admin-dashboard'
  | 'mobile-app'
  | 'data-visualization'
  | 'form-workflow'
  | 'landing-page'
  | 'general-prototype'

export interface GenerationExpertCapability {
  intentType: GenerationIntentType
  displayName: string
  prompt: string
  matchedExpertId?: string
  matchedExpertName?: string
}

export type ChatBubbleKind = 'message' | 'step' | 'thinking' | 'tasks' | 'plan-confirm'

export type StepStatus = 'running' | 'completed' | 'failed'

export type GenerationTaskStatus = 'pending' | 'running' | 'completed' | 'failed'

export interface GenerationTaskItem {
  id: string
  label: string
  status: GenerationTaskStatus
  /** Linked project file paths — used to auto-check tasks when files are written. */
  files?: string[]
}

export type MessageSegment =
  | { type: 'text'; value: string }
  | { type: 'attachment'; tag: AttachedFileTag }

export interface ChatSearchSource {
  title: string
  url: string
  snippet: string
}

export interface PlanConfirmTaskItem {
  id?: string
  label: string
  files?: string[]
}

export type PlanConfirmStatus = 'pending' | 'confirmed' | 'cancelled'

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  timestamp: number
  isStreaming?: boolean
  kind?: ChatBubbleKind
  step?: {
    label: string
    detail: string
    status: StepStatus
  }
  taskList?: {
    label: string
    items: GenerationTaskItem[]
  }
  planConfirm?: {
    requirements: string[]
    plan: PlanConfirmTaskItem[]
    status: PlanConfirmStatus
    originalUserMessage: string
  }
  segments?: MessageSegment[]
  attachedFiles?: AttachedFileTag[]
  /** 1-based citation index maps to array index + 1 (expert web search). */
  searchSources?: ChatSearchSource[]
}

export interface AttachedFileTag {
  id: string
  path: string
  name: string
  kind?: 'file' | 'directory' | 'element'
  language?: 'html' | 'css' | 'javascript' | 'markdown' | 'json'
  elementHtml?: string
  elementSelector?: string
}

export interface AttachedFileContent extends AttachedFileTag {
  content: string
}

export interface GeneratedFile {
  path: string
  content: string
}

export interface GenerationResult {
  files: GeneratedFile[]
  message: string
  errors?: string[]
  recovered?: boolean
}

export type ConflictStrategy = 'overwrite' | 'skip' | 'rename'

export interface ApplyGenerationPayload {
  projectRoot: string
  files: GeneratedFile[]
  conflictStrategy?: ConflictStrategy
}

export interface ApplyGenerationResult {
  written: string[]
  skipped: Array<{ path: string; reason: string }>
  errors: Array<{ path: string; error: string }>
  openedHtml?: string
}

export interface FileChangeEvent {
  event: 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir'
  path: string
  rootPath: string
}

export type ModelTemplate =
  | 'deepseek'
  | 'qwen'
  | 'xiaomi'
  | 'volces_coding'
  | 'bailian_coding'
  | 'custom'
  | 'ollama'

export interface ModelConfigEntry {
  id: string
  name: string
  template: ModelTemplate
  modelId: string
  baseURL: string
  apiKey: string
  enabled: boolean
  sortOrder: number
}

export interface ProviderConfig {
  id: AIProvider
  label: string
  baseURL: string
  defaultModel: string
  models: string[]
  /** When false, API Key is not required (e.g. local Ollama). */
  requiresApiKey?: boolean
  /** Local provider using OpenAI-compatible protocol. */
  isLocal?: boolean
  /** Optional documentation / console URL shown in settings UI. */
  docsURL?: string
  /** Short hint shown under the provider in settings (e.g. "需付费订阅 Coding Plan 才可使用"). */
  description?: string
  /** Hint about the API Key prefix (e.g. "sk-sp-..."). */
  apiKeyHint?: string
}

export interface ProviderTestRequest {
  provider: AIProvider
  baseURL: string
  apiKey?: string
  model?: string
  /** Ollama: only check connectivity and /api/tags, skip chat completion test. */
  validateOnly?: boolean
}

export interface ProviderTestResult {
  success: boolean
  message: string
  hints?: string[]
  models?: string[]
  recommendedContextWindow?: number
}

export interface OllamaDetectResult {
  available: boolean
  baseURL: string
  models: string[]
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type ChatMode = 'prototype' | 'expert'

export interface ChatStreamRequest {
  requestId: string
  provider: AIProvider
  model: string
  apiKey: string
  baseURL?: string
  userMessage: string
  history: Array<{ role: 'user' | 'assistant'; content: string }>
  attachedFiles: AttachedFileContent[]
  projectPath?: string
  projectFiles?: Array<{ path: string; content: string }>
  /** Path of the currently focused preview HTML (relative or absolute). Used to prioritize prompt context. */
  currentPreviewPath?: string | null
  chatMode?: ChatMode
  systemPromptOverride?: string
  /** Template style constraints injected when a project was created from a template. */
  templateStyleSummary?: string
  /** Matched expert capability for prototype generation intent routing. */
  generationExpertCapability?: GenerationExpertCapability
  /** Patch 10 — plan-only mode (first round of two-round flow for long inputs). */
  planOnly?: boolean
  /** Patch 10 — original user message before plan-only wrapping (used for second round recovery). */
  originalUserMessage?: string
}

export interface StreamChunkEvent {
  requestId: string
  content?: string
  thinking?: string
  done?: boolean
}

export interface StreamEndEvent {
  requestId: string
  fullContent: string
  fullThinking?: string
}

export interface StreamErrorEvent {
  requestId: string
  error: string
}

export interface AIConfig {
  provider: AIProvider
  model: string
  apiKeys: Partial<Record<AIProvider, string>>
}

export type AgentStepStatus = 'pending' | 'running' | 'completed' | 'failed'

export interface AgentStep {
  id: string
  type: 'analyze' | 'plan' | 'generate' | 'validate' | 'apply'
  label: string
  status: AgentStepStatus
  output?: string
  error?: string
}

/** Request for AI-generated Mermaid architecture diagram. */
export interface DiagramGenerateRequest {
  projectName: string
  htmlPages: Array<{ path: string; name: string }>
  requirements: Array<{ name: string; pagePath?: string }>
  planRequirements?: string[]
  planTasks?: Array<{ label: string; files?: string[] }>
}

export interface DiagramGenerateResult {
  diagram: string
}
