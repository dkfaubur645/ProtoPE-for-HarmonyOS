import {
  getConfiguredModels,
  migrateLegacyConfig,
  normalizeAIConfigSnapshot,
  resolveModelSelection,
  entryToRequestFields,
  isEntryConfigured
} from '@shared/ai/configuredModels'
import type { ModelConfigEntry } from '@shared/types/ai'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []

function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

const migrated = migrateLegacyConfig({
  provider: 'deepseek',
  model: 'deepseek-chat',
  apiKeys: { deepseek: 'sk-test', qwen: 'sk-qwen' },
  baseURLs: {},
  providerModels: { deepseek: 'deepseek-chat', qwen: 'qwen-plus', ollama: 'llama3:8b' },
  providerSetupOrder: ['deepseek', 'qwen', 'ollama']
})

assert('migration creates 3 entries', migrated.modelEntries.length === 3, String(migrated.modelEntries.length))
assert(
  'migration active entry matches deepseek',
  migrated.activeEntryId === 'legacy-deepseek',
  migrated.activeEntryId ?? 'null'
)
assert(
  'migration ollama template',
  migrated.modelEntries.find((e) => e.id === 'legacy-ollama')?.template === 'ollama'
)

const snapshot = {
  modelEntries: migrated.modelEntries,
  activeEntryId: migrated.activeEntryId
}

const configured = getConfiguredModels(snapshot)
assert('all migrated entries configured', configured.length === 3, String(configured.length))

const disabledSnapshot = {
  modelEntries: migrated.modelEntries.map((entry) =>
    entry.id === 'legacy-qwen' ? { ...entry, enabled: false } : entry
  ),
  activeEntryId: migrated.activeEntryId
}
assert(
  'disabled entry excluded',
  getConfiguredModels(disabledSnapshot).length === 2,
  String(getConfiguredModels(disabledSnapshot).length)
)

const resolvedById = resolveModelSelection(disabledSnapshot, { entryId: 'legacy-qwen' })
assert('resolve by entryId ignores disabled', resolvedById === null)

const resolvedLegacy = resolveModelSelection(snapshot, {
  provider: 'qwen',
  modelId: 'qwen-plus'
})
assert('resolve legacy provider+modelId', resolvedLegacy?.id === 'legacy-qwen', resolvedLegacy?.id)

const multiEntries: ModelConfigEntry[] = [
  {
    id: 'ds-chat',
    name: 'DeepSeek Chat',
    template: 'deepseek',
    modelId: 'deepseek-chat',
    baseURL: 'https://api.deepseek.com/v1',
    apiKey: 'sk-a',
    enabled: true,
    sortOrder: 0
  },
  {
    id: 'ds-reasoner',
    name: 'DeepSeek Reasoner',
    template: 'deepseek',
    modelId: 'deepseek-reasoner',
    baseURL: 'https://api.deepseek.com/v1',
    apiKey: 'sk-a',
    enabled: true,
    sortOrder: 1
  }
]

const multiConfigured = getConfiguredModels({
  modelEntries: multiEntries,
  activeEntryId: 'ds-reasoner'
})
assert('multiple same-template entries', multiConfigured.length === 2, String(multiConfigured.length))

const requestFields = entryToRequestFields(multiEntries[1])
assert(
  'ollama template maps to ollama provider',
  entryToRequestFields({
    ...multiEntries[0],
    template: 'ollama',
    modelId: 'qwen3:8b'
  }).provider === 'ollama'
)
assert('deepseek request provider', requestFields.provider === 'deepseek')

assert(
  'isEntryConfigured cloud needs key',
  !isEntryConfigured({
    template: 'deepseek',
    modelId: 'deepseek-chat',
    apiKey: ''
  })
)
assert(
  'isEntryConfigured ollama needs modelId',
  isEntryConfigured({
    template: 'ollama',
    modelId: 'llama3:8b',
    apiKey: ''
  })
)
assert(
  'isEntryConfigured custom needs modelId',
  isEntryConfigured({
    template: 'custom',
    modelId: 'gpt-4o-mini',
    apiKey: ''
  })
)

const legacyOpenAICompatibleSnapshot = {
  modelEntries: [
    {
      id: 'legacy-oai',
      name: 'old custom',
      template: 'openai_compatible' as unknown as ModelConfigEntry['template'],
      modelId: 'llama3:8b',
      baseURL: 'http://localhost:11434/v1',
      apiKey: '',
      enabled: true,
      sortOrder: 0
    }
  ],
  activeEntryId: 'legacy-oai'
}
const normalized = normalizeAIConfigSnapshot(legacyOpenAICompatibleSnapshot)
assert(
  'normalize maps openai_compatible to ollama',
  normalized.modelEntries[0]?.template === 'ollama'
)
assert('normalize keeps active id', normalized.activeEntryId === 'legacy-oai')

const failed = results.filter((item) => !item.pass)
if (failed.length > 0) {
  console.error('\nFailed cases:')
  for (const item of failed) {
    console.error('-', item.name, item.detail ?? '')
  }
  process.exit(1)
}

console.log(`\nAll ${results.length} ai-config migration smoke tests passed.`)
