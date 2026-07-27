import type { AIProvider, ModelConfigEntry, ModelTemplate } from '@shared/types/ai'
import { trimApiBaseURL } from '@shared/ai/ollamaUtils'
import { DEFAULT_AI_PROVIDER, getProviderConfig, SETTINGS_AI_PROVIDERS } from '@shared/ai/providers'

export interface ConfiguredModel {
  id: string
  name: string
  template: ModelTemplate
  provider: AIProvider
  model: string
  label: string
  baseURL: string
  apiKey: string
}

export interface AIConfigSnapshot {
  modelEntries: ModelConfigEntry[]
  activeEntryId: string | null
}

/** @deprecated v2 persisted shape — used only for migration. */
export interface LegacyAIConfigSnapshot {
  provider: AIProvider
  model: string
  apiKeys: Partial<Record<AIProvider, string>>
  baseURLs: Partial<Record<AIProvider, string>>
  providerModels: Partial<Record<AIProvider, string>>
  providerSetupOrder: AIProvider[]
}

export type ModelSelection =
  | { entryId: string }
  | { provider: AIProvider; modelId: string }

const SETTINGS_PROVIDER_IDS = new Set<AIProvider>(
  SETTINGS_AI_PROVIDERS.map((item) => item.id)
)

export function isSettingsProvider(id: AIProvider): boolean {
  return SETTINGS_PROVIDER_IDS.has(id)
}

/** Templates that share the OpenAI-compatible cloud adapter (no local detection). */
const CLOUD_OPENAI_COMPATIBLE_TEMPLATES = new Set<ModelTemplate>([
  'deepseek',
  'qwen',
  'xiaomi',
  'volces_coding',
  'bailian_coding',
  'custom'
])

/** True for templates configured against an OpenAI-compatible cloud endpoint (i.e. not local Ollama). */
export function isCloudCompatibleTemplate(template: ModelTemplate): boolean {
  return CLOUD_OPENAI_COMPATIBLE_TEMPLATES.has(template)
}

export function templateToProvider(template: ModelTemplate): AIProvider {
  return template
}

export function getTemplateLabel(template: ModelTemplate): string {
  return getProviderConfig(template).label
}

export function getDefaultBaseURL(template: ModelTemplate): string {
  if (template === 'custom') return ''
  return getProviderConfig(template).baseURL
}

export function getDefaultModelId(template: ModelTemplate): string {
  return getProviderConfig(template).defaultModel
}

export function entryToRequestFields(entry: ModelConfigEntry): {
  provider: AIProvider
  model: string
  baseURL: string
  apiKey: string
} {
  const trimmedBaseURL = trimApiBaseURL(entry.baseURL)
  const fallbackURL = getDefaultBaseURL(entry.template)
  return {
    provider: templateToProvider(entry.template),
    model: entry.modelId.trim(),
    baseURL:
      entry.template === 'custom' || entry.template === 'ollama'
        ? trimmedBaseURL
        : trimmedBaseURL || fallbackURL,
    apiKey: entry.apiKey.trim()
  }
}

export function isEntryConfigured(entry: Pick<ModelConfigEntry, 'template' | 'modelId' | 'apiKey'>): boolean {
  if (entry.template === 'ollama') {
    return Boolean(entry.modelId.trim())
  }
  if (entry.template === 'custom') {
    return Boolean(entry.modelId.trim())
  }
  return Boolean(entry.apiKey.trim())
}

export function entryToConfiguredModel(entry: ModelConfigEntry): ConfiguredModel {
  const { provider, model, baseURL, apiKey } = entryToRequestFields(entry)
  const label = entry.name.trim() || `${getTemplateLabel(entry.template)} · ${model}`
  return {
    id: entry.id,
    name: entry.name.trim() || getTemplateLabel(entry.template),
    template: entry.template,
    provider,
    model,
    label,
    baseURL,
    apiKey
  }
}

export function getConfiguredModels(state: AIConfigSnapshot): ConfiguredModel[] {
  return [...state.modelEntries]
    .filter((entry) => entry.enabled && isEntryConfigured(entry))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(entryToConfiguredModel)
}

export function resolveModelSelection(
  state: AIConfigSnapshot,
  selection?: ModelSelection | null
): ConfiguredModel | null {
  const configured = getConfiguredModels(state)
  if (configured.length === 0) return null

  if (selection) {
    if ('entryId' in selection) {
      return configured.find((item) => item.id === selection.entryId) ?? null
    }
    const matched = configured.find(
      (item) => item.provider === selection.provider && item.model === selection.modelId
    )
    if (matched) return matched
  }

  if (state.activeEntryId) {
    const active = configured.find((item) => item.id === state.activeEntryId)
    if (active) return active
  }

  return configured[0]
}

function legacyProviderToTemplate(provider: AIProvider): ModelTemplate {
  if (provider === 'ollama') return 'ollama'
  if (provider === 'deepseek' || provider === 'qwen' || provider === 'xiaomi') return provider
  if (provider === 'volces_coding' || provider === 'bailian_coding') return provider
  if (provider === 'custom') return 'custom'
  return 'deepseek'
}

function isLegacyProviderConfigured(
  provider: AIProvider,
  apiKeys: Partial<Record<AIProvider, string>>,
  providerModels: Partial<Record<AIProvider, string>>,
  fallbackModel = ''
): boolean {
  const model = (providerModels[provider] ?? fallbackModel).trim()
  if (provider === 'ollama') {
    return Boolean(model)
  }
  return Boolean(apiKeys[provider]?.trim())
}

/** Migrate v2 provider-centric config to v3 model entry list. */
export function migrateLegacyConfig(
  legacy: Partial<LegacyAIConfigSnapshot>
): AIConfigSnapshot & { provider: AIProvider; model: string } {
  const provider = legacy.provider ?? DEFAULT_AI_PROVIDER
  const apiKeys = legacy.apiKeys ?? {}
  const baseURLs = legacy.baseURLs ?? {}
  const providerModels = legacy.providerModels ?? {}
  const providerSetupOrder = (legacy.providerSetupOrder ?? []).filter((id) =>
    isSettingsProvider(id)
  )

  const orderedProviders = [
    ...providerSetupOrder,
    ...SETTINGS_AI_PROVIDERS.map((item) => item.id).filter((id) => !providerSetupOrder.includes(id))
  ]

  const seen = new Set<AIProvider>()
  const modelEntries: ModelConfigEntry[] = []

  for (const legacyProvider of orderedProviders) {
    if (seen.has(legacyProvider)) continue
    if (
      !isLegacyProviderConfigured(
        legacyProvider,
        apiKeys,
        providerModels,
        legacy.model ?? ''
      )
    ) {
      continue
    }
    seen.add(legacyProvider)

    const template = legacyProviderToTemplate(legacyProvider)
    const modelId =
      (providerModels[legacyProvider] ?? (legacyProvider === provider ? legacy.model : '') ?? '').trim() ||
      getDefaultModelId(template)
    const config = getProviderConfig(legacyProvider)

    modelEntries.push({
      id: `legacy-${legacyProvider}`,
      name: legacyProvider === 'ollama' ? (modelId || config.label) : config.label,
      template,
      modelId,
      baseURL: baseURLs[legacyProvider]?.trim() || config.baseURL,
      apiKey: apiKeys[legacyProvider]?.trim() ?? '',
      enabled: true,
      sortOrder: modelEntries.length
    })
  }

  const activeModel = (providerModels[provider] ?? legacy.model ?? '').trim()
  const activeEntry =
    modelEntries.find((entry) => {
      const entryProvider = templateToProvider(entry.template)
      return entryProvider === provider && entry.modelId === activeModel
    }) ?? modelEntries[0]

  const activeFields = activeEntry
    ? entryToRequestFields(activeEntry)
    : {
        provider: DEFAULT_AI_PROVIDER,
        model: getProviderConfig(DEFAULT_AI_PROVIDER).defaultModel
      }

  return {
    modelEntries,
    activeEntryId: activeEntry?.id ?? null,
    provider: activeFields.provider,
    model: activeFields.model
  }
}

/**
 * Normalize persisted v3 entries:
 * - Old `'openai_compatible'` template (was an alias for local Ollama) → `'ollama'`.
 * - Drop entries whose template/provider is no longer recognized.
 */
export function normalizeAIConfigSnapshot(snapshot: AIConfigSnapshot): AIConfigSnapshot {
  const seenIds = new Set<string>()
  const modelEntries = snapshot.modelEntries
    .map((entry) => {
      const rawTemplate = (entry.template as unknown as string) ?? 'deepseek'
      const template: ModelTemplate =
        rawTemplate === 'openai_compatible' ? 'ollama' : (rawTemplate as ModelTemplate)
      return { ...entry, template }
    })
    .filter((entry) => {
      if (!entry.id || seenIds.has(entry.id)) return false
      seenIds.add(entry.id)
      return SETTINGS_PROVIDER_IDS.has(entry.template)
    })
    .map((entry, index) => ({ ...entry, sortOrder: index }))

  const activeEntryId = modelEntries.some((entry) => entry.id === snapshot.activeEntryId)
    ? snapshot.activeEntryId
    : modelEntries[0]?.id ?? null

  return { modelEntries, activeEntryId }
}
