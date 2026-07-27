import { getModelProfile } from '@shared/ai/modelProfiles'
import {
  getSystemPromptForProvider,
  getSystemPromptForModel,
  SYSTEM_PROMPT,
  REASONING_SYSTEM_PROMPT,
  COMPACT_SYSTEM_PROMPT
} from '@shared/ai/prompts'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// ---------- modelProfiles ----------
const deepseekV3 = getModelProfile('deepseek', 'deepseek-chat')
assert('deepseek-chat → standard', deepseekV3.tier === 'standard')

const deepseekR1 = getModelProfile('deepseek', 'deepseek-reasoner')
assert(
  'deepseek-reasoner → reasoning',
  deepseekR1.tier === 'reasoning',
  deepseekR1.description
)

const r1Alt = getModelProfile('deepseek', 'deepseek-r1')
assert('deepseek-r1 → reasoning', r1Alt.tier === 'reasoning')

const qwq = getModelProfile('qwen', 'qwq-32b-preview')
assert('qwq → reasoning', qwq.tier === 'reasoning', qwq.description)

const o1 = getModelProfile('openai', 'o1-mini')
assert('o1-mini → reasoning', o1.tier === 'reasoning')

const qwenMax = getModelProfile('qwen', 'qwen-max')
assert('qwen-max → standard', qwenMax.tier === 'standard')

const llama3_8b = getModelProfile('ollama', 'llama3:8b')
assert('llama3:8b → compact', llama3_8b.tier === 'compact', llama3_8b.description)

const qwen2_7b = getModelProfile('ollama', 'qwen2.5:7b')
assert('qwen2.5:7b → compact', qwen2_7b.tier === 'compact', qwen2_7b.description)

const qwen2_14b = getModelProfile('ollama', 'qwen2.5:14b')
assert('qwen2.5:14b → standard (local)', qwen2_14b.tier === 'standard')

const qwen2_72b = getModelProfile('ollama', 'qwen2:72b')
assert('qwen2:72b → standard (local)', qwen2_72b.tier === 'standard')

const ollamaR1 = getModelProfile('ollama', 'deepseek-r1:7b')
assert(
  '本地 deepseek-r1:7b → reasoning (R1 优先于 compact)',
  ollamaR1.tier === 'reasoning'
)

// ---------- system prompt 切换 ----------
assert(
  'standard 用完整 prompt',
  getSystemPromptForModel({ ...deepseekV3 }) === SYSTEM_PROMPT
)
assert(
  'reasoning 用 REASONING_SYSTEM_PROMPT',
  getSystemPromptForModel({ ...deepseekR1 }) === REASONING_SYSTEM_PROMPT
)
assert(
  'compact 用 COMPACT_SYSTEM_PROMPT',
  getSystemPromptForModel({ ...llama3_8b }) === COMPACT_SYSTEM_PROMPT
)

// ---------- getSystemPromptForProvider 快捷入口 ----------
assert(
  'getSystemPromptForProvider("deepseek", "deepseek-chat") → standard',
  getSystemPromptForProvider('deepseek', 'deepseek-chat') === SYSTEM_PROMPT
)
assert(
  'getSystemPromptForProvider("deepseek", "deepseek-reasoner") → reasoning',
  getSystemPromptForProvider('deepseek', 'deepseek-reasoner') === REASONING_SYSTEM_PROMPT
)
assert(
  'getSystemPromptForProvider("ollama", "llama3:7b") → compact',
  getSystemPromptForProvider('ollama', 'llama3:7b') === COMPACT_SYSTEM_PROMPT
)

// ---------- prompt 内容自检：核心规则必须存在 ----------
assert(
  'REASONING prompt 含 mode marker 规则',
  REASONING_SYSTEM_PROMPT.includes('protope:mode=answer') &&
    REASONING_SYSTEM_PROMPT.includes('protope:mode=generate')
)
assert(
  'COMPACT prompt 含 XML 输出格式',
  COMPACT_SYSTEM_PROMPT.includes('<files>')
)
assert(
  'COMPACT prompt 不含 chart spec（控长度）',
  COMPACT_SYSTEM_PROMPT.includes('CHART_FORMAT_PROMPT_SECTION') === false
)
assert(
  'REASONING prompt 比 standard 短',
  REASONING_SYSTEM_PROMPT.length < SYSTEM_PROMPT.length,
  `reasoning=${REASONING_SYSTEM_PROMPT.length}, standard=${SYSTEM_PROMPT.length}`
)
assert(
  'COMPACT prompt 比 reasoning 还短',
  COMPACT_SYSTEM_PROMPT.length < REASONING_SYSTEM_PROMPT.length,
  `compact=${COMPACT_SYSTEM_PROMPT.length}, reasoning=${REASONING_SYSTEM_PROMPT.length}`
)

// ---------- 兜底 ----------
const unknownModel = getModelProfile('xiaomi' as any, 'unknown-model-xyz')
assert('未知 provider/model → standard 兜底', unknownModel.tier === 'standard')

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length > 0) {
  console.error('FAILURES:', failed)
  process.exit(1)
}
