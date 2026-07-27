import { useMemo, useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { Button } from '@renderer/components/ui/Button'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'
import type { ModelConfigEntry, ModelTemplate, ProviderTestResult } from '@shared/types/ai'
import {
  getDefaultBaseURL,
  getDefaultModelId,
  getTemplateLabel,
  templateToProvider
} from '@shared/ai/configuredModels'
import { getProviderConfig } from '@shared/ai/providers'
import {
  OLLAMA_DEFAULT_BASE_URL,
  recommendContextWindow,
  resolveOllamaModelId,
  trimApiBaseURL
} from '@shared/ai/ollamaUtils'
import { settingsInputClass } from './settingsFormStyles'

const TEMPLATE_OPTIONS: ModelTemplate[] = [
  'deepseek',
  'qwen',
  'xiaomi',
  'volces_coding',
  'bailian_coding',
  'custom',
  'ollama'
]

const CUSTOM_MODEL_ERROR_GUIDES: Array<{ match: RegExp; hints: string[] }> = [
  {
    match: /未响应|超时/,
    hints: ['检查服务是否已启动', '确认 Base URL 可访问']
  },
  {
    match: /404/,
    hints: [
      '确认 Base URL 末尾无斜杠',
      'Base URL 需包含 /v1 路径（如 http://localhost:11434/v1）'
    ]
  },
  {
    match: /API Key|401|403/,
    hints: ['若服务商需要鉴权，请填写 API Key', '请检查 Key 是否复制完整']
  },
  {
    match: /无法访问|连接超时/,
    hints: ['确认 API 地址格式正确', '请检查网络连接']
  }
]

function getCustomModelGuides(message: string): string[] {
  for (const guide of CUSTOM_MODEL_ERROR_GUIDES) {
    if (guide.match.test(message)) return guide.hints
  }
  return []
}

function applyOllamaModelList(
  models: string[],
  currentModel: string,
  setModelId: (model: string) => void
): void {
  if (models.length === 0) return

  const trimmed = currentModel.trim()
  if (!trimmed) {
    setModelId(models[0])
    return
  }

  const resolved = resolveOllamaModelId(trimmed, models)
  if (resolved && resolved !== trimmed) {
    setModelId(resolved)
  }
}

export type ModelEditorDraft = Omit<ModelConfigEntry, 'sortOrder'>

interface ModelEditorPageProps {
  mode: 'create' | 'edit'
  initialEntry: ModelEditorDraft
  onBack: () => void
  onSave: (entry: ModelEditorDraft) => { ok: boolean; error?: string } | Promise<{ ok: boolean; error?: string }>
}

export function ModelEditorPage({ mode, initialEntry, onBack, onSave }: ModelEditorPageProps) {
  const ipc = useIPC()
  const ollamaModels = useAIConfigStore((s) => s.ollamaModels)
  const setOllamaModels = useAIConfigStore((s) => s.setOllamaModels)

  const [name, setName] = useState(initialEntry.name)
  const [template, setTemplate] = useState<ModelTemplate>(initialEntry.template)
  const [modelId, setModelId] = useState(initialEntry.modelId)
  const [baseURL, setBaseURL] = useState(initialEntry.baseURL)
  const [apiKey, setApiKey] = useState(initialEntry.apiKey)
  const [enabled, setEnabled] = useState(initialEntry.enabled)
  const [error, setError] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<ProviderTestResult | null>(null)

  const isOllamaTemplate = template === 'ollama'
  const isCustomTemplate = template === 'custom'
  const provider = templateToProvider(template)
  const presetConfig = getProviderConfig(provider)
  const requiresApiKey = !isOllamaTemplate

  const recommendedContext = useMemo(
    () => (isOllamaTemplate && modelId.trim() ? recommendContextWindow(modelId) : null),
    [isOllamaTemplate, modelId]
  )

  const handleTemplateChange = (nextTemplate: ModelTemplate) => {
    setTemplate(nextTemplate)
    setBaseURL(getDefaultBaseURL(nextTemplate))
    setModelId(getDefaultModelId(nextTemplate))
    setError(null)
    setFeedback(null)
  }

  const resolveTestBaseURL = async (): Promise<string | null> => {
    let testBaseURL = trimApiBaseURL(baseURL)
    if (testBaseURL) return testBaseURL

    if (!isOllamaTemplate) {
      setFeedback({
        success: false,
        message: '请先填写 API 地址',
        hints: ['粘贴服务商文档中的 Base URL']
      })
      return null
    }

    const detect = await ipc.detectOllama()
    if (!detect.success || !detect.data?.available) {
      setFeedback({
        success: false,
        message: '请填写服务地址，或确保本地 Ollama 已启动',
        hints: ['可手动粘贴 OpenAI 兼容 API 地址', '本地 Ollama 默认示例：http://localhost:11434/v1']
      })
      return null
    }

    testBaseURL = trimApiBaseURL(detect.data.baseURL)
    setBaseURL(testBaseURL)
    setOllamaModels(detect.data.models)
    applyOllamaModelList(detect.data.models, modelId, setModelId)
    return testBaseURL
  }

  const handleTestConnection = async () => {
    setTesting(true)
    setFeedback(null)
    try {
      const testBaseURL = await resolveTestBaseURL()
      if (!testBaseURL) return

      if (isOllamaTemplate && modelId.trim()) {
        const validateResult = await ipc.testConnection({
          provider: 'ollama',
          baseURL: testBaseURL,
          apiKey,
          model: modelId.trim(),
          validateOnly: true
        })
        if (validateResult.success && validateResult.data) {
          if (validateResult.data.models?.length) {
            setOllamaModels(validateResult.data.models)
            applyOllamaModelList(validateResult.data.models, modelId, setModelId)
          }
          if (!validateResult.data.success) {
            setFeedback({
              ...validateResult.data,
              hints: validateResult.data.hints ?? getCustomModelGuides(validateResult.data.message)
            })
            return
          }
        } else if (!validateResult.success) {
          setFeedback({
            success: false,
            message: validateResult.error ?? '验证失败',
            hints: getCustomModelGuides(validateResult.error ?? '')
          })
          return
        }
      }

      const result = await ipc.testConnection({
        provider,
        baseURL: testBaseURL,
        apiKey,
        model: modelId.trim() || undefined
      })
      if (result.success && result.data) {
        setFeedback(result.data)
        if (isOllamaTemplate && result.data.models?.length) {
          setOllamaModels(result.data.models)
          applyOllamaModelList(result.data.models, modelId, setModelId)
        }
      } else {
        setFeedback({
          success: false,
          message: result.error ?? '连接测试失败',
          hints: isOllamaTemplate || isCustomTemplate ? getCustomModelGuides(result.error ?? '') : undefined
        })
      }
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    if (saving) return

    const trimmedBaseURL = trimApiBaseURL(baseURL)
    const fallbackBaseURL = getDefaultBaseURL(template)
    setSaving(true)
    try {
      const result = await onSave({
        id: initialEntry.id,
        name: name.trim(),
        template,
        modelId: modelId.trim(),
        baseURL:
          isCustomTemplate || isOllamaTemplate ? trimmedBaseURL : trimmedBaseURL || fallbackBaseURL,
        apiKey: apiKey.trim(),
        enabled
      })
      if (!result.ok) {
        setError(result.error ?? '保存失败，请检查输入')
        return
      }
      setError(null)
    } finally {
      setSaving(false)
    }
  }

  const feedbackHints =
    feedback?.hints ??
    (feedback && !feedback.success && (isOllamaTemplate || isCustomTemplate)
      ? getCustomModelGuides(feedback.message)
      : [])

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回模型列表"
          className="inline-flex items-center gap-1.5 px-2 py-1.5 -ml-2 rounded-lg text-sm text-foreground-muted
                     hover:text-foreground hover:bg-border-subtle transition-colors"
        >
          <span aria-hidden>←</span>
          返回
        </button>
      </div>

      <div>
        <h2 className="text-base font-semibold text-foreground mb-1">
          {mode === 'create' ? '添加模型' : '编辑模型'}
        </h2>
        <p className="text-xs text-foreground-muted leading-relaxed">
          配置模型名称、服务商模板与 API 凭据，保存后可在聊天与专家沟通中选择使用。
        </p>
      </div>

      <section className="space-y-4 p-4 rounded-xl border border-border-subtle bg-surface-elevated/40">
        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">显示名称</label>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            placeholder="例如：DeepSeek Chat、本地 Qwen3"
            className={settingsInputClass}
          />
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">服务商模板</label>
          <select
            value={template}
            onChange={(e) => handleTemplateChange(e.target.value as ModelTemplate)}
            className={settingsInputClass}
          >
            {TEMPLATE_OPTIONS.map((item) => (
              <option key={item} value={item}>
                {getTemplateLabel(item)}
              </option>
            ))}
          </select>
          {presetConfig.description ? (
            <p className="text-[11px] text-foreground-subtle mt-1.5 leading-relaxed">
              {presetConfig.description}
              {presetConfig.docsURL ? (
                <>
                  {' '}
                  <a
                    href={presetConfig.docsURL}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="underline hover:text-foreground-muted"
                  >
                    查看文档
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">模型 ID</label>
          {isOllamaTemplate && ollamaModels.length > 0 ? (
            <select
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className={`${settingsInputClass} font-mono`}
            >
              <option value="">选择模型…</option>
              {ollamaModels.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              placeholder={
                isOllamaTemplate
                  ? '如 qwen3:8b、llama3:8b'
                  : isCustomTemplate
                    ? '如 gpt-4o-mini、glm-4.6'
                    : presetConfig.defaultModel
              }
              className={`${settingsInputClass} font-mono`}
            />
          )}
          {isOllamaTemplate ? (
            <p className="text-[11px] text-foreground-subtle mt-1.5">
              与 ollama list 输出一致，可包含 :tag 后缀
            </p>
          ) : isCustomTemplate ? (
            <p className="text-[11px] text-foreground-subtle mt-1.5">
              与服务商文档中的模型名称一致
            </p>
          ) : presetConfig.models.length > 0 ? (
            <p className="text-[11px] text-foreground-subtle mt-1.5">
              参考：{presetConfig.models.join('、')}
            </p>
          ) : null}
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">
            {isOllamaTemplate ? '服务地址 (Base URL)' : 'API 地址'}
          </label>
          <input
            type="url"
            value={baseURL}
            onChange={(e) => setBaseURL(e.target.value)}
            placeholder={
              isOllamaTemplate
                ? OLLAMA_DEFAULT_BASE_URL
                : isCustomTemplate
                  ? 'https://api.example.com/v1'
                  : getDefaultBaseURL(template)
            }
            className={`${settingsInputClass} font-mono`}
          />
          {isOllamaTemplate || isCustomTemplate ? (
            <p className="text-[11px] text-foreground-subtle mt-1.5">
              请粘贴完整地址（如含 /v1 需一并填写），末尾不要加斜杠
            </p>
          ) : presetConfig.description ? (
            <p className="text-[11px] text-foreground-subtle mt-1.5">{presetConfig.description}</p>
          ) : null}
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">
            {!requiresApiKey
              ? 'API Key（可选）'
              : isCustomTemplate
                ? 'API Key（如服务需鉴权）'
                : `${getTemplateLabel(template)} API Key`}
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={
              !requiresApiKey
                ? '若兼容网关需要鉴权则填写'
                : presetConfig.apiKeyHint
                  ? `${presetConfig.apiKeyHint}`
                  : `输入 ${getTemplateLabel(template)} API Key`
            }
            className={settingsInputClass}
          />
          {presetConfig.apiKeyHint && requiresApiKey ? (
            <p className="text-[11px] text-foreground-subtle mt-1.5">
              {presetConfig.apiKeyHint}
            </p>
          ) : null}
        </div>

        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="rounded border-border accent-accent"
          />
          <span className="text-sm text-foreground">启用此模型</span>
        </label>

        {recommendedContext !== null && (
          <div className="rounded-xl border border-border-subtle bg-surface-elevated/50 px-3 py-2">
            <p className="text-xs text-foreground-muted">
              推荐上下文窗口
              <span className="ml-2 font-mono text-foreground">
                {recommendedContext.toLocaleString()} tokens
              </span>
            </p>
          </div>
        )}

        {feedback ? (
          <div
            className={`rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
              feedback.success
                ? 'border-green-500/30 bg-green-500/5 text-green-700 dark:text-green-400'
                : 'border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-400'
            }`}
          >
            <p className="font-medium">{feedback.message}</p>
            {feedbackHints.length > 0 && (
              <ul className="mt-2 space-y-1 list-disc list-inside opacity-90">
                {feedbackHints.map((hint) => (
                  <li key={hint}>{hint}</li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="md"
            onClick={() => void handleSave()}
            disabled={saving}
            isLoading={saving}
            className="rounded-xl"
          >
            保存
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void handleTestConnection()}
            disabled={testing}
            isLoading={testing}
            className="rounded-xl"
          >
            连接测试
          </Button>
        </div>
      </section>
    </div>
  )
}
